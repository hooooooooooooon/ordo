# ORDO schedule engine

## Implemented contracts

- WBS is independent of discipline. Project-scoped codes are unique; parent references cannot cross projects or introduce cycles. WBS rollups derive from applicable descendant activities, not independent editable dates.
- Activity controls hold an activity code and optional WBS assignment. Existing activities receive stable initial codes and remain unassigned until explicitly classified.
- The civil-day interval is half-open: start inclusive, end exclusive. Milestones have zero duration. SVG coordinates remain based on actual civil days.
- Calendars define a seven-bit weekday mask (Monday bit 0) and dated exceptions. Exceptions override recurring weekdays. A project may specify a default and an activity may override it. Existing projects without a selected calendar retain all-day scheduling.
- Working-day durations and float use the activity calendar. Signed relationship lag uses the successor calendar for FS, SS, FF and SF. Stored-date violation diagnostics are in civil days.
- CPM calculation is read-only. Preview is distinct from the saved schedule. Explicit apply uses a revision-checked batch mutation and is undoable. Calendar edits do not automatically move saved activities.

## Outstanding contracts

- Data Date, actual start and finish, remaining duration, progress measurement and out-of-sequence progress must be modeled separately from planned dates.
- Baselines must capture immutable planned dates and relevant calculation inputs, with explicit selection and comparison.
- Constraints require a documented forward/backward pass policy and infeasibility diagnostics. Never silently discard a constraint.
- Extend the engine and apply policy only after these domain contracts are defined. Preserve calendar-day compatibility, existing undo and revisions, and the append-only migration sequence.
