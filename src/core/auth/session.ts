import { asc, eq } from 'drizzle-orm';
import { getDb, isDrizzleConfigured } from '@/core/db';
import {
  users,
  workspaces,
  type UserRole,
  type WorkspaceRow,
  type WorkspaceWithOwner,
} from '@/core/db/schema';
import { createSupabaseAdminClient } from '@/core/utils/supabase/admin';
import { createSupabaseServerClient } from '@/core/utils/supabase/server';
import { ALL_WORKSPACES_ID } from './workspace-constants';

const SUPER_ADMIN_EMAIL = 'hiu.2k1.vn@modularhub.local';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
  role: UserRole;
  isActive: boolean;
}

export interface ResolvedWorkspaceScope {
  mode: 'all' | 'single';
  userId: string;
  workspaceId: string;
  isCrossUserAccess: boolean;
}

interface SupabaseWorkspaceRow {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  icon: string;
  is_default: boolean;
  allowed_modules?: string[] | null;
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
    allowedModules: Array.isArray(row.allowed_modules) ? row.allowed_modules : null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function isSuperAdminEmail(email: string): boolean {
  return email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

async function resolveUserAccess(
  userId: string,
  email: string,
): Promise<{ role: UserRole; isActive: boolean; fullName: string | null }> {
  if (isSuperAdminEmail(email)) {
    return { role: 'admin', isActive: true, fullName: null };
  }

  if (isDrizzleConfigured()) {
    try {
      const db = getDb();
      const [row] = await db
        .select({
          role: users.role,
          isActive: users.isActive,
          fullName: users.fullName,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (row) {
        return {
          role: row.role === 'admin' ? 'admin' : 'user',
          isActive: row.isActive,
          fullName: row.fullName,
        };
      }
    } catch {
      // Fall back to Supabase client below
    }
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from('users')
      .select('role, is_active, full_name')
      .eq('id', userId)
      .maybeSingle();
    if (data) {
      return {
        role: data.role === 'admin' ? 'admin' : 'user',
        isActive: data.is_active !== false,
        fullName: (data.full_name as string | null) ?? null,
      };
    }
  } catch {
    // Ignore and default
  }

  return { role: 'user', isActive: true, fullName: null };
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

  const access = await resolveUserAccess(user.id, user.email);
  if (!access.isActive) {
    return null;
  }

  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  const fullName =
    access.fullName ??
    (typeof metadata?.full_name === 'string' ? metadata.full_name : null);
  const avatarUrl =
    typeof metadata?.avatar_url === 'string' ? metadata.avatar_url : null;

  return {
    id: user.id,
    email: user.email,
    fullName,
    avatarUrl,
    role: access.role,
    isActive: access.isActive,
  };
}

export async function getRequiredSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new Error('Unauthorized: Authentication required.');
  }
  return user;
}

export async function getRequiredAdminUser(): Promise<SessionUser> {
  const user = await getRequiredSessionUser();
  if (user.role !== 'admin') {
    throw new Error('Forbidden: Admin role required.');
  }
  return user;
}

async function ensureViaSupabase(
  sessionUser: SessionUser,
): Promise<WorkspaceWithOwner[]> {
  const client =
    sessionUser.role === 'admin'
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();

  await client.from('users').upsert(
    {
      id: sessionUser.id,
      email: sessionUser.email,
      full_name: sessionUser.fullName,
      avatar_url: sessionUser.avatarUrl,
      role: sessionUser.role,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  const { data: ownExisting } = await client
    .from('workspaces')
    .select('id, user_id, name, slug, icon, is_default, created_at, updated_at')
    .eq('user_id', sessionUser.id);

  if (!ownExisting || ownExisting.length === 0) {
    await client.from('workspaces').insert({
      user_id: sessionUser.id,
      name: 'Personal',
      slug: 'personal',
      icon: 'user',
      is_default: true,
    });
  }

  if (sessionUser.role === 'admin') {
    const [{ data: allWs }, { data: allUsers }] = await Promise.all([
      client
        .from('workspaces')
        .select('id, user_id, name, slug, icon, is_default, allowed_modules, created_at, updated_at')
        .order('created_at', { ascending: true }),
      client.from('users').select('id, email, full_name'),
    ]);

    const userMap = new Map<string, { email: string; fullName: string | null }>();
    for (const u of allUsers ?? []) {
      userMap.set(u.id as string, {
        email: u.email as string,
        fullName: (u.full_name as string | null) ?? null,
      });
    }

    return ((allWs ?? []) as SupabaseWorkspaceRow[])
      .map((row) => {
        const mapped = mapSupabaseWorkspace(row);
        const owner = userMap.get(mapped.userId);
        return {
          ...mapped,
          ownerEmail: owner?.email ?? '',
          ownerFullName: owner?.fullName ?? null,
        };
      })
      .sort((a, b) => {
        if (a.userId === sessionUser.id && b.userId !== sessionUser.id) return -1;
        if (a.userId !== sessionUser.id && b.userId === sessionUser.id) return 1;
        return a.ownerEmail.localeCompare(b.ownerEmail);
      });
  }

  const { data: finalOwn } = await client
    .from('workspaces')
    .select('id, user_id, name, slug, icon, is_default, allowed_modules, created_at, updated_at')
    .eq('user_id', sessionUser.id);

  return ((finalOwn ?? []) as SupabaseWorkspaceRow[]).map((row) => ({
    ...mapSupabaseWorkspace(row),
    ownerEmail: sessionUser.email,
    ownerFullName: sessionUser.fullName,
  }));
}

/**
 * Ensures the authenticated user exists in `users` and has at least one workspace.
 * Admins receive all workspaces across subordinate users; regular users receive only their own.
 */
export async function ensureUserAndWorkspaces(
  sessionUser: SessionUser,
): Promise<WorkspaceWithOwner[]> {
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
        role: sessionUser.role,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: sessionUser.email,
          fullName: sessionUser.fullName,
          avatarUrl: sessionUser.avatarUrl,
          ...(isSuperAdminEmail(sessionUser.email) ? { role: 'admin' as const } : {}),
          updatedAt: new Date(),
        },
      });

    const existingOwn = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.userId, sessionUser.id));

    if (existingOwn.length === 0) {
      await db.insert(workspaces).values({
        userId: sessionUser.id,
        name: 'Personal',
        slug: 'personal',
        icon: 'user',
        isDefault: true,
      });
    }

    if (sessionUser.role === 'admin') {
      const rows = await db
        .select({
          workspace: workspaces,
          ownerEmail: users.email,
          ownerFullName: users.fullName,
        })
        .from(workspaces)
        .innerJoin(users, eq(workspaces.userId, users.id))
        .orderBy(asc(users.email), asc(workspaces.createdAt));

      return rows
        .map((r) => ({
          ...r.workspace,
          ownerEmail: r.ownerEmail,
          ownerFullName: r.ownerFullName,
        }))
        .sort((a, b) => {
          if (a.userId === sessionUser.id && b.userId !== sessionUser.id) return -1;
          if (a.userId !== sessionUser.id && b.userId === sessionUser.id) return 1;
          return a.ownerEmail.localeCompare(b.ownerEmail);
        });
    }

    const ownRows = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.userId, sessionUser.id));

    return ownRows.map((ws) => ({
      ...ws,
      ownerEmail: sessionUser.email,
      ownerFullName: sessionUser.fullName,
    }));
  } catch {
    return ensureViaSupabase(sessionUser);
  }
}

async function resolveDefaultAdminWorkspaceId(userId: string): Promise<string> {
  if (isDrizzleConfigured()) {
    try {
      const db = getDb();
      const [ws] = await db
        .select({ id: workspaces.id })
        .from(workspaces)
        .where(eq(workspaces.userId, userId))
        .limit(1);
      if (ws?.id) return ws.id;
    } catch {
      // Fallback below
    }
  }
  const client = createSupabaseAdminClient();
  const { data } = await client
    .from('workspaces')
    .select('id')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();
  if (!data?.id) {
    throw new Error('Không tìm thấy Workspace mặc định của Admin.');
  }
  return data.id as string;
}

/**
 * Resolves the effective owner userId & workspaceId for a request.
 * Regular users can only access their own workspaces; admins can access any workspace or 'all'.
 */
export async function resolveWorkspaceScope(
  sessionUser: SessionUser,
  workspaceId: string,
): Promise<ResolvedWorkspaceScope> {
  if (workspaceId === ALL_WORKSPACES_ID) {
    if (sessionUser.role !== 'admin') {
      throw new Error('Unauthorized: Chỉ Admin mới có quyền xem tất cả Workspaces.');
    }
    const defaultAdminWsId = await resolveDefaultAdminWorkspaceId(sessionUser.id);
    return {
      mode: 'all',
      userId: sessionUser.id,
      workspaceId: defaultAdminWsId,
      isCrossUserAccess: true,
    };
  }

  if (isDrizzleConfigured()) {
    try {
      const db = getDb();
      const [ws] = await db
        .select({ id: workspaces.id, userId: workspaces.userId })
        .from(workspaces)
        .where(eq(workspaces.id, workspaceId))
        .limit(1);

      if (!ws) {
        throw new Error('Workspace không tồn tại.');
      }

      if (ws.userId !== sessionUser.id && sessionUser.role !== 'admin') {
        throw new Error('Unauthorized: Bạn không có quyền truy cập Workspace này.');
      }

      return {
        mode: 'single',
        userId: ws.userId,
        workspaceId: ws.id,
        isCrossUserAccess: ws.userId !== sessionUser.id,
      };
    } catch (err) {
      if (err instanceof Error && (err.message.startsWith('Unauthorized') || err.message.startsWith('Workspace'))) {
        throw err;
      }
    }
  }

  const client =
    sessionUser.role === 'admin'
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();

  const { data: ws } = await client
    .from('workspaces')
    .select('id, user_id')
    .eq('id', workspaceId)
    .maybeSingle();

  if (!ws) {
    throw new Error('Workspace không tồn tại.');
  }

  const ownerId = ws.user_id as string;
  if (ownerId !== sessionUser.id && sessionUser.role !== 'admin') {
    throw new Error('Unauthorized: Bạn không có quyền truy cập Workspace này.');
  }

  return {
    mode: 'single',
    userId: ownerId,
    workspaceId: ws.id as string,
    isCrossUserAccess: ownerId !== sessionUser.id,
  };
}
