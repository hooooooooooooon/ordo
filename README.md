# ORDO

Architectural Design & Project Controls

Primavera 지향 건축설계 PM 및 프로젝트 공정관리 소프트웨어. ALPS와 독립적으로 개발한다.

## Local development

Node.js 24 LTS. Run from repository root:
```sh
npm ci
npm run db:migrate
npm run dev
```
Open http://127.0.0.1:5173. SQLite defaults to data/design-pm.sqlite; back up before migrations. Never commit project data.

## Architecture

React Router Framework Mode, strict TypeScript, native SQLite, Drizzle ORM, ordered SQL migrations, Zod, SVG and Pointer Events. Excel/PDF bake is planned.

Standard library: library/standard/*.json. User knowledge and independent project instances reside in SQLite; see library/README.md. Owner-reported c59395b passed strict typecheck, unit/SQLite/library tests, browser E2E and both production builds. Dependency cleanup and subsequent changes require fresh verification. NOT GREEN.

See [AGENTS.md](AGENTS.md) and [documentation index](docs/README.md). UI architecture targets Tailwind CSS v4 and shadcn/ui; React shell is shared by framework and offline clients; feature views remain legacy until staged migration. See [design system](docs/design/design-system.md) and [workspace design](docs/design/workspaces.md).

## Knowledge library
Use Library to search standard or local user items, import a chosen version, create a new user definition or revise an existing user definition. Project checklist rows can be edited, added, removed or copied to the user library; their execution fields never enter the standard library. Metadata editing of existing project definitions and profile automation are not yet provided.

Offline server: npm run offline (Node 24, npm dependencies installed once; no network at runtime). It builds the shared React client with local Vite dependencies before serving compiled assets from build/offline/. No source modules are served to the browser.

## Verification
`npm test` runs native functional tests (including SQLite and library tests). `npm run test:offline` is a compatibility alias; do not run both redundantly. `npm run test:e2e` runs browser workflows. SQL migrations in `migrations/` are the sole database schema authority; add new numbered migrations without rewriting applied files. Drizzle schema mirrors SQL migrations; Drizzle Kit is not required. The typed repository compiles ORM queries onto the same synchronous SQLite connection.
