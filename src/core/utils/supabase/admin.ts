import { createClient } from '@supabase/supabase-js';

/**
 * Server-only Supabase Admin client using service/secret key.
 * Never import this file in client components.
 */
export function createSupabaseAdminClient() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    process.env.PROFILE_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY ??
    process.env.PROFILE_SUPABASE_SECRET_KEY ??
    process.env.PROFILE_SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SECRET_KEY / SERVICE_ROLE_KEY for admin operations.',
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
