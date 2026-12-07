# ORDO 프런트엔드 및 코드 아키텍처

상태: D05 기준 주요 workspace는 React 소유이며 SVG 간트는 별도 imperative adapter로 유지한다. 아래 구조에는 이후 구현할 목표도 포함된다.

## 1. 기술 결정

- React Router Framework Mode와 React 19, TypeScript strict 유지. 기존 ORM/SQLite/CPM 계약 유지.
- Tailwind CSS v4 + @tailwindcss/vite: CSS-first, Vite 통합. shadcn/ui 공식 registry에서 필요한 소스를 선택 도입. Radix 계열 일관 선택, Lucide React. registry 생성물은 repo 소유, upstream 변경 검토 후 반영.
- cn(clsx + tailwind-merge), class-variance-authority 등은 실제 컴포넌트에 필요할 때 설치. TanStack Table은 Checklist/Activities 전환 시 안정 호환 major 검증 후 도입; Virtual은 측정 후. RHF는 복잡한 폼에서만, Zod 공유. Zustand/dnd-kit은 상태/drag 필요 확인 후 도입. 모든 패키지를 선설치하지 않는다.
- Vitest 제거 유지, Node test와 Playwright. Prettier, ESLint flat config는 dev only, 버전/lock/audit 검증 후 별도 커밋. 무관한 major upgrade, audit fix --force 금지.

## 2. 목표 구조

```
app/
  root.tsx, routes.ts
  routes/                   # framework route modules, loader/action, thin UI
  components/
    ui/                     # shadcn primitives; no domain
    layout/                 # AppShell, ProjectHeader, Sidebar, Toolbar, StatusBar
    shared/                 # DataTable, EmptyState, ConfirmDialog
  features/
    projects/
    knowledge-library/
    design-management/
    activities/
    wbs/
    schedule/               # Gantt workspace, chart/gesture adapters
    cpm/
    calendars/
    controls/
    permitting/
    deliverables/
    reports/
  core/                     # pure TS domain types, date, CPM, schedule rules
  server/                   # store, schema, repository, services, validators
  lib/                      # cn, http, theme (generic only)
  styles/                   # app.css, tokens.css, print.css
  client/                   # workspace controller, API client, shared theme
library/standard/           # versioned knowledge definitions
migrations/                 # immutable SQL
public/                     # local assets
scripts/                    # backup, migrate, offline/start
tests/                      # native and browser tests; organize by feature as grows
docs/                       # architecture/design/ADR/verification
```

Do not create empty folders as implementation evidence. Feature internals: components/, hooks/, model.ts, api.ts as necessary. No barrel exports by default; explicit import paths. Core cannot import browser/React/DB. UI never imports server; routes bridge request to server, only serialize domain DTO. No import of feature internals across feature boundaries; shared components do not know projects.

## 3. Route/state boundary

Existing /api operation contract remains during migration. Root layout owns resolved theme; project routes own active ID and request/revalidation. Target nested project routes with stable URL and back/forward, no duplicate authority in localStorage (last project preference only). Start with React workspace shell bridging legacy panel; don't mount React and imperative DOM into same subtree. Each feature migration must preserve selection, keyboard, accessibility, errors, data revision, undo/redo. Gantt pointer gesture stays isolated from React rendering; use explicit refs and cleanup, render chart through one adapter; React owns toolbar/row model, no parallel calculations. Domain calculation unchanged.

## 4. Offline compatibility

The standalone Vite entry compiles React TSX and Tailwind CSS into build/offline; scripts/offline.ts serves the built assets and local API. The shared theme bootstrap is injected into the offline HTML. Prefer normal production build/start as canonical offline path after parity. Retain START-OFFLINE.cmd behavior or document migration with equivalent local launcher; no CDN/external assets or network at runtime. Verify React Router production route + standalone/offline behavior against same DB file, Host/Origin safeguards, revisions. Do not remove legacy until both supported paths have parity.

## 5. Coding conventions

2-space indent, single quotes TS/JS, trailing commas where valid, semicolons, UTF-8 LF (Windows cmd CRLF acceptable). Prettier canonical formatting, ESLint recommended TS/React Hooks rules; no indiscriminate formatter on legacy files in behavior changes. PascalCase components/types; camelCase functions/variables; kebab-case filenames for non-route modules; DB snake_case stays. React Router framework names root/routes as specified. Explicit public types at boundaries, infer local types, no any or assertion to hide validation. Validate external payload at boundary. Named exports preferred except framework defaults. Imports order: external, app, relative; type-only import. Prefer standard ~/ alias for React/Vite compiled graph after configuring TS+Vite; pure Node scripts/core keep relative .ts imports to preserve native runtime. No alias unresolved by native loader. SQL migrations append only, ORM mirror tested. No generated artifacts or real DB in git.

## 6. Docs/changes

README = run/overview; AGENTS = mandatory short contracts; docs/architecture and docs/design = current normative references; docs/adr = numbered durable decisions, superseded link; docs/archive = immutable historical records; docs/verification = dated evidence with commit SHA and PASS/FAIL/NOT RUN; docs/roadmap.md = outstanding scope, not duplicate status files. Move existing historical files once, preserve exact content; new docs in appropriate path. Commit conventional prefixes feat/fix/refactor/docs/chore/test with cohesive scope; do not rewrite prior history. No main force push. Separate mechanical refactor and behavior change.

## 7. References

- https://tailwindcss.com/docs/installation/using-vite
- https://ui.shadcn.com/docs/installation/manual
- https://ui.shadcn.com/docs/components-json
- https://ui.shadcn.com/docs/theming
- https://tanstack.com/table/latest/docs/framework/react/guide/virtualization

## D11 increment

Project Controls adds target-finish editing; CPM and Statused CPM display separate natural and target Float and detailed boundary witnesses. Frozen-calendar comparison logic lives in pure core, not in the table. Constrained Planned Apply sends only the explicit operation/confirmation and project Revision, while the server recalculates placement and records an immutable audit. WBS sibling move uses a distinct mutation; UI derives eligible parents and sibling buttons from the current snapshot. Preserve the existing React/Radix/Tailwind ownership and avoid introducing an independent client schedule authority.

## D12 increment

React retains the selected Activity and unsaved detail draft while the detail panel is collapsed. On narrow viewports the detail panel overlays the timeline rather than consuming its width. SVG gesture ownership remains with the existing adapter: a single captured pointer uses requestAnimationFrame edge scrolling, current scroll offsets and frozen layer synchronization. Escape, pointer cancellation and disposal release capture and stop scrolling. WBS collapse is local view state; reparenting selects the end of the new sibling list. No schedule mutation follows from view changes.

The CPM workspace consumes frozen Planned Application evidence through the core reader, and a separate explicit reversal operation is revision-checked by the server. The compiled SSR API now accepts planned_reverse and checks local Host; compiled SSR and standalone offline execute the same Planned commands against a temporary file-backed SQLite database. CI runs a separate post-build runtime witness. A build alone does not establish runtime parity. The initial 500-Activity Chromium measurement does not justify virtualization without further representative workloads.

## D13–D14 implementation boundary

- D13 restores keyboard focus after SVG replacement only when the previous focused Activity still owns focus. Activity Code and separate compact move/start/end hit regions are rendered by the SVG adapter.
- D14 adds a target Activity to the WBS-specific reorder command. The React workspace owns selection and command state; the SVG adapter owns pointer capture, preview and drop. A single request and revision-checked SQLite transaction changes the WBS rank only. The existing discipline command and Activity sort_order remain independent.
- Historical Forecast application and reversal readers consume frozen evidence. Their tables do not derive dates or names from the current plan.
- The Output workspace receives the saved Snapshot and projects it to ScheduleReport. A report-specific A3 print page and read-only register exclude editor chrome; no database writes occur. Browser printing is not the future native PDF or Excel Bake engine.
- Large-row comparison remains fully rendered. D14 adds two SVG elements per WBS Activity for the reorder handle and glyph. Repeat measurements and investigate render cost before introducing virtualization.

## D15 increment

- WBS direct reorder resolves the destination by uniform layout row index, checks the usable pane bounds including the frozen header, and reuses the preview for the same target. Existing pointer capture, cancellation, independent rank and single-revision mutation are retained. The timeline exposes aria-busy for pending saves; a subsequent keyboard gesture must follow completion of the previous save.
- Forecast application and reversal history consume application-time names from immutable application evidence when available. Legacy evidence identifies its name source as the frozen Forecast, not the current plan.
- Output workspace builds a deterministic native OOXML workbook in memory from ScheduleReport. Pure report timeline and workbook builders are shared independently of React and the editable SVG. The client downloads a Blob without writing project data. ZIP storage, CRC, package parts, merged cells and exact dates have native witnesses; Chromium tests actual download. No application dependency was added. Dedicated graphical PDF, desktop Excel rendering and additional report selections remain outstanding.

## D16 increment

- The editable SVG adapter filters lost pointer capture by the active pointer identity; the React-owned selection and save guard remain unchanged. Real Chromium capture release and touch cancellation witnesses cover cleanup without introducing a second mutation authority.
- Pure `schedule-graphic-report.ts` creates clipped period/row pages from ReportTimeline fractional day positions. `schedule-graphic-comparison.ts` reads selected saved Baseline/Forecast and explicit Actual evidence, validates project/revision identity, and never calculates a new forecast. The report timeline expands to comparison intervals without replacing planned rows.
- `graphic-schedule.tsx` renders independent A3 report SVGs; Output workspace owns only presentation selection and hides controls during print. The default is six months and 24 rows per page. Comparison source legends distinguish saved revisions and dates. Report generation and browser printing are read-only. Existing workbook and register remain independent. A dedicated PDF renderer, embedded Korean typography, complete long-name handling and actual desktop print verification are not yet implemented.

## D17 implementation boundary

- Shared server `api-contract.ts` validates the command envelope and media type in SSR and Offline. Enforce a 2,000,000-byte UTF-8 limit and drain oversized requests without retaining excess bytes before 413. Stream time/rate protection and full command parity remain open.
- The schedule adapter reuses a preview while snapped dates do not change, excludes it from focus and accessibility, and uses exact SVG hit regions for touch. Resize handles expose names without adding tab stops; existing center keyboard modifiers remain. Tests retain actual CDP touch and cross-group/outside drop behavior.
- Graphic report page settings and comparison source metadata are presentation state only. Page model carries actual period/row settings and Data Date. Report SVG is not the editor adapter. See D17 verification for exact CI status.

## D18 — standard project setup and shared profile rules

The core schedule-template module owns pure task selection, preview, checklist keys and CPM; UI must not independently derive links or dates. Store revalidates inputs and current Revision, recomputes and atomically applies with audit history. Shared command envelope and compiled SSR/offline runtime serve the same operations. Schedule creation and additive profile application remain separate actions. The shared ChecklistProfileDialog is available from Library and discipline Checklist; initial project identity/Revision is captured and stale apply is blocked. Library filtered selection is explicit, current-filter scoped, and additive; selected exact versions are persisted. Master Schedule entry and WBS entry reuse schedule generation dialog, and first template receipt enables WBS grouping, dependency lines and CPM critical display. The controller remains the only UI mutation owner. No new dependencies/migrations in D18.

## D20 implementation boundary

BoD definition preview and application share the core definition policy and the server's exact project/revision/selection receipt. The controller owns mutations; UI consumes snapshots and explicit preview results. Bound value edits are server validated. Definition scope and version, project values, and link identity are independent. Local organization scope is not an authorization boundary.

The WBS reference comparison reuses the existing schedule-template task selection and working-day CPM. It derives a read-only structural comparison by exact codes and existing relationship identities; the normal creation command and server guard are unchanged. It does not generate a merged candidate network or calculate actual/forecast changes. Do not add an alternate calculation authority in UI.
