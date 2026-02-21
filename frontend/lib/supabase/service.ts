import { createClient } from '@supabase/supabase-js'

/**
 * Create a Supabase client with the service role key (bypasses RLS).
 *
 * Use this in API routes or server code when you need to:
 * - Perform admin operations (e.g. list all jobs, clients, employees)
 * - Implement login or auth flows that look up users across role tables
 * - Write activity logs or notifications regardless of RLS
 *
 * When you need the current request’s user (cookies/session), use
 * `createClient()` from `@/lib/supabase/server` instead.
 */
export function createServiceRoleClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )
}
