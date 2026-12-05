# D06 project controls increment

Inherited HEAD: `af986a494155479696a2129484605652bc0a21aef8e2df296b72b7fee1dd3059`.

[D05 final CI run 47280459858](https://github.com/hooooooooooooon/ordo/actions/runs/47280459858): core, browser, security completed successfully.

D06 adds a separate project Data Date, validated activity progress records, and immutable multiple Baselines with explicit selection. Migration 0004 is append-only. Both server paths share the store commands. Duplicate Project intentionally starts without progress/history. The existing planned CPM is not changed.

New functional tests cover revision, isolation, actual-date validation, baseline immutability, deletion, duplication and file reopen. Local execution was not independently verified in this session. Remote CI evidence is recorded below. NOT GREEN: statused CPM, constraints, UI integration, Gantt comparisons and the remaining roadmap are incomplete.

## Remote verification follow-up

- `ba27441d7645fba6135fd81c89144caee3ba17613151b5d4c83aa3843b13e7fe`: initial controls persistence, migration, schema, API, functional test and contract.
- `9eba4eb5900dfa01d73c1c7f1c23ecce9e9a527301b5abc7a41f7d1bfc1119f1`: protects reported progress from implicit activity deletion; fixes formatting.
- [Run 47283129384](https://github.com/hooooooooooooon/ordo/actions/runs/47283129384): security and browser jobs passed; core passed npm ci, format and lint, then failed typecheck with TS2339 in project-controls.node.test.ts (assertion narrowing mutable snapshot progress to never[]). Native tests and builds were skipped.
- `4a0d9ff21af89d60e8b5689192397898515fe3ebfa9fc3c7f1ffad0746c4b7a4`: changes the empty-array assertion to a length assertion without relaxing the behavior check. New CI remains unverified at handoff.

Next: validate the exact remote head; fix actual failures, then wire workspace actions and separate progress and baseline controls. Implement statused forecast with retained logic and explicit diagnostics before enabling any apply. Keep all D06 unfinished scope and original roadmap. No main changes or deployment.
