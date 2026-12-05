# D14-CONTINUOUS verification and D15 handoff

Product NOT GREEN. Preserve all D01–D14 contracts and outstanding scope. Branch work/d01-import only. PR #1 Open/Draft. No main merge, force push, deployment or user DB reset.

## Actual functional evidence

- Inherited D13 HEAD and completed CI are recorded in [D13 verification](2026-12-04-d13-continuous.md).
- `12286a671ebedb721b7136ecd7acfee602a99c9cc50ec06f11b50d44e22817e2`: WBS target move and Gantt direct reorder. Initial CI 47346161155 failed Format and Browser; corrected.
- `39936e5505a1d1129a66653f379fea6fd724cdaaf6a6e118f0fe46038cc27434`: independent frozen Forecast Application/Reversal evidence reader, detail UI and damage tests. CI 47346437597 exposed TypeScript proxy/test typing errors.
- `500351a6cfc378ec94582c0c7728150e9dde90e396f72a3c1934a21e476bf4c6`: corrected AppShell action proxy and test typing. CI 47346665076 all PASS, native 57/57, Browser 25/25, compiled runtime 1/1.
- `fdd0817d90fe62a27580da02ab19e1fd30c0b5d6e4dc90833861c7d6640c84a0`: mixed file DB, cross-apply/reverse and 0010/0011 upgrade witnesses. Subsequent commits fixed Format and an optional constraint type.
- `bbd953c718d723fbbcadfb7e3351123ffd6f218375a2efc6ed32d816e8e0f918`: saved Snapshot schedule report model, register and Chromium print witness. Subsequent commits corrected the snapshot prop, isolated named print page, formatted JSX and normalized SQLite test snapshot prototypes.
- Last functional HEAD: `4e9c442cf8b9364a99328c7672cfb1ae1496c0d8ff7e0aa34bcb4ea4c6ab58ae`.
- [CI 47347993788](https://github.com/hooooooooooooon/ordo/actions/runs/47347993788) exact last functional HEAD: Core, Browser and Security all PASS. Native 61/61, Browser 26/26, compiled SSR/Offline Runtime Parity 1/1. Format, Lint, TypeScript Strict, Production/Offline Build and Security PASS.
- CI 47347793633: all new CPM/cross-application/migration tests passed and Browser 26/26 passed; report unit test failed only on null-prototype SQLite objects versus structuredClone comparison. Corrected and verified at last functional HEAD.
- Main unchanged at `63006b98ffc29b09d8d2cc88023317563f5e3aadf1c650cdead781f6cfc2c0b4`. This document records the functional HEAD before the documentation-only commit; D15 must verify the actual latest remote and CI.

## Implemented scope

Target WBS move is one explicit command, one project Revision and one SQLite transaction. Source and target must share the group. Intervening ranks shift through a temporary vacant rank; discipline order is untouched. Core, actual browser direct drag and compiled parity are covered.

Frozen Forecast Application/Reversal readers validate original policy, project, source/applied/reversed Revision, exact changes, exclusions, identity and inverse dates; no current names or recalculation used for historical display. Legacy reversal format is retained. Exact-head reversal checks reconstructed input identity. Delayed reversal remains blocked.

Complex Statused CPM fixture persisted with v1/v2, mixed calendars, actuals, target change, constraints and conflict diagnosis. Frozen records and Actual/Baseline survive file reopen. Planned/Forecast cross-apply and reverse rejects stale or wrong-type records. 0010 and 0011 upgrade to 0012 and rank persistence are verified.

The separate schedule report model projects saved Revision to WBS-ordered printable/applicable plan rows. The report workspace renders a read-only register, isolated named A3 landscape page, repeating header and non-splitting rows. Playwright generated a multipage PDF from 118 eligible rows and confirmed unchanged stored snapshot. This is browser print foundation, not native Excel Bake or standalone PDF export.

## Actual performance

D14 last functional CI: 500 rows, 8,248 SVG elements, mount 183 ms and save 128 ms. Dense 1,000 rows/1,960 relationships, 19,088 SVG elements, mount 331 ms, WBS/comparison 907 ms, collapse/expand 235 ms, save 158 ms. Earlier D14 full PASS: 206/147 ms for 500 and 371/1085/266/165 ms for dense. D13 final: 140/112 and 262/578/203/148 ms. WBS handle adds two SVG elements per Activity. Repeated controlled measures are needed before attributing performance changes. No virtualization introduced.

## D15-CONTINUOUS — execution authority and next work

Inherit AGENTS.md, roadmap, frontend architecture, schedule engine, design system, workspaces and all effective D01–D14 decisions. Do not narrow unfinished work. Start actual development immediately, design before implementation and functional tests afterward. Continue independent work during CI. Do not stop after individual implementation, commit, push, PASS or interim report. Work until session resources approach their limit. Non-force push only to work/d01-import. Maintain PR #1 Open/Draft. No main merge, deployment or user database reset. No unnecessary owner terminal requests.

1. Intake: verify current remote branch, main, PR status, commit and change counts, exact-head CI jobs/logs and this functional baseline; fix actual failures. Read all required documents and both D13/D14 verification records. Preserve previous evidence.
2. P0 Controls: expand feasible mixed-network Forecast application with started/complete actuals, multiple calendars, all relation types and target v2; verify exact endpoint reproduction, original Baseline/Actual, immutable reopens and separate audit. Review old-policy Apply reproduction compatibility; never recalculate a saved result into a new authority. Expand cross-conflict cases in both directions and rollback. Delayed reversal blocked pending independent approved policy. Preserve Gregorian boundary guards and migration sequence; extend populated legacy DB fixtures and runtime parity.
3. P1 Audit: retain independent Planned/Forecast readers and exact-head inverse checks. Expand damage, duplicate, missing, cross-project and browser historical detail verification. Verify old names and dates after unrelated edits. No mixing calculation apply, Undo/Redo or audit reversal. No reader writes.
4. P2 Master Schedule: prioritize actual pointer capture, Escape, vertical Auto-scroll during WBS drag with long rows, repeated drag/resize at 1,000+, touch small bars/Milestones, narrow viewport, selection/focus restoration, dependency and critical-path readability, Planned/Baseline/Actual/Forecast visual hierarchy and report separation. Use shared row/date model, React workspace and SVG adapter boundaries. Measure actual render/interaction; investigate WBS handle element count and comparison overhead. No speculative virtualization. Maintain separate discipline and WBS ranks; cross-group classification is independent of within-group reorder. Verify persisted reorder and transaction, Revision, target/group boundaries. Test target PC when accessible.
5. P3 UI Foundation: finish actual consumer-driven Button/IconButton/Input/Select/Checkbox/Tooltip/DropdownMenu/Tabs/Popover/Dialog/Resizable/Separator/DataTable/status surfaces. Maintain Tailwind v4, React, Radix/shadcn-pattern and Lucide. Keep appropriate native controls; no unused wrappers. Normalize controller responsibility, data ownership, keyboard, focus, Light/Dark, contrast and narrow layout.
6. P4 Product Integration: advance Library standard/user/version/upgrade flow, discipline Checklist, Checklist–Activity linkage, BoD, permitting procedures and schedules, deliverables, decision/change management, Excel Bake, PDF and print, local launch and backup/restore. Design true report model and reusable page/timeline mapping (A3 4-week/8-half-week, actual Gregorian/month boundaries), separate saved plan and frozen comparisons, actual OOXML Excel Bake and dedicated PDF. Do not call existing register or browser print complete Excel/PDF output. Use real data and explicit output authority; test file contents and multi-page layout.
7. Verification: preserve native functional tests, temporary SQLite files, transaction rollback and Revision conflicts, immutable reopen, migration, TypeScript Strict, Lint/Format, real Chromium and touch emulation, production/offline build, actual compiled SSR/Offline command parity, Security Audit, 1,000+ rows and dense relationships, narrow/print. Build is not runtime proof. Do not remove meaningful tests for PASS. Distinguish CI machine evidence from actual target PC evidence.
8. Continue through coherent increments. Before session end, verify actual latest remote HEAD and same-head CI; record source and documentation HEAD separately where needed, main/PR, failures, actual measurements, implemented and verified scope, outstanding work and exact next resume point. Update roadmap, architecture, workspaces, verification and PR description, retain Draft. Provide detailed D16-CONTINUOUS inheriting full scope and continuation routine.

NOT GREEN.
