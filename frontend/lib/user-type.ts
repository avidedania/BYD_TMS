/**
 * Resolve a user ID to their role (admin, employee, client) by checking the
 * admins, employees, and clients tables in order.
 *
 * Use this when you need to know “which role is this user?” for example:
 * - Middleware: redirect from /login to the correct dashboard
 * - Activity logging: get current user’s type for log entries
 * - Any server logic that branches on role
 *
 * Pass the same Supabase client you’re already using (cookie-based server
 * client or createServiceRoleClient()). Works with either.
 */
export type UserType = 'admin' | 'employee' | 'client' | null

export async function resolveUserType(userId: string, supabase: any): Promise<UserType> {
  const { data: admin } = await supabase
    .from('admins')
    .select('id')
    .eq('id', userId)
    .single()
  if (admin) return 'admin'

  const { data: employee } = await supabase
    .from('employees')
    .select('id')
    .eq('id', userId)
    .single()
  if (employee) return 'employee'

  const { data: client } = await supabase
    .from('clients')
    .select('id')
    .eq('id', userId)
    .single()
  if (client) return 'client'

  return null
}

/**
 * Check if the user is allowed to assign contributors to processes.
 * True for admins, or for employees with can_assign_jobs = true.
 * Pass a Supabase client that can read admins and employees (e.g. createClient() from server).
 */
export async function canUserAssignWork(userId: string, supabase: any): Promise<boolean> {
  const { data: admin } = await supabase
    .from('admins')
    .select('id')
    .eq('id', userId)
    .single()
  if (admin) return true

  const { data: employee } = await supabase
    .from('employees')
    .select('id, can_assign_jobs')
    .eq('id', userId)
    .single()
  return !!(employee?.can_assign_jobs === true)
}
