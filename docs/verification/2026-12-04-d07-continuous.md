# D07 continuous verification

Branch: `work/d01-import`; PR #1 remains Draft; main unchanged. Product NOT GREEN.

Inherited HEAD: `fd98d1a176837f80b35648a9ed354f2c1d9fa7dd1bd5b94ee762321ec138fa5c`.

Final verified functional HEAD: `3b5b03e38faf9b04a41d12aa3cb5ee9d24d83d0c2fdb577e173394a0caf4b8bc`.

## Implemented

- Workspace commands, Data Date, separate Actual Progress editing, baseline creation/selection and variance with historical deleted activities.
- Pointer-transparent baseline, actual and Data Date Gantt layers, comparison-aware fit and optional remaining forecast.
- Independent statused CPM with retained logic, fixed actual endpoints, signed successor-calendar lag, residual work, float, historical violation diagnostics and separate read-only workspace.
- Native functional and browser tests. No migration or new package. Forecast Apply remains disabled.

## Actual evidence

- [47283398710](https://github.com/hooooooooooooon/ordo/actions/runs/47283398710): Native failed because SQLite rows have null prototypes; compare all fields as plain objects, retaining the assertion.
- [47284516104](https://github.com/hooooooooooooon/ordo/actions/runs/47284516104): all jobs pass after controls UI formatting fixes.
- [47284635042](https://github.com/hooooooooooooon/ordo/actions/runs/47284635042): all jobs pass after Gantt comparison.
- [47284758628](https://github.com/hooooooooooooon/ordo/actions/runs/47284758628): browser 11 passed; Core format failed.
- [47285262143](https://github.com/hooooooooooooon/ordo/actions/runs/47285262143): all jobs pass including statused CPM tests.
- [47285365515](https://github.com/hooooooooooooon/ordo/actions/runs/47285365515), [47285563371](https://github.com/hooooooooooooon/ordo/actions/runs/47285563371): format and existing shell heading regression. Restored heading; no tests removed.
- [47285674029](https://github.com/hooooooooooooon/ordo/actions/runs/47285674029): Browser and Security pass; remaining format failure corrected.
- [47285787379](https://github.com/hooooooooooooon/ordo/actions/runs/47285787379): Core, Browser and Security all passed at final functional HEAD. Core includes Node 24, npm ci, format, lint, typecheck, native tests, client/SSR and offline build. Documentation commit requires exact-head confirmation.

Local GitHub DNS failed; local Node is v22. Execution evidence is remote CI, not local or Windows manual verification.

## Next

Preserve all D01–D07 unfinished scope. Constraint persistence and solver including ALAP, negative float, forecast persistence and revision-safe explicit Apply, frozen calendar variance, WBS assignment, Gantt gestures, theme/print and measured performance remain. Do not deploy or force push. Continue autonomously under AGENTS.
