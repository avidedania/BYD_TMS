/**
 * Shared status utilities for consistent badge colors and labels across the application
 */

export type BadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive';
export type JobStatus = 'active' | 'on_hold' | 'completed' | 'cancelled';
export type ProcessStatus = 'pending' | 'in_progress' | 'completed' | 'submitted_to_admin' | 'submitted_to_client' | 'approved';
export type AssignmentStatus = 'pending' | 'in_progress' | 'completed' | 'submitted_to_admin' | 'submitted_to_client' | 'approved';
export type JobPriority = 'low' | 'medium' | 'high';

/**
 * Get badge variant color for job status
 */
export function getJobStatusBadgeVariant(status: JobStatus | string): BadgeVariant {
  switch (status?.toLowerCase()) {
    case 'active':
      return 'default';
    case 'on_hold':
      return 'secondary';
    case 'completed':
      return 'outline';
    case 'cancelled':
      return 'destructive';
    default:
      return 'outline';
  }
}

/**
 * Get badge variant color for process/assignment status
 */
export function getProcessStatusBadgeVariant(status: ProcessStatus | AssignmentStatus | string): BadgeVariant {
  switch (status?.toLowerCase()) {
    case 'pending':
      return 'outline';
    case 'in_progress':
      return 'secondary';
    case 'completed':
      return 'default';
    case 'submitted_to_admin':
      return 'secondary';
    case 'submitted_to_client':
      return 'secondary';
    case 'approved':
      return 'default';
    default:
      return 'outline';
  }
}

/**
 * Get badge variant color for priority
 */
export function getPriorityBadgeVariant(priority: JobPriority | string): BadgeVariant {
  switch (priority?.toLowerCase()) {
    case 'low':
      return 'secondary';
    case 'medium':
      return 'default';
    case 'high':
      return 'destructive';
    default:
      return 'default';
  }
}

/**
 * Format status label for display (e.g., "in_progress" → "In Progress")
 */
export function formatStatusLabel(status: string): string {
  return status
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Get border color class for sidebar items based on status
 * Used for visual status indicators on the left border of assignment cards
 */
export function getStatusBorderColor(status: ProcessStatus | AssignmentStatus | string): string {
  switch (status?.toLowerCase()) {
    case 'completed':
      return 'border-l-green-500';
    case 'in_progress':
      return 'border-l-blue-500';
    case 'submitted_to_admin':
      return 'border-l-amber-500';
    case 'submitted_to_client':
      return 'border-l-purple-500';
    case 'approved':
      return 'border-l-green-500';
    case 'pending':
    default:
      return 'border-l-muted-foreground';
  }
}

/**
 * Get background color class for status badges (for visual variety)
 */
export function getStatusBgColor(status: string): string {
  switch (status?.toLowerCase()) {
    case 'active':
    case 'approved':
    case 'completed':
      return 'bg-green-100 text-green-800';
    case 'in_progress':
      return 'bg-blue-100 text-blue-800';
    case 'pending':
      return 'bg-gray-100 text-gray-800';
    case 'on_hold':
      return 'bg-yellow-100 text-yellow-800';
    case 'submitted_to_admin':
      return 'bg-amber-100 text-amber-800';
    case 'submitted_to_client':
      return 'bg-purple-100 text-purple-800';
    case 'cancelled':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}
