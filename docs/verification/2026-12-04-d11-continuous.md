# D11 continuous verification — 2026-12-04 KST

## Authority

Repository `hooooooooooooon/ordo` (SHA-256), branch `work/d01-import`, Draft PR #1. Entry HEAD `f02d70715adbc120f4d1cf56e49694b5aa512eb3475b922e198b731507339dad`. Main remains `63006b98ffc29b09d8d2cc88023317563f5e3aadf1c650cdead781f6cfc2c0b4`. No merge, force push, deployment or DB reset.

## Implemented increments

- `b8ed4c38`: migration 0009, independent target finish, Planned and Statused target backward pass, v1/v2 Forecast policy separation, target UI and apply guards.
- `e14e79db`: Frozen Calendar working-duration and endpoint comparisons, Planned/Actual/Forecast consumers.
- `f552b3d1`: FS/SS/FF/SF endpoint witnesses, retained restart versus actual violation, constraint applicability, frozen forecast inputs.
- `eb552aeb`: target AppShell action, WBS group drag/cancel/detail reassignment and target UI browser tests.
- `0e75779c`: migration 0010, independent constrained Planned Apply, explicit confirmation, revision, candidate revalidation, immutable audit, rollback and file reopen test.
- `03633066`: normalize negative zero working variance; compare persisted Activity values independent of SQLite row prototype.
- `e17fe196`: connect verified constrained transaction to CPM UI and add browser confirmation/cancel/target conflict scenario.
- `a43a194d`: WBS sibling reorder and parent subtree exclusion; transaction and core regression test.
- Formatting-only increments apply exact CI-generated diffs without weakening tests.

## Actual execution evidence

- [D10](https://github.com/hooooooooooooon/ordo/actions/runs/47325479190): 44 Core, 16 Browser, all gates passed.
- [D11 intermediate](https://github.com/hooooooooooooon/ordo/actions/runs/47328117046), `2752548d`: format/lint/typecheck and 18 browser tests passed; Core 47/49, negative-zero and SQLite null-prototype comparison failures corrected in later source.
- [D11 planned transaction](https://github.com/hooooooooooooon/ordo/actions/runs/47328542778), exact head `00ffa90b3cfe2dfde819e2c9932ba22ecd6db25cd9db9d733276bc3c86232b39`: Core 50/50, Browser 18/18, security, format, lint, typecheck, production and offline builds passed.
- [D11 planned UI](https://github.com/hooooooooooooon/ordo/actions/runs/47328962539), exact head `c694b697f491b8cb44d786fdb67fa046f64cda5f218443e11f568a5bbb16e149`: Core 50/50, Browser 19/19, security, format, lint, typecheck, production and offline builds passed.
- [D11 WBS reorder](https://github.com/hooooooooooooon/ordo/actions/runs/47329304540), exact functional head `431878d42820776a7780ea68f641e0c0c0ab9dddef482f48620f633f5e12200f`: security success; core success; browser success. core: ℹ tests 51, ℹ pass 51, ℹ fail 0; browser: 19 passed (19.8s). All exact-head jobs passed.

Local Git execution was blocked by DNS in this environment; changes were committed through the remote Git API with expected-head non-force updates and verified on remote CI. Owner-machine Windows/WSL, actual production and offline command parity, printing, narrow viewport and large-tree measurement are not claimed. The subsequent documentation-only commit has separate CI status.

## D12 continuous kickoff

1. Confirm exact remote HEAD, latest CI and prior verified functional SHA. Inherit AGENTS, D01–D11, roadmap, frontend/engine and workspace/design contracts. No additional start approval.
2. Verify WBS sibling ordering via real browser, including boundary buttons, persistence and subtree move protection. Improve parent moves, Activity placement and measured large-tree rendering.
3. Expand target and constraint boundary matrices using mixed calendars, holidays, negative lag, milestones, actual-fixed endpoints, excluded activities and simultaneous constraints. Preserve natural and target authority and frozen policy compatibility.
4. Review and implement a validated immutable Planned application reader and independent audited reversal policy; maintain no delayed Forecast reversal until an explicit conflict algorithm is verified. Keep started Activity protection and rollback tests. Validate both SSR and offline command execution and existing file database migration/reopen with isolated fixtures.
5. Improve Master Schedule split widths, detail collapse, header, labels, drag handles, auto-scroll and narrow viewport. Measure real row/edge counts and latency before virtualization. Preserve one shared row/date coordinate model and one mutation per completed gesture.
6. Complete actual shared component consumers and code normalization; continue Library, design checklist, BoD, permitting, deliverables, Excel Bake, PDF and print scope. Retain all existing roadmap work, no empty abstractions.
7. Run functional Core, rollback/revision/migration, strict TS, lint/format, real Playwright interactions, security and both builds; inspect and repair failures. No arbitrary test removal or text-only test expansion. Continue independent work during CI.
8. Continue actual implementation until approaching the active session limit. Commit and non-force push on the existing branch, confirm exact remote HEAD and CI evidence, update roadmap/verification and provide the next detailed kickoff. No main merge, force push, deployment or DB reset.

Product NOT GREEN; PR remains Draft.
