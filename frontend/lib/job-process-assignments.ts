/**
 * Detect which column the job_process_assignments table uses for the contributor:
 * `'contributor_id'` or `'employee_id'` (legacy).
 *
 * Use this in any API that reads or writes job_process_assignments so the app
 * works before and after the migration from employee_id to contributor_id.
 * Pass your existing Supabase client (e.g. createServiceRoleClient()).
 */
export async function getContributorColumnName(supabase: any): Promise<string> {
  const { data } = await supabase
    .from('job_process_assignments')
    .select('*')
    .limit(1)

  const rows = Array.isArray(data) ? data : data ? [data] : []
  if (rows.length > 0 && rows[0] && typeof rows[0] === 'object') {
    const row = rows[0] as Record<string, unknown>
    // Check which column actually HAS data (not NULL), prefer contributor_id
    if ('contributor_id' in row && row.contributor_id !== null) return 'contributor_id'
    if ('employee_id' in row && row.employee_id !== null) return 'employee_id'
    // If both are null, still prefer contributor_id for new writes
    if ('contributor_id' in row) return 'contributor_id'
    if ('employee_id' in row) return 'employee_id'
  }

  return 'contributor_id'
}
