# ORDO development contract

- Repository: hooooooooooooon/ordo (SHA-256). Keep ALPS separate.
- Product: architectural design PM and Primavera-style project controls.
- Local-first Windows/Node 24. React Router Framework Mode, strict TypeScript, SQLite (native node:sqlite) + Drizzle ORM, Zod, SVG/Pointer Events.
- Independent checklist, BoD, activity, WBS, dependency, decision and deliverable entities. Do not conflate checklist completion with activity completion.
- Develop WBS, FS/SS/FF/SF relationships, calendars, CPM, float, baseline, data date and progress as independent schedule engine capabilities. Distinguish proposed design from implemented features.
- Dates use actual Gregorian calendar; Excel 4-week grid is a separate output mapping.
- Drag preview is in-memory. Validate and persist once on commit; rollback on failure.
- No real project data, credentials or local SQLite files in the public repository. No deployment.
- D01 validation evidence and D02 instructions: docs/. Historical note in D02 about remote not existing is superseded by this repository.
- Complete source import before claiming buildable. Prioritize actual implementation, then functional tests; avoid redundant wording tests.
- At session handoff record verified remote HEAD, actual changes, tests and pending items, and detailed next instructions. Never mark GREEN without evidence.

- Library contract: permanent standard IDs and immutable versions under library/standard; SQLite user definitions and project instances. Never auto-overwrite existing project values or links. Explicit version import/upgrade only; definition conflicts must be visible. No confidential items in public Git.

- Database authority: immutable ordered SQL migrations are applied schema authority; Drizzle schema and typed repository mirror them. Use one DatabaseSync connection and transaction; no ORM schema push. Drizzle Kit deferred. Use node:test/node:assert for functional unit and integration tests, Playwright for browser workflows. Keep existing test coverage and migrate data without destructive resets.
