# Implementation Plan: Dynamic Process Numbering & Shifting

Implement a robust, gap-less sequential numbering system for processes (1, 2, 3...). If a user changes a number, others will "shift" to accommodate the new order.

## User Review Required

> [!IMPORTANT]
> **Data Repair**: The current duplicates (many "1"s) will be fixed by sorting every process by its **Creation Date** and assigning unique numbers (1, 2, 3...) starting from the oldest.

> [!WARNING]
> **System-Wide Impact**: This change will re-number all existing processes. Any manual "Order" values currently in the DB will be overwritten during the repair phase to establish a valid continuous sequence.

## Proposed Changes

### [Script] [fix-data-sequences](file:///d:/Avi/Work/NexAura/JB_TM/BYD/frontend/app/api/admin/fix-sequences/route.ts) [NEW]
- Create a temporary internal API to:
    - Load all processes.
    - Sort by `created_at`.
    - Update each record with a unique `1..N` sequence.

---

### [Component] [AddEditProcessDialog](file:///d:/Avi/Work/NexAura/JB_TM/BYD/frontend/components/admin/AddEditProcessDialog.tsx)
- Ensure the `sequence_number` field defaults to the calculated "Next" number but remains editable.
- Improve validation to ensure it's always `>= 1`.

---

### [API] [processes route](file:///d:/Avi/Work/NexAura/JB_TM/BYD/frontend/app/api/processes/route.ts)
- **POST (Create)**: If a number `X` is provided, find all processes with sequence `>= X` and shift them up (`+1`). Then insert the new process at `X`.
- **PUT (Update)**: 
    - Determine if the sequence number changed.
    - If moving from `A` to `B`, shift all processes strictly between or at `A` and `B` accordingly to close/open gaps.
- **DELETE**: After deleting a process at index `X`, shift all processes `> X` down (`-1`) to close the gap.

---

### [Page] [JobsAndAssignmentsPage](file:///d:/Avi/Work/NexAura/JB_TM/BYD/frontend/app/contributor_dashboard/jobs-and-assignments/page.tsx)
- Pass calculated `nextSequenceNumber` to the dialog.
- Ensure the table is strictly sorted by `sequence_number`.

---

### [Page] [Admin Processes Page](file:///d:/Avi/Work/NexAura/JB_TM/BYD/frontend/app/admin_dashboard/processes/page.tsx)
- Ensure the admin view also uses the same re-ordering logic and sorting.

## Verification Plan

### Automated/Manual Verification
1. **Creation Test**: Add a new process at the end. Verify it gets `max+1`.
2. **Insertion Test**: Add a new process as #2 when 1, 2, 3 exist. Verify the old #2 becomes #3, and old #3 becomes #4.
3. **Re-order Test**: Change #5 to #2. Verify the list shifts correctly.
4. **Deletion Test**: Delete #3. Verify 4 and 5 become 3 and 4 respectively.
5. **Dashboard Verify**: Check that all dashboards (Contributor, Admin, Client) display the same clean sequence.
