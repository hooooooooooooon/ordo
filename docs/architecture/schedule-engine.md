# ORDO schedule engine

## Implemented contracts

- WBS is independent of discipline. Project-scoped codes are unique; parent references cannot cross projects or introduce cycles. WBS rollups derive from applicable descendant activities, not independent editable dates.
- Activity controls hold an activity code and optional WBS assignment. Existing activities receive stable initial codes and remain unassigned until explicitly classified.
- The civil-day interval is half-open: start inclusive, end exclusive. Milestones have zero duration. SVG coordinates remain based on actual civil days.
- Calendars define a seven-bit weekday mask (Monday bit 0) and dated exceptions. Exceptions override recurring weekdays. A project may specify a default and an activity may override it. Existing projects without a selected calendar retain all-day scheduling.
- Working-day durations and float use the activity calendar. Signed relationship lag uses the successor calendar for FS, SS, FF and SF. Stored-date violation diagnostics are in civil days.
- CPM calculation is read-only. Preview is distinct from the saved schedule. Explicit apply uses a revision-checked batch mutation and is undoable. Calendar edits do not automatically move saved activities.

## Project controls: D06 authority

- Saved plan remains the Activity interval. Actuals are separate records; the legacy Activity status is not the authority for actual progress. Missing progress means unreported, not inferred from status or percentage.
- Data Date is an explicit project civil-day boundary. Actual start and finish cannot be after it. Non-milestone actual finish is exclusive; a completed milestone has equal start/finish. Actual dates are never normalized against a work calendar.
- Original and remaining durations are explicit nonnegative working-day integers, independent of the stored plan. Non-milestone original duration is positive; unstarted/in-progress remaining duration is positive; completed remaining duration is zero. Milestones have zero duration and cannot be in progress. Progress is explicitly entered as an integer 0–100 and cannot infer actual dates.
- A Data Date edit and actual progress write are revision-checked transactions. Rewinding or clearing a Data Date is rejected if existing actuals would become invalid. Planned date edits do not change actual records; a milestone type change must remain compatible. Ordinary Activity deletion is blocked while a progress record exists; explicit progress clearing is audited before deletion is permitted.
- A Baseline captures the saved plan, original activity IDs, dependencies, WBS and activity codes, calendar definitions, assignments and exceptions, as immutable JSON with source revision and timestamp. It does not capture live progress or calculated preview. Working durations are reproducible from frozen calendar inputs. Multiple snapshots and explicit active selection are supported; deleting a current activity cannot mutate historical payloads.
- Duplicate Project is a new planning instance, not a historical continuation: calendars, WBS and planned activities are copied under new IDs, while Data Date, actual progress, Baselines and active selection start empty. Source history remains intact.
- Civil-day variance is current saved endpoint minus frozen endpoint; positive means later. Unmatched activities have no variance. Forecast and actual variance are distinct future consumers.
- Planned CPM is unchanged. The future statused forecast must preserve fixed actual endpoints, calculate residual work from Data Date using the activity calendar and successor-calendar lag, and report out-of-sequence relationships rather than moving actuals. Retained logic is the initial proposed policy: unresolved predecessor bounds constrain remaining work; actual violations are separately reported. Until that algorithm and its apply contract are implemented, do not present planned CPM as a statused forecast.

## Outstanding contracts

- Connect Data Date and explicit actual progress to the statused forecast and UI; implement retained logic and out-of-sequence diagnostics.
- Connect active Baseline to Master Schedule and display duration/variance using frozen inputs.
- Constraints require a documented forward/backward pass policy and infeasibility diagnostics. Never silently discard a constraint.
- Extend the engine and apply policy only after these domain contracts are defined. Preserve calendar-day compatibility, existing undo and revisions, and the append-only migration sequence.
