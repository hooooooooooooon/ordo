# D09 continuous verification — 2026-12-04

Status: NOT GREEN. No main merge, force push or deployment.

## Authority and implementation

- Repository: hooooooooooooon/ordo, SHA-256; branch work/d01-import; PR #1 draft.
- Inherited main: `63006b98ffc29b09d8d2cc88023317563f5e3aadf1c650cdead781f6cfc2c0b4`.
- D09 entry: `100962e939c7c232a708edb994d8f24245b162197dbd8daca489984c898b8cce`.
- Constraint Activity accessibility fix: `823642e43e7445b012d9527f9327a926611a0aba1c9b428b8b8424d5cc44a06a`. SSR gateway also lacked constraints_save; registered in `999ed07e45ff99146170af7d921093a3168ac5e2834f9de04f4db9d80c0cb045`.
- Forecast domain: `b4e0647df682a5595632f3b4549906c1d7e058d42d2b5f19faa3ce6021f2cefd`. Migration 0006, typed repository, snapshot, server save, controller and frozen reopen follow.
- Forecast apply domain: `7c0b9ba682a5d7d67a6434b5eaeab84091dc2b0eecfebcf2e6ce35a5b2b85a6c`. Migration 0007, separate immutable audit, transaction and confirmation UI follow. Only unstarted work can change plan endpoints; actuals, completed and in-progress plan intervals, Baselines and saved Forecast remain unchanged.
- Transaction rollback and isolation tests, explicit confirmation/cancel browser test, and simultaneous mandatory start/finish witness added. No existing tests removed.
- Earlier functional/type fix head at initial document drafting: `888ba8c76a8be1da42b3cc98b3de4af7d282bfd7a83e4b653bee56a63ae63894`. Subsequent documentation commits are not an independent pass.

## Observed CI

| Run | Actual evidence |
| --- | --- |
| [47292869314](https://github.com/hooooooooooooon/ordo/actions/runs/47292869314) | D08 entry Core and Security pass; Browser 11 pass, 1 timeout on exact Activity label. |
| [47294355972](https://github.com/hooooooooooooon/ordo/actions/runs/47294355972) | D09 format failure, Security pass, Browser cancelled. Exact formatter diff applied. |
| [47294539814](https://github.com/hooooooooooooon/ordo/actions/runs/47294539814) | Browser 13/13 pass (Constraint and Forecast save/reopen); Security pass. Format pass, Lint fails on two unsafe optional-chain assertions in forecast store test; fixed in `10dbb1654a24dddc7d9bc607c36bb2ad78b71922448052ff677a6e6220c5e66b`. |
| [47295117225](https://github.com/hooooooooooooon/ordo/actions/runs/47295117225) | Browser/Security pass; Core format failure. |
| [47295241201](https://github.com/hooooooooooooon/ordo/actions/runs/47295241201) | Browser 14/14 pass including Apply confirmation/cancel, change and stale refusal; Security pass. Core format failure, exact diffs subsequently applied. |
| [47295432510](https://github.com/hooooooooooooon/ordo/actions/runs/47295432510) | Format and Lint pass, Typecheck fails TS7022 for inferred expected in forecast apply test. Explicit annotation committed at functional/type fix head. Browser and Security pass. Core tests/build skipped. |
| [47295550594](https://github.com/hooooooooooooon/ordo/actions/runs/47295550594) | Format/Lint/Security pass; Typecheck fails TS2502 (recursive typeof annotation). Browser cancelled by subsequent commit. Direct structural type fix committed at `3fa3641c311ddaeaf1762a4ebce8b7fe338a1da9d1d41d8fcf89def600d3cdf5`; rerun required. |

## Remaining acceptance

- Exact latest-head Core/Browser/Security pass; verify strict typecheck, actual SQLite file reopen and transactional rollback tests, production and offline build. No local runtime claims; remote CI used.
- Constraint broader calendar/lag/mandatory/boundary/large network tests, excluded constraint reporting, concrete relationship diagnostics and independent project deadline authority; constrained Planned Apply remains disabled.
- Forecast history comparison in Master Schedule, audited reversal, historical policy decoding and result validation, actual/forecast baseline variance, SSR request parity, large snapshot/render performance. Preserve current apply exclusions unless a new verified contract is implemented.
- Complete original D01–D09 Master Schedule, WBS, UI foundation, project controls, print, offline and design management roadmap. No arbitrary reduction.
- Next session must continue actual implementation without further kickoff approval; record exact HEAD and actual evidence and provide the next detailed handoff before session limit.
