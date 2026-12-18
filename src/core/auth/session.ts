import { eq } from 'drizzle-orm';
import { getDb, isDrizzleConfigured } from '@/core/db';
import { users, workspaces, type WorkspaceRow } from '@/core/db/schema';
import { createSupabaseServerClient } from '@/core/utils/supabase/server';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
}

interface SupabaseWorkspaceRow {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  icon: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

function mapSupabaseWorkspace(row: SupabaseWorkspaceRow): WorkspaceRow {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    slug: row.slug,
    icon: row.icon,
    isDefault: row.is_default,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return null;
  }

  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  const fullName =
    typeof metadata?.full_name === 'string' ? metadata.full_name : null;
  const avatarUrl =
    typeof metadata?.avatar_url === 'string' ? metadata.avatar_url : null;

  return {
    id: user.id,
    email: user.email,
    fullName,
    avatarUrl,
  };
}

export async function getRequiredSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new Error('Unauthorized: Authentication required.');
  }
  return user;
}

async function ensureViaSupabase(
  sessionUser: SessionUser,
): Promise<WorkspaceRow[]> {
  const supabase = await createSupabaseServerClient();

  await supabase.from('users').upsert(
    {
      id: sessionUser.id,
      email: sessionUser.email,
      full_name: sessionUser.fullName,
      avatar_url: sessionUser.avatarUrl,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  const { data: existing } = await supabase
    .from('workspaces')
    .select('id, user_id, name, slug, icon, is_default, created_at, updated_at')
    .eq('user_id', sessionUser.id);

  if (existing && existing.length > 0) {
    return (existing as SupabaseWorkspaceRow[]).map(mapSupabaseWorkspace);
  }

  const { data: created } = await supabase
    .from('workspaces')
    .insert({
      user_id: sessionUser.id,
      name: 'Personal',
      slug: 'personal',
      icon: 'user',
      is_default: true,
    })
    .select('id, user_id, name, slug, icon, is_default, created_at, updated_at')
    .single();

  return created ? [mapSupabaseWorkspace(created as SupabaseWorkspaceRow)] : [];
}

/**
 * Ensures the authenticated user exists in `users` and has at least one workspace.
 * Uses Drizzle ORM when DATABASE_URL is configured, falling back to Supabase PostgREST + RLS.
 */
export async function ensureUserAndWorkspaces(
  sessionUser: SessionUser,
): Promise<WorkspaceRow[]> {
  if (!isDrizzleConfigured()) {
    return ensureViaSupabase(sessionUser);
  }

  try {
    const db = getDb();

    await db
      .insert(users)
      .values({
        id: sessionUser.id,
        email: sessionUser.email,
        fullName: sessionUser.fullName,
        avatarUrl: sessionUser.avatarUrl,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: sessionUser.email,
          fullName: sessionUser.fullName,
          avatarUrl: sessionUser.avatarUrl,
          updatedAt: new Date(),
        },
      });

    const existingWorkspaces = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.userId, sessionUser.id));

    if (existingWorkspaces.length > 0) {
      return existingWorkspaces;
    }

    const [defaultWorkspace] = await db
      .insert(workspaces)
      .values({
        userId: sessionUser.id,
        name: 'Personal',
        slug: 'personal',
        icon: 'user',
        isDefault: true,
      })
      .returning();

    return defaultWorkspace ? [defaultWorkspace] : [];
  } catch {
    return ensureViaSupabase(sessionUser);
  }
}
