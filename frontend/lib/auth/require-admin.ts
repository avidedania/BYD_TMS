import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { resolveUserType, canUserAssignWork } from '@/lib/user-type'

export async function requireAdminUser() {
  const authClient = await createClient()
  const { data: { user }, error } = await authClient.auth.getUser()
  if (error || !user) return { ok: false as const, status: 401, error: 'Unauthorized' }

  const service = createServiceRoleClient()
  const type = await resolveUserType(user.id, service)
  if (type !== 'admin') return { ok: false as const, status: 403, error: 'Forbidden' }

  return { ok: true as const, user }
}

export function isProdEnv() {
  return process.env.NODE_ENV === 'production'
}

/** Admin or contributor with can_assign_jobs — same gate as creating jobs / assignments. */
export async function requireAdminOrAssignWork() {
  const authClient = await createClient()
  const { data: { user }, error } = await authClient.auth.getUser()
  if (error || !user) return { ok: false as const, status: 401, error: 'Unauthorized' }

  if (await canUserAssignWork(user.id, authClient)) {
    return { ok: true as const, user }
  }
  return { ok: false as const, status: 403, error: 'Forbidden' }
}
