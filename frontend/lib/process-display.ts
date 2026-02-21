/**
 * Get display name for a job process, including revision label when applicable.
 * Use across Admin, Contributor, and Client dashboards.
 */
export function getJobProcessDisplayName(
  processName: string,
  options: { isRevision?: boolean; revisionNumber?: number | null } = {}
): string {
  const { isRevision, revisionNumber } = options
  if (isRevision && revisionNumber != null && revisionNumber > 0) {
    return `${processName} – Revision ${revisionNumber}`
  }
  return processName
}
