# ORDO Standard Library

Versioned, generic design knowledge only. No client/project data or internal confidential standards in this public repository.

Each discipline JSON is an array of definitions with a permanent template_key, integer version (starts at 1), group_name, section, title and metadata object. The 66 D01 IDs remain unchanged. New IDs must be unique. Increase version when changing a definition; never silently rewrite an existing version. Old definitions are retained in the local SQLite version ledger. Removing a JSON entry is not a deletion/retirement command.

Optional metadata keys: kind, stage, guidance (strings); tags, profiles (string arrays). Metadata is descriptive, not a regulatory verdict or automatic applicability rule. Project-specific values, status, owner, evidence, due date and Activity links are never part of a library definition.

Local user definitions are stored in SQLite (USER-_), project-only items use PROJECT-_ and are independent. Explicit promotion creates a new user definition with only selected definition fields. Project import copies a chosen version. Existing projects are never implicitly upgraded. Explicit upgrades preserve execution fields and refuse to overwrite customized definition fields. Profiles, bulk import/export and retirement are follow-up work.

DC-NEW profile v1 adds opt-in DCN1-* definitions. Existing 66 D01 definitions remain unchanged. Schedule template application imports the exact linked v1 definitions only when absent, preserving existing project values and progress. Profile definitions are not implicitly seeded into every new project. DC-NEW durations are initial PM assumptions; the review option is explicit, not a regulatory decision.

DCN2-* definitions extend the same DC-NEW profile; profile v2 reuses DCN1 items and adds explicit cooling/optional certification modules. Selected definition keys are linked, unselected module items are not inserted. Existing project instances are preserved, including values/status/owner. A profile is a planning aid, not a compliance determination.

Selected Library batch application is explicit and atomic: exact keys/versions, duplicate/existing/invalid selections rejected, no changes to existing values, schedules or links. The profile and module filters are for user selection only; not a substitute for actual design or permit applicability review.

### DC profile checklist-only application

Existing projects can add only missing checklist definitions via the same versioned task-selection policy as schedule generation. Cooling, review and certification selections do not delete or disable previously imported rows; existing values, links and schedules remain unchanged. Legal applicability requires PM confirmation. An empty schedule can subsequently reuse those checklist IDs in the generated task network.

### DC-BOD v1 — optional design review

37 DCB1 definitions add generic decision-review guidance for BoD topics. They are separate from the DC-NEW network and default D01 seed. Library filter DC-BOD and the existing exact-version selection/batch apply are the only supported project application paths. Review guidance is not a final BoD selection or a legal determination. No source-specific values, rationale or source identifiers are stored in standard definitions. See [source-driven knowledge](../docs/knowledge/README.md) for local preflight and coverage contract. Independent BoD definitions now have a separate authority; source-specific provenance remains follow-up work.

### Independent BoD definitions (D20)

`app/core/bod-definitions.ts` contains 11 generic v1 standard definitions, separate from checklist JSON. SQLite stores exact immutable versions, local user/organization definitions and project bindings. BoD selection is explicit in the BoD workspace; legacy values are preserved. No automatic import of source values or upgrade of project bindings. Do not duplicate BoD definitions in checklist JSON. See the knowledge contract for scope, version and private source restrictions.
