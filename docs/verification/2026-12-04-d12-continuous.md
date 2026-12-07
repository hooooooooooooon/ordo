# D12-CONTINUOUS verification and D13 handoff

Product NOT GREEN. Branch work/d01-import, PR #1 Draft. No main merge, force push, deployment or user DB reset.

## Evidence

- D11 inherited HEAD: `80db0ef3c8eb84c65890f9f934bac4b1b38ff2f84f54a50f9470a6f6a1ff7e55`. CI 47329575814 passed.
- D12 WBS collapse/reparent and sibling browser witnesses: `bad3bc9ab9589ba71d5ec3f38c15eabeee59b63bf57e668f205bf3dcb93a0059`.
- Frozen Planned Application reader and CPM history, Gantt edge scrolling: CI 47330748569, HEAD `e8f361722fc7ac230383434b698151f21f03e81952d0bedd2b28456d50359228`, 51 native and 21 browser tests passed.
- Planned reversal migration 0011, exact-head policy, atomic restore/rollback/reopen and browser confirmation; detail collapse preserving draft and narrow overlay: CI 47331329061, HEAD `24a8dcb52f9a05d09b184b02bcf21245323560ca033da43e154a8855ebb4acad`, all jobs passed.
- Combined mixed calendar network and 500 Activity actual browser witness: CI 47331867179 Browser 22/22 passed; Core lint failed (unused destructured fields). First measurements: 168 ms mounted, 108 ms keyboard move/persistence, 7,248 SVG elements, scroll height 15,578 px, client height 766 px. Single CI environment, no general performance guarantee.
- Final functional HEAD: `b7aaf1605e43e5386bcd94dfea2acc9e4ac825635b60ca499ca2a63ccf4f4b98`. [CI 47332809993](https://github.com/hooooooooooooon/ordo/actions/runs/47332809993): Core 52/52, Playwright 22/22, compiled runtime integration 1/1, TypeScript, format, lint, production/offline builds and moderate audit all PASS; zero vulnerabilities reported. Browser repeat measurement 142 ms mounted, 85 ms keyboard move/persistence, same 7,248 SVG elements.
- Earlier failures: formatting, ambiguous date locator, SVG detach before browser readiness, default keyboard snap expectation, lint and inferred constraint Map type. Corrected and rerun. Runtime test initially returned 200 on foreign Host probe sent via Fetch; raw HTTP request eliminates header normalization and confirms rejection on both actual servers. SSR route missing planned_reverse was corrected. No tests removed or security gate bypassed.
- Actual runtime test: production SSR creates and applies a constrained schedule on temporary file SQLite, rejects foreign Origin/Host and stale Revision, offline reopens exact snapshot and reverses, SSR reopens and repeats apply/reversal. Separate from build pass. Does not prove all commands or Windows/WSL parity.

## Decisions and outstanding

Exact-head restoration may recover the original infeasible plan; it is not an optimization or feasibility assertion. No later revision restoration. No virtualization yet: 500 rows without a dense dependency graph are not a representative upper bound. View-only collapse and panel width preserve schedule Revision. WBS activity independent order still requires design and implementation. Actual user hardware, 1,000+ rows with links and overlays, WBS scale, print and complete runtime command parity are NOT RUN.

## D13-CONTINUOUS

Inherit AGENTS, D01-D12, roadmap, frontend, schedule-engine, design-system and workspaces. Read the latest branch head and actual CI before coding; this document records the functional head before the documentation commit. Keep existing branch, Draft PR, no main merge, force push, deployment or DB reset.

1. P0: expand combined Statused CPM actual/retained logic, holidays and target extremes, validate all diagnostics, policy compatibility, and stable constrained placement. Preserve existing Forecast v1/v2 results.
2. P1: consume independent reversal history and validate frozen evidence; retain exact-head guards and immutable originals. No delayed reversal unless a distinct conflict policy is designed, verified and authorized. Verify old schema file migration, rollback and project isolation.
3. P2: master schedule compact left hierarchy, centered labels and resize hit areas, selected/critical/relationship and planned/baseline/actual/forecast layers, narrow/touch/print. Measure 1,000+ rows with realistic dependencies and overlays, vertical reorder edge scrolling, and WBS scale before selecting virtualization. Use shared row/date authority and React/SVG boundaries.
4. P3: separate WBS Activity ordering from discipline ordering, revision-checked parent/group moves, stable persistence, hierarchy protection, and cross-workspace browser witnesses. No duplicate data authorities.
5. P4: reuse Tailwind v4, React, Radix/shadcn-pattern, Lucide; implement missing Tooltip, DropdownMenu, Tabs, Popover and other components only with actual consumers; normalize CSS, input and state boundaries; keyboard, contrast and responsive tests.
6. P5: continue Library, discipline checklist, BoD, permitting procedures, deliverables, decisions/change management, Excel Bake, PDF/print, offline launch and backup/restore. Do not drop existing roadmap.
7. Implement before testing; execute native, transaction/reopen, TypeScript/Lint/Format, Playwright, production/offline build, actual runtime parity, security, performance and print tests. Use CI logs, not assumptions. Continue independent work during CI. Commit coherent increments and non-force push; do not wait for owner approval or require unnecessary local terminal actions. Before session limit, record exact remote and last functional HEAD, actual CI results, update docs and provide D14-CONTINUOUS with the full outstanding scope and continuation routine.

NOT GREEN.
