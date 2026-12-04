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

React Router Framework Mode, strict TypeScript, SQLite, Drizzle schema, Zod, SVG and Pointer Events. Excel/PDF bake is planned.

Standard library: library/standard/*.json. User knowledge and independent project instances reside in SQLite; see library/README.md. D01 baseline and owner-reported build succeeded; new library changes, browser E2E and dependency remediation require actual verification. NOT GREEN.

See AGENTS.md and docs/.
