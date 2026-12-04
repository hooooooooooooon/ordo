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

## D07 statused forecast design

Statused CPM is a separate, read-only calculation; a Data Date is required. Use the same project and activity calendars as planned CPM. A missing progress record uses the planned working duration only as an explicitly unreported estimate. A reported unstarted activity uses its remaining duration, not its original duration. A completed activity has fixed actual endpoints and no remaining work or float.

For in-progress activities, the actual start is immutable; remaining work begins no earlier than Data Date on the activity calendar. Compute predecessor endpoint bounds in topological order. FS/SS bounds on a historical start that exceed that start delay the remaining segment under retained logic; FF/SF bounds on an unfinished finish constrain the remaining segment finish. Fixed actual endpoints remain unchanged, even if a relationship is violated. Lag uses the successor calendar. If a fixed target precedes its required bound, retain a relationship diagnostic and distinguish a known actual source from a forecast source. Negative lag is allowed and an actual target is not a violation solely because its predecessor is unfinished.

The backward pass operates on remaining work. A fixed source endpoint does not constrain movable remaining work through that link; a completed target is historical and cannot constrain future work. Incoming start relations to in-progress successors constrain their remaining restart when the source is movable. Float is measured in working days for unfinished segments; completed activities have no float. This first increment has no constraint solver and no forecast persistence/apply. It must return an explicit calculation failure for missing Data Date or invalid/cyclic inputs, and always disallow Apply. Planned CPM, actuals, plan and Baselines are not mutated.

## D07 product consumers

Project Controls connects Data Date, actual progress editing, immutable baseline selection and saved-plan variance. Master Schedule overlays the active baseline, actual elapsed reporting interval and optional residual forecast as pointer-transparent layers. Actual elapsed reporting is not proof of uninterrupted work. Statused CPM is separately readable and does not apply its result to the plan.

## D08 constraints and placement

- Constraints are independent project-scoped Activity records. One explicit ASAP/ALAP policy may coexist with at most one of each dated type. No policy means ASAP. Mutually contradictory dates remain stored and are diagnosed by the solver. Migration 0005 adds the composite foreign key, type/date checks, and a partial unique placement index.
- The revision-checked save replaces the complete constraint set in one transaction; an empty set explicitly clears constraints. Activity deletion requires explicit clearing. Project duplication copies constraints under remapped activity IDs; historical baselines are unchanged. SSR and offline use the same store command.
- Planned CPM converts lower bounds to the earliest working start and upper bounds to the latest working start, propagating them with successor-calendar lag. The earliest calculated project finish is the current late-pass boundary; an independent project deadline is not yet implemented. ALAP selects a feasible actual placement by reverse topological traversal against placed successor endpoints. Revalidate every placed relationship. Negative float remains signed working days; it is not baseline variance.
- Finish is an exclusive boundary: for a positive-duration activity an exact finish requires the preceding day to be working; milestones require the boundary day to be working. An infeasible exact date is diagnosed rather than accepted as an alternate date.
- Statused CPM keeps actual start and finish fixed. Start bounds constrain only unstarted work; finish bounds constrain remaining work. ALAP changes only residual placement. Historical actual conflicts are retained, and retained-logic relations are checked again after placement. Completed activities have no future float. Forecast Apply remains false.
- Project Controls includes an independent editor; CPM shows placement and constraint diagnostics. Planned Apply remains disabled when constraints are present until the authoritative transaction is validated. Infeasible forecast bars are suppressed. These D08 increments require exact-head CI confirmation.

## D09 forecast revision and explicit application

- Migration 0006 stores immutable Forecast revisions by project and ID. Each record captures source Revision, timestamp, name, original calculation inputs, the retained-logic policy identifier and the exact result, including failed calculations and conflicts. Migration 0007 separately stores immutable explicit application audits with before/after plan endpoints and exclusions.
- The server calculates the stored payload inside the existing revision-checked transaction. The client cannot supply authoritative result or date patches. The saved payload remains readable independently of the live calculation. A project duplicate starts with no historical Forecast or application records.
- Input currency is distinct from the project mutation Revision. A canonical comparison uses Data Date, planned interval and applicability/milestone, progress, dependency, calendar and constraint inputs; ignores display names, ordering, baseline selection and unrelated metadata. Saving a Forecast increments project Revision but does not itself change inputs.
- A saved Forecast can be explicitly applied only if it is current, its frozen result reproduces under its versioned policy, calculation is possible, and actual/relationship/constraint diagnostics and negative float are clear. The server derives the plan patches itself. Only unstarted work is eligible; completed, in-progress and non-applicable activities are excluded. Residual restart is never written into actual start or a started activity plan.
- Candidate plan relationships and statused forecast endpoints are checked again. Plan changes and the separate application audit commit atomically with Revision protection. Failure rolls back both. Applying does not change actuals, Baselines or saved Forecast payloads. Existing plan undo/redo is cleared on successful Apply; an explicit audited reversal is not implemented.
- Statused CPM provides a live calculation, named Forecast save, historical reopen, currency indicator and guarded application preview/confirmation. Existing engine-level live Apply remains false; constrained Planned CPM Apply remains disabled. This increment is not a complete constraint solver or final product validation.
- When calculation semantics change, introduce a new policy version and preserve historical result decoding. Do not reinterpret frozen records using a new algorithm. Performance, SSR/offline equivalence and broader constraint witnesses remain gates.

## Outstanding contracts

- Complete D08 verification, broader constrained network witnesses, actual/forecast comparison and authoritative constraint Apply.
- Frozen calendar duration and actual/forecast variance; print, narrow viewport and performance verification.
- Verify the D09 Forecast revision and application implementation, SSR/offline parity, audited reversal, saved-forecast comparison and large network performance. Verify deadline authority, boundary cases and infeasibility diagnostics.
- Extend the engine and apply policy only after these domain contracts are defined. Preserve calendar-day compatibility, existing undo and revisions, and the append-only migration sequence.
