# D08 continuous verification

Branch: `work/d01-import`; PR #1 remains Draft. Main unchanged. Product NOT GREEN.

Inherited HEAD: `808cae185b17bc78ad88137ef4d3b7e26b89b953781a96038cb809cc96ee64b1`.

D08 functional checkpoint: `42f579440fc7fb0437ef25090d81bd056177f135d52287e18f689422fb468f40`. This is a source checkpoint, not a verified full-pass designation.

## Implemented source

- Constraint types, validation, independent bounds and actual/calendar/boundary diagnostics, signed workday float.
- Append-only migration 0005, Drizzle schema, project-scoped repository reads, snapshot, revision-checked transactional replace/clear, explicit deletion guard, duplicate project ID remapping. Baseline payload remains unchanged; existing migrations are immutable.
- Project Controls editor, controller and AppShell save command. Planned CPM lower/upper passes, actual ALAP placement against placed successors, signed negative float and revalidation. Statused CPM retains fixed actuals, uses movable residual bounds, ALAP and rechecks retained logic. Both expose diagnostic UI. Infeasible forecast overlay suppressed.
- Planned Apply with constraints remains disabled; Forecast persistence and Apply are not implemented. Existing unconstrained calculation/apply contract remains.
- Native domain/store/CPM tests and browser editor workflow added. No dependency or existing migration changes.
- Formatter failure diagnostics print exact diff without weakening the required CI check.

## Actual evidence

- [47286141757](https://github.com/hooooooooooooon/ordo/actions/runs/47286141757): inherited D07 exact-head Core, Browser, Security all pass.
- [47290994271](https://github.com/hooooooooooooon/ordo/actions/runs/47290994271), [47291397444](https://github.com/hooooooooooooon/ordo/actions/runs/47291397444), [47291721700](https://github.com/hooooooooooooon/ordo/actions/runs/47291721700): D08 formatting failures; last run Browser and Security passed. Subsequent commits addressed formatter output.
- [47292124629](https://github.com/hooooooooooooon/ordo/actions/runs/47292124629): formatter diff exposed exact two-file changes, applied in following commits.
- [47292231328](https://github.com/hooooooooooooon/ordo/actions/runs/47292231328): format and lint passed; typecheck failed because AppShell action mapping omitted saveConstraints. Fixed in `7e527e6ac254c769e25c8d65e733cbf830587b4cc411cd61be8483f3c817f64a`.
- [47292517941](https://github.com/hooooooooooooon/ordo/actions/runs/47292517941): new statused source format failure, exact diff applied at functional checkpoint.
- [47292709913](https://github.com/hooooooooooooon/ordo/actions/runs/47292709913): functional checkpoint CI was in progress at record creation. New doc HEAD must be independently verified.

Local GitHub DNS failed; local Node 22 is not the pinned Node 24. No local full test or Windows/manual claim. Some intermediate push runs were cancelled by newer pushes. No D08 complete PASS claim.

## Next

Resolve exact-head CI failures, verify both solver paths and storage/browser behavior. Establish separate persisted Forecast Revision authority and explicit Apply transaction including source revision, Data Date, progress, calendars, relationships, constraints and policy; do not move actuals or apply infeasible results. Add constraint-aware planned Apply only after authority design and witnesses. Preserve D01–D08 pending WBS, comparison, Gantt, UI foundation, performance, theme/print, detailed discipline knowledge and outputs. Continue under AGENTS without deployment or force push.
