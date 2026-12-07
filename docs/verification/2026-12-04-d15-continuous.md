# ORDO D15-CONTINUOUS verification

2026-12-04 KST. Product NOT GREEN. PR #1 remains open and draft.

## Remote intake

- Repository: hooooooooooooon/ordo; sole write branch: work/d01-import.
- D14 handoff: 4882864c0f2a9e8be2940b75acd1b268d599f93526b354ca9ec4b7fc0e56f3de.
- Main: 63006b98ffc29b09d8d2cc88023317563f5e3aadf1c650cdead781f6cfc2c0b4.
- D14 document HEAD CI 47348583279: all jobs PASS; 201 commits and 228 changed files at intake.
- D15 functional HEAD: ae325e3669b7a181a7d7440e958c9922bc4d3ca6f54126b79a620450a21cf5a5.
- D15 final functional [CI 47356264809](https://github.com/hooooooooooooon/ordo/actions/runs/47356264809): core 66/66, browser 27/27, compiled SSR/offline runtime parity 1/1, format, lint, strict TypeScript, production and offline builds, security all PASS. 229 commits and 234 files before documentation. Documentation HEAD and its own CI must be checked separately via PR #1.
- Actual remote Contents API commits on the existing branch; no force push, main merge, deployment or user database mutation. Direct clone/Node 24 local runtime unavailable in this environment, so execution uses exact-head CI rather than claimed local execution.

## Implemented and verified

1. Gantt reorder: vertical edge Auto-scroll, pointer capture, visible pane/header drop boundary, direct uniform row index and same-target preview reuse. Browser witnesses same-group move, single Revision, discipline rank preservation, Escape and invalid frozen-header drop. CI 47352093280 passed. No virtualization.
2. Feasible mixed Statused CPM v2: actuals and remaining work, two calendars and exception, FS/SS/FF/SF signed lag, mandatory milestone, target finish and excluded Activity. File-backed apply changes only c/d unstarted intervals. Actual, Baseline and both saved Forecasts are preserved. Transaction trigger failure during application and reversal rolls back all changes. Reopen, exact reversal and immutable history verified. No calculation policy or apply guard changed.
3. Forecast audit v2: transaction captures application-time names for changed and excluded IDs. Reader validates full unique name coverage, rejects malformed name evidence, and returns original names after reversal. Old records without both new fields fall back to Forecast-capture names with explicit source, without rewriting. Native test renames before apply and after reverse, checks original names and invalid evidence. Browser opens both history tables after rename and reload, confirms names from apply. No schema migration, no cryptographic tamper claim. Exact-head reversal still enforced.
4. Excel Bake: deterministic ZIP32 native OOXML, no added package dependency. ScheduleReport is the saved-data authority. Master Schedule has 4 nominal weeks / 8 slots per Gregorian month, merged headers, date range labels, merged colored activity cells, milestone mark, A3 landscape print area/title rows, frozen panes. Register holds exact half-open dates and durations; workbook has explicit compressed-axis policy. Formula-like names remain inline strings; XML escaping and ZIP CRC verified. Size limits fail explicitly. Browser downloads actual revision-named XLSX and verifies package/filtering and unchanged DB; existing multipage print remains.
5. Independent openpyxl 3.1.5 opened actual synthetic XLSX bytes emitted by CI 47354461842: 14,359 bytes, ZIP testzip clean, two sheets 8x28 and 3x8, merged ranges including L7:M7, E7/A2 freeze, paperSize 8 landscape, print area and repeated title rows. Native date values 2028-01-31 and 2028-02-04, milestone 2028-03-01. Microsoft Excel desktop open/print and visual inspection remain unverified.
6. The timeline now exposes aria-busy. A keyboard operation after an API-persisted drag must wait for the UI to accept the returned revision. This does not relax pending mutation protection.

## CI failure and correction history

- Intermediate 47352530182, 47352902649, 47353378651: format errors, corrected using actual formatter diff.
- 47353556011: redundant regex escape lint error in ZIP writer, removed; browser/security passed.
- 47354189127: TS7022 for mixed fixture patch, explicit type annotation.
- 47354461842: all PASS, first integrated workbook and feasible mixed v2 functional checkpoint (ec478f27ba8bcfcfd5e2b9061b51d738dd0358b3f9437992ac00892c32f83f9a).
- 47355277151: audit formatting and compact milestone keyboard test failure. Observed DB resize completed before client readiness; exposed aria-busy and synchronized next keyboard input without removing any assertion or weakening command guard.
- 47355907419: TS7022 for malformed fixture, explicit annotation.
- 47356264809: all jobs PASS including expanded native audit and browser history. Intermediate superseded/cancelled runs are not PASS evidence.

## Measured performance

Same-head Chromium CI synthetic workload; one run per checkpoint, not causal benchmarking.

- D13: 500 Activities 8,248 SVG, mount 140 ms, save 112 ms; 1,000 Activities and 1,960 relations 17,088 SVG, mount 262 ms, comparison 578 ms, collapse/expand 203 ms, save 148 ms.
- D14: 500 Activities 8,248 SVG, mount 183 ms, save 128 ms; 1,000 Activities and 1,960 relations 19,088 SVG, mount 331 ms, comparison 907 ms, collapse/expand 235 ms, save 158 ms.
- D15 first integrated CI 47354461842: 500 Activities 8,248 SVG, mount 136 ms, save 111 ms; 1,000 Activities and 1,960 relations 19,088 SVG, mount 290 ms, comparison 803 ms, collapse/expand 232 ms, save 109 ms.
- D15 final functional CI 47356264809: 500 Activities 8,248 SVG, mount 153 ms, save 105 ms; 1,000 Activities and 1,960 relations 19,088 SVG, mount 307 ms, comparison 838 ms, collapse/expand 229 ms, save 118 ms.

Reorder target lookup is O(1) per event; no claim that it alone caused whole-render changes. Need repeated drag/resize at scale, touch, target PC and relation-heavy profiling before virtualization.

# ORDO — D16-CONTINUOUS

## 0. Owner contract and continuation

Inherit all valid D01–D15 contracts, AGENTS.md, design system, workspaces, architecture, engine and every unfinished D15 item. This instruction neither supersedes nor narrows earlier scope. Continue actual design, implementation, tests, commits and non-force pushes until near session limit; no new kickoff approval. Continue independent work during CI. Solve ordinary design/technical/test problems internally; no unnecessary local terminal request. Design first, functional tests after implementation. Never merge main, force push, deploy or reset user databases. Product NOT GREEN.

## 1. Actual remote intake

Use only hooooooooooooon/ordo work/d01-import for development. Verify actual branch and main SHAs, PR #1 open/draft, latest push CI and logs before further writes. Last verified functional HEAD and CI are stated above. The latest documentation HEAD must be resolved from actual remote, not guessed; check its own CI. Main must match the intake SHA above unless an owner-authorized external change is independently confirmed. Read AGENTS.md, roadmap, architecture/frontend.md, architecture/schedule-engine.md, design/design-system.md, design/workspaces.md and D12–D15 verification documents. Do not stop at intake.

## 2. P0 — project controls and policy compatibility

Preserve the new feasible mixed file DB test and original conflict cases. Extend both directions of Planned/Forecast cross-apply and exact-head reverse protection, foreign IDs and revision races, populated immutable audit Legacy DB upgrades 0010/0011/0012 and actual SSR/offline command parity. Do not reinterpret historical policy results with the current engine. If a new policy is required create a new Forecast Revision. Review reproduction guard and version-dispatch architecture before changing it; delayed reversal remains blocked until a separately designed conflict policy and owner approval. Preserve Actual/Baseline and rollback semantics.

## 3. P1 — immutable audit readers

Keep Planned and Forecast Application/Reversal readers independent. Preserve original application-time names and dates, source policy, project/record identity and Revision. Legacy Forecast records without name evidence use clearly identified capture-time names; do not backfill guessed history. Extend malformed/duplicate/missing/foreign/wrong-ID witnesses, audit-detail browser diagnostics and no-write reads. Check name evidence compatibility and populated legacy file DB. Undo/Redo is not audit reversal. Keep exact-head protection, no delayed reverse.

## 4. P2 — Master Schedule interaction and performance

Preserve WBS independent rank (0012), discipline sort_order, single atomic target move and classification separation. Keep actual vertical Auto-scroll and viewport drop protection. Next add actual pointer-cancel/lost-capture and cross-group rejection witnesses, real Chromium touch emulation for small bars and milestone, repeated drag/resize/reorder at 1,000+ rows and dense relations. Verify persisted revisions, selected Activity and focus. Profile SVG rebuild and comparison layer switches, repeated measurements, narrow viewport and target PC. Prefer reduced duplication and stable geometry over premature virtualization. React owns workspace; SVG adapter owns render and gesture; common row and date coordinate authority. Work-name-first columns, code legibility, frozen header, actual/baseline/forecast/critical hierarchy, relation-line readability. Never replace WBS reorder with discipline ordering or per-row requests.

## 5. P3 — UI foundation

Retain Tailwind v4, Radix, shadcn-pattern, Lucide and semantic tokens. Complete only actual consumers of Button/IconButton/Input/Select/Checkbox/Tooltip/DropdownMenu/Tabs/Popover/Dialog/Resizable/Separator/DataTable and status. Native controls may remain where density and accessibility warrant. Verify keyboard/focus, contrast, light/dark, narrow view, long Korean labels; separate controller responsibility, API and persistence boundary. No empty component library or unrelated dependency expansion.

## 6. P4 — workspace integration and output

Continue Library standard/user/version/project application, discipline Checklist/Activity link, BoD, permitting workflow/schedule, deliverables, decisions/change control and backup/restore as real saved workflows. Definition and project instance remain distinct; checklist status is not automatically Activity progress. Do not postpone these indefinitely behind scheduling.

Excel: retain actual XLSX writer, saved Snapshot authority, native dates and formula-safe strings; use explicit Gregorian compression policy. Verify real desktop Excel opens without repair, print preview, longer durations/pages, Korean labels and representative design schedules. Review capped package size and memory use; no silent clipping. Current cell-based output is not precise geometry. Keep accurate date register and no storage changes.

Graphical report: design read-only paginated report model separate from edit viewport. Reuse exact fractional ReportTimeline positions; explicit date range, nominal weeks vs actual dates, row segmentation, repeat headers, milestone, bar labels and A3 landscape; select planned/baseline/actual/forecast comparison from saved evidence and page contents. Implement actual graphical print and dedicated PDF export authority, verify generated file and contents/geometry across pages. Do not simply print editor or call browser print a dedicated PDF engine. Excel graphic shapes and report visual hierarchy remain further scope.

## 7. Verification and next handoff

Preserve all Core, SQLite transaction/rollback, revision collision, immutable reopen, populated migrations, strict type/lint/format, actual Playwright pointer/touch, production/offline build, compiled runtime parity, security, large-row performance, narrow viewport and file-output witnesses. Use isolated temporary DB; never change user data. Build PASS is not runtime PASS. Do not delete failures or weaken guards merely to pass. At session limit verify exact latest remote SHA, last functional PASS SHA, document HEAD and separate CI, main and PR draft status, actual logs and measurements; update roadmap/architecture/design/verification and PR description. Provide a detailed D17-CONTINUOUS instruction inheriting all unfinished work and this continuation routine. NOT GREEN.
