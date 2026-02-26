/**
 * Tailwind class names that use slash (opacity) syntax.
 * Kept in a separate file to avoid "Unterminated regexp literal" parser errors
 * when the same strings appear inside JSX in ClientJobDetailsDialog.tsx.
 */
export const clientJobDialogClasses = {
    headerBg: "bg-muted/20",
    progressCard: "bg-muted/40",
    doneIcon: "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400",
    reviewIcon: "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400",
    approveBtn: "text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 border-green-200",
    rejectBtn: "text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 border-red-200",
    rejectBox: "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800",
    taskRow: "bg-muted/50 hover:bg-muted/70",
    fillBlue: "fill-blue-200 dark:fill-blue-900/50",
} as const;
