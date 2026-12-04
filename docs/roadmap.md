# ORDO 개발 로드맵

기준 2026-12-04, 원격 cc69d21 (설계 착수 직전). 마지막 사용자 전체 실행 증거 c59395b: typecheck, native 6, Vitest 3, E2E 1, build 통과. 이후 ORM, CPM, theme 전체 통합 검증 미완료. NOT GREEN.

## D04-00 설계 및 정리 (이번 단계)

디자인 시스템, 작업공간 UX, 모듈 경계, conventional docs, EditorConfig, 안전한 theme 모듈 분리 및 설정 파일 정렬. Tailwind/shadcn 설계 선행, D04-01B에서 실제 패키지 및 adapted primitives 연결.

## D04-01 foundation

D04-01A compiled offline bridge and D04-02A React component shell are committed; local DNS unavailable, but actual npm-generated UI candidate resolved remotely and imported in D04-01B; fresh CI pending. See verification/D04-01A.md.
공식 호환성 확인, Tailwind v4 + Vite plugin, shadcn Radix registry / components.json (rsc false, tsx true, CSS vars true), semantic token mapping, cn, Lucide, formatter/lint. 실제 lockfile npm 생성, audit 및 build 검증. root theme SSR/CSR bridge; legacy styles isolate. 먼저 compiled offline entry 확인. Acceptance: system/light/dark, FOUC/hydration, same SQLite, offline no network, 기존 E2E.

## D04-02 shell

Initial AppShell, ProjectHeader/Picker, ThemeToggle, Sidebar and StatusBar implemented. Feature view controller is still imperative.
React AppShell, header/project picker/theme, navigation, toolbar/status, resizable panel. React owns one subtree; legacy schedule bridge preserves gestures. URL navigation/project ID, stale fetch protection.

## D04-03 simple views

Activities and CPM React views, common native primitives, toolbar/table/header, token extraction committed. Project overview/settings, BoD, decisions/history, deliverables and native dialogs also committed. Checklist, permit, Library and output now React-owned; all primary workspaces including schedule and initial project creation now React-owned. Gantt SVG remains isolated imperative adapter. Browser checks pending.
Overview/Settings, BoD/Decision/Deliverable forms, Library, Checklist/Activities. TanStack Table only where required; keep import/upgrade conflicts and revision safeguards. Feature-specific browser functional tests.

## D03-03+ / D04-04 schedule

Persistent WBS and activity code, calendar/holidays, working-day CPM and baseline/progress separately. Gantt row model, frozen tree/header, scroll sync, split detail, dependency lines, critical overlay. React schedule shell, component row model, isolated gesture adapter, optional dependency and critical overlays committed; fixed calendar header/left labels implemented as shared-layout SVG overlays; adjustable splitter and browser verification pending. Existing drag/undo/reopen require new execution evidence; no automatic dates until explicit preview/apply. Domain development may proceed independently without touching UI.

## D04-05 integration

Remove obsolete legacy views only after parity; consolidate production/offline runtime. Test local Windows, WSL, Chrome/Edge, light/dark, 1280+ and narrow overflow, contrast, keyboard, real file-backed DB restart, audit, build. No release claim until actual evidence.

## Later

D05 detailed discipline knowledge; D06 project controls and permits/deliverables; D07 Excel Bake/PDF; D08 distribution and recovery.

## Handoff

Each increment: actual HEAD, files, design decisions, verified tests, remaining blockers, next actionable instructions. Avoid repetitive tests and unnecessary owner terminal tasks; run bundled gates at meaningful milestones. No unrelated product/DB reset.
