# ORDO development contract

- Repository: hooooooooooooon/ordo (SHA-256). Keep ALPS separate.
- Product: architectural design PM and Primavera-style project controls.
- Local-first Windows/Node 24. React Router Framework Mode, strict TypeScript, SQLite (native node:sqlite) + Drizzle ORM, Zod, SVG/Pointer Events.
- Independent checklist, BoD, activity, WBS, dependency, decision and deliverable entities. Do not conflate checklist completion with activity completion.
- Develop WBS, FS/SS/FF/SF relationships, calendars, CPM, float, baseline, data date and progress as independent schedule engine capabilities. Distinguish proposed design from implemented features.
- Dates use actual Gregorian calendar; Excel 4-week grid is a separate output mapping.
- Drag preview is in-memory. Validate and persist once on commit; rollback on failure.
- No real project data, credentials or local SQLite files in the public repository. No deployment.
- Historical records are in docs/archive/. Current architecture, design and roadmap are indexed by docs/README.md.
- Complete source import before claiming buildable. Prioritize actual implementation, then functional tests; avoid redundant wording tests.
- At session handoff record verified remote HEAD, actual changes, tests and pending items, and detailed next instructions. Never mark GREEN without evidence.

- Library contract: permanent standard IDs and immutable versions under library/standard; SQLite user definitions and project instances. Never auto-overwrite existing project values or links. Explicit version import/upgrade only; definition conflicts must be visible. No confidential items in public Git.

- Database authority: immutable ordered SQL migrations are applied schema authority; Drizzle schema and typed repository mirror them. Use one DatabaseSync connection and transaction; no ORM schema push. Drizzle Kit deferred. Use node:test/node:assert for functional unit and integration tests, Playwright for browser workflows. Keep existing test coverage and migrate data without destructive resets.

- UI contract: docs/design/design-system.md and docs/design/workspaces.md; use compact, flat, theme-aware components. Target Tailwind v4 + shadcn/ui (Radix) + React; migrate incrementally. No new monolithic imperative views. Preserve SVG gestures and offline parity. No dependency installed merely to declare a target stack.
- Code/document conventions: docs/architecture/frontend.md; conventional commits for new work, preserve history. Do not combine large mechanical formatting with functional changes.

- Component increments: develop reusable primitives and compositional feature views with typed props; keep a single snapshot/command authority and verify actual functional integration. Never claim a hand-written transitional control is shadcn-generated.

## Continuous execution and session handoff

- Owner instruction: authorization is continuous. Proceed with all independently executable implementation, refactoring, verification, commits and follow-ups until approaching the active session limit; do not stop after a single increment, a CI run, a routine dependency/runtime blocker, or merely issuing a progress report. No repeated kickoff approval is required.
- Preserve existing safety, DB migration, source and verification contracts. No main force push, fabricated execution evidence, or destructive data reset. Distinguish blocked work from independently executable work.
- Reserve enough context/output budget before the session limit to commit completed changes, verify actual remote branch HEAD, update docs/roadmap.md and provide the next detailed kickoff instruction in the final response. Include exact repository/branch/HEAD, inherited contracts, actual results, pending work, blockers, implementation sequence, verification and acceptance criteria, and repeat this continuous execution/handoff requirement in each new instruction. A session ending does not mean the product is complete. Do not promise background work.
