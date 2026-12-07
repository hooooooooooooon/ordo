# ORDO — D20 verification / D21-CONTINUOUS handoff

2026-12-07 KST. Product NOT GREEN. Repository hooooooooooooon/ordo; only development write target work/d01-import. Main remains `63006b98ffc29b09d8d2cc88023317563f5e3aadf1c650cdead781f6cfc2c0b4`. PR #1 remains open/draft. No main merge, force push, deployment, user database reset or private source publication.

## A. Evidence and decisions

- Intake D19 `a42abb32eabce3ea4af557d658683064ab4329370177dc95e068944eeef4d9fa`. Functional CI 47739835074 and documentation CI 47740306906 passed.
- Final functional SHA `2f974fe7f49ad474461ad7e543bb1a5ce78d59478b70e856a86079259c72c978`. [CI 47744108431](https://github.com/hooooooooooooon/ordo/actions/runs/47744108431): core 84/84, Chromium 38/38, compiled SSR/Offline 1/1; format, lint, strict TS, builds and security PASS. Core job 146381932037, browser 146381931994, security 146381931655.
- Earlier full PASS: `d3c229437531169d7188f7657825c66c9d41669cab90920cf2bc2654b2d0de08`, CI 47742046428 (80 native, 35 browser, parity 1); `efe07443ab30a5b23a8e76faafdd64d28892a3cc491278d3e4a6af6ef9050314`, CI 47743046428 (82 native, 37 browser, parity 1); `bdf0f1c64875814f4f196463a09caad5f98b04d0700bbcfe3fcbaafb969721fe`, CI 47743800729 (83 native, 38 browser, parity 1).
- Intermediate formatter failures were corrected from exact CI diffs: 47741601751, 47741868788, 47742487037, 47742673222, 47742880868, 47743502051, 47743998978. The 47742487037 browser failure was an ambiguous locator after adding a new preview label; scope was narrowed to the actual preview rather than removing the assertion. Runs 47742600884 and 47742880868 had cancellations. No failed/cancelled run is classified as PASS. Latest functional CI is independent of this document's future exact HEAD CI.
- Execution used authenticated remote Git objects, non-force branch CAS and actual GitHub Node 24 CI. Local clone DNS failed and local Node was 22.16; no local Windows/desktop acceptance. No private original or D19 local package attached. D19 source denominator 124 and 103 distinct candidate definitions are inherited evidence, not newly validated. No original values, source IDs or paths were published.

## B. Implemented scope

1. Independent generic BoD Definition v1 catalog: BOD-DC-001 through 011, 11 definitions separate from the 356 checklist definitions. 0013 defines immutable versions and project instance bindings. Actual project BoD values, IDs and execution fields remain in existing records. Exact selection/version/project/revision preview token and explicit application prevent stale, duplicate or cross-project changes. Legacy binding is explicit and preserves values. Numeric finite/unit and choice-type validation apply to bound edits. Redundancy and cooling standard v1 are text; cooling alternatives are advisory, not a required enumeration. No invented engineering defaults.
2. 0014 and local definition creation/version UI: user and organization classifications, expected version checks and frozen historical definitions. Organization scope is local metadata, not identity-based tenancy or access control. No automatic bound-instance upgrade.
3. 0015 and BoD relation UI: actual same-project Checklist, Activity, Decision, Deliverable IDs, exact definition version witnesses when bound, explicit link/unlink, duplicate protection, deletion guard, duplicate-project ID remapping, transaction and history. Link creation does not change plan, Actual, checklist completion or approval. Independent Permit and full impact workflow remain incomplete.
4. Existing WBS reference comparison uses exact codes and existing relation IDs, structure and relation kind/Lag. Shows independent reference CPM, matched/missing/review and extra WBS/Activity counts. Creation remains blocked and review mode cannot apply. No merge candidate, extra-relation inventory, complete checklist/version mapping, dates/duration reconciliation or merge mutation implemented.
5. Tests cover fresh/legacy bind, wrong project, stale preview, duplicate and conflict, injected SQLite rollback, immutable local versions, reopen, actual browser selection and linking, existing-schedule read-only comparison and retained original creation protection. Compiled runtime witness includes core BoD preview/apply/reopen; full new command-by-command parity remains pending.

## C. D21-CONTINUOUS — owner contract

Inherit AGENTS.md, D01–D20, every existing valid contract and all outstanding requirements, especially the complete D19/D20 handoff, D17/D18 scope, roadmap, knowledge, Library, engine and UX documents. This document supplements and does not narrow them. Continue actual serial design, implementation, tests, Commit, non-force Push, CI and code-aligned documentation without additional approval. Do not end development after a single increment or report. Resolve ordinary technical problems independently; record owner decisions and continue unrelated work. No main merge, force push, deployment, database reset, private source publication or invented evidence.

Re-read current remote branch/main/PR and actual CI, identify last full functional PASS and separately verify documentation HEAD. Read implementation before changing it. If an original source package is present, follow D19 preflight, SHA-256, coverage and local-only trace contracts. No package does not block generic work.

## D. P0 — BoD source, definition and instance lifecycle

- Complete local source package preflight-to-preview-to-explicit confirmed apply; compare actual original hash, preserve 124 source rows and atomic parent trace, check all 103 candidate IDs/versions and independently judge semantic equivalence/partial/duplicate/gap. Keep local source values, IDs and paths out of Git and CI. Do not infer verified mappings from generic subject titles.
- Separate EXTRACTED, DOCUMENTED, MODELED, IMPLEMENTED, VERIFIED, LOCAL_ONLY, EXCLUDED, PENDING, BLOCKED. Additions must have exact subject, scope, discipline, stage, typed fields, unit, applicability, alternatives, required inputs/evidence and approval policy. Expand generic catalog meaningfully toward earlier review targets, not arbitrary count filling.
- Design exact-version upgrade preview, explicit override handling, source provenance, applicability and approval evidence/decision history; preserve legacy and existing project values. No automatic upgrades, technical approvals or overwrite. Add user/organization local scope UX and define whether access isolation is needed before claiming ACL.
- Verify all paths with revision, project isolation, preview receipts, missing/duplicate mappings, invalid type/unit/version, no implicit imports, injected rollback, populated file-backed migration/reopen and compiled SSR/Offline/browser. Ensure new migration paths 0013–0015 preserve legacy audit and unrelated objects.

## E. P1 — integrated design management and profile knowledge

- Add backlinks and version-change impact preview from BoD, Checklist, Activity, Decision and Deliverable, with independent Permit/approval/authority identity and evidence. Display stale version/reference and responsible role. Explicitly select any change; links and approval never automatically alter schedule or actual progress.
- Expand atomic discipline-specific review, deliverables, BoD, work packages and permit conditions, including civil, landscape, telecom, sustainability, certification, consultants, BIM, coordination, procurement and commissioning where relevant. Compare existing D01/DCN1/DCN2/DCB1/BoD keys first; preserve immutable IDs/versions. Maintain source/inferred/PM-confirmed distinction.
- D19 targets remain planning review targets: 800–1500 checks, 200–400 BoD, 80–150 WBS, 200–400 Activities, 400–800 relationships, 150–300 deliverables, 50–100 permit/coordination definitions. Coverage, utility, correctness and evidence matter more than counts.

## F. P2 — WBS, Activity Network and automatic CPM

- Continue versioned DC-NEW profiles without changing v1/v2. Define new-build, expansion, conversion, remodeling, permit changes, phased delivery and system/module variants with WBS L1–L4 as appropriate, independent discipline, input/output, deliverables, owner and review gates. Explicit PM-approved durations, system scope and source assumptions. Do not treat the D19 BoD workbook as an actual schedule source.
- Preserve existing working-day CPM. Validate FS/SS/FF/SF as appropriate, signed Lag, optional module pruning, graph cycles/orphans/duplicates, milestone and calendar boundary, multi-CP, negative/total/free float and target finish, CP switch after duration or scope changes. Keep Baseline, Actual, Forecast separate.
- Advance D20 reference review into exact versioned mapping/merge preview including extra/changed edges, IDs, actual/progress/history/links, calendars, constraints, duration/date differences, potential cycles and conflicts. No fuzzy-title authoritative mapping. Build explicit reviewed selection, revision-bound plan and atomic additive apply only after safety design, actual rollback/reopen and no overwrite protections. Existing schedule generation guard must remain until the separate merge operation has proof.
- Native and actual browser witnesses for automatic initial plan, safe comparison, change impact, rollback, persistence and existing protections. Do not introduce a second CPM authority.

## G. P3 — all prior unfinished work

Preserve every D17–D19 planned/forecast apply/reverse, frozen audit/policy kernel, exact-head/cross-command conflict, populated legacy audit migration, runtime parity and input resource limit. Continue dense Gantt touch/drag/resize/Undo/Redo, WBS and discipline ordering, actual target PC measurements and narrow/keyboard/light/dark UI, DS and component cleanup with actual consumers. Dedicated PDF renderer with licensed embedded Korean font, DrawingML Excel using actual date coordinates, independent artifact decoding and desktop Excel/print, actual Windows installation/offline/backup/restore are outstanding. Browser printing is not a dedicated PDF engine. No weakening old tests, no unapproved architecture or database changes.

## H. Gates and next handoff

For each increment run actual Native/SQLite, Browser, strict TS/lint/format, production/offline build, runtime parity, security gates on exact SHAs as relevant. Record failures and cancellations separately. Verify final functional and documentation CI independently; do not claim overall product GREEN from CI alone. Update docs/roadmap, knowledge, Library, workspaces, architecture, verification/gap/decision register and PR metadata, remove temporary files, preserve user DB and sources. Continue serial implementation until actual session boundary, then record exact remote HEAD and full functional PASS/CI, document SHA/CI, main/PR, open scope and blockers and write detailed D22-CONTINUOUS. No promises of future background work.

Product NOT GREEN.
