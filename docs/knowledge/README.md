# ORDO source-driven design knowledge

## Authority and source boundary

Public Git contains generic, versioned design-review definitions only. The source workbook, source identities and exact locations, original technical values, selected project decisions, rationale, and organization-specific criteria belong to the local source package or project instance. The package is not a database and has not been imported. Preserve the source separately outside this repository. Do not print local source contents in CI logs or use them in public fixtures.

The execution authority for generic checklist definitions is `library/standard`. D01 and DC-NEW v1/v2 are immutable at their existing versions. DC-BOD v1 is the additional opt-in collection in `library/standard/dc-bod-review-v1.json`: 37 review definitions, each with a permanent DCB1 identifier, version 1, discipline, section, title, and review guidance. They are not approved technical defaults, legal determinations, or independent BoD records. Use the existing exact-version Library batch apply. Do not implicitly seed them in new projects or add them to the DC-NEW schedule network.

## Taxonomy and interface guidance

The checklist definition is a review question and supporting evidence requirement. A BoD definition must separately describe design subject, alternatives, units, applicability, input data, technical basis, and approval requirements. Project BoD instances hold the actual selection, evidence, owner, review status and change history. Activity, deliverable, decision, permit, WBS and interface definitions must have their own identities. Checklist completion does not imply Activity progress or technical approval.

- Architecture: program, site and height constraints, technical floor arrangement, raised floor, containment, waterproofing, support rooms, operating and tenant boundaries, logistics and equipment replacement. Coordinate structural loads, MEP spaces, safety and operator needs. Review plans, sections, room data and equipment movement evidence.
- Structure: loads, seismic/isolation alternatives, interfaces to equipment, pipe and cable displacement; require specialist review and approved calculations.
- Electrical: utility and load assumptions, voltage/transformation and distribution alternatives, UPS and energy storage, backup duration, generator capacity/voltage/fuel/exhaust and emergency sequence. Coordinate architecture, mechanical and fire; record calculations, manufacturer data and selection rationale.
- Telecom: carrier entry, MMR and redundant routes, monitoring, energy and facility data, physical and vehicle security, alarm interfaces. Separate ownership, operation and evidence.
- Mechanical: environmental design conditions, equipment environment, cooling/airflow/containment, supply/return, emergency cooling, storage/pump and leak controls, real operating points. Coordinate electrical and fire; retain equipment performance curves and system design evidence.
- Fire: space-specific hazard, extinguishing and detection alternatives, interlocks and protection from water damage. Actual applicability, system selection and approval require independent professional and regulatory verification.
- Permitting and certification: separately confirm actual legal/contractual applicability, relevant authorities, current rules, approval conditions and evidence. Do not encode a source project's determination as a universal rule.
- Civil, landscape, sustainability, BIM, project management, cost/procurement, deliverables, commissioning and operations remain part of the product scope. The current source type cannot establish their complete activity, duration or deliverable requirements.

## Source coverage and gap register

D19 received one BoD workbook with three discipline-combined sheets. A row-based extraction denominator was fixed at 124 records (123 BoD rows and one note). All 124 were extracted and documented in a local-only package, with candidate mapping to 103 distinct exact-version Library definitions. 74 source rows have at least one candidate among the new 37 definitions. Candidate mapping does not prove semantic equivalence, implementation or engineering correctness. Composite rows may require further atomic decomposition. The original cells, merged anchors, selected values and rationale remain local; no confidential source mapping is committed here.

The local package contains source-register.json, bod-source-items.json, candidate-mapping.md, knowledge.md, decision-register.md, verification.md and style evidence. The source ID binds to a recorded SHA-256 digest; source-specific trace IDs and actual values stay outside Git.

Read-only local preflight, from an installed Node 24 checkout:

```sh
node --experimental-strip-types scripts/validate-bod-source.ts "/path/to/ordo-d19-local"
```

The validator checks local schema, expected row coverage, source identity, duplicate rows/cells, merged anchors, normalized review fields and candidate ID/version existence. It returns summary counts only; it writes no database record and does not authenticate the original workbook binary. Independently compare the original digest when that file is available. The public test uses synthetic data. The actual private package was independently cross-checked at extraction time; application-level execution of that private package is pending.

## Decisions and next implementation

1. Do not copy final values or rationale into public defaults. Define explicit scope and version policy for local user/organization knowledge and private project instances.
2. Keep DCB1 review definitions independent of the actual BoD record authority. Design the BoD definition/version and instance provenance contract before implementing preview/apply; do not create a second calculation or persistence authority.
3. Exact candidate IDs are not approved mappings. Keep local source-to-implementation status PENDING until semantic mapping, actual implementation and verification are distinct and evidenced.
4. The received source does not contain a complete WBS, schedule or explicit dependency network. Do not assign source provenance to inferred durations or FS/SS/FF/SF relationships. Proposed rules must carry assumption provenance and require PM review.
5. Maintain the existing DC-NEW v1/v2 schedule and CPM engine. Preserve current schedule merge guard; develop explicit conflict preview and versioned stable ID mapping before permitting additive schedule application.
6. Complete integrated BoD/Checklist/Activity/Deliverable/Decision/Permit workflows with revision protection, transaction, rollback, reopen, actual browser and runtime parity. Verify each independent increment; maintain the full prior product roadmap.

## D20 execution boundary

The independent BoD definition authority is implemented in `app/core/bod-definitions.ts` and the SQLite `bod_definition_versions` / `bod_bindings` ledgers (0013/0014). Eleven generic standard definitions are available at v1; they do not replace or add to the 356 checklist definitions. Standard definitions are immutable. Local user and organization definitions have explicit scope and new-version creation; organization is a local classification, not multi-user ACL enforcement.

Project BoD records retain their actual values and IDs. Exact-version selections can explicitly create new instances or bind selected legacy records after a project/revision/selection-bound preview. Type and unit checks protect bound edits. Text alternatives are guidance; only the choice input type enforces an enumerated alternative. The schema does not establish engineering correctness or legal approval. No automatic instance upgrade or source-value import exists.

0015 adds independent BoD links to Checklist, Activity, Decision and Deliverable records. Same-project identity, exact version witnesses, explicit relation removal, transaction and audit are required. Reference version changes can be identified for review. Existing plan, actual progress and approval states remain independent. Independent Permit records, complete impact review, approval receipts and safe version upgrades are future work.

The D20 session did not receive the private source package. The D19 124-row / 103-candidate evidence is inherited, not independently revalidated here. All private source intake and source-specific semantic trace remains pending. Generic BoD definitions are not asserted to correspond to original source rows. See [D20 evidence](../verification/2026-12-07-d20-continuous.md).
