# D05-CONTINUOUS evidence — 2026-12-04

Repository: hooooooooooooon/ordo; branch work/d01-import; PR #1 draft. Main unchanged at 63006b98ffc29b09d8d2cc88023317563f5e3aadf1c650cdead781f6cfc2c0b4.

| Commit prefix | GitHub Actions run | Observed result |
|---|---|---|
| 08bee56528fa | 47277818902 | success |
| 23cf608d59f6 | 47277998899 | success |
| c727df790d57 | 47278207632 | success |
| b64e2c9c4f9c | 47278451737 | success |
| 0681a10e5c8a | 47278802577 | success |
| 507af8466103 | 47278997549 | success |
| 507af8466103 | 47278997718 | tooling resolution success; candidate lint reported error/warning |
| 8ff1a19221de | 47279322520 | failed: SQLite null-prototype row assertion |
| c320ffecef37 | 47279432003 | failed: same assertion; confirmation label mismatch |
| 37b7d1908e4d | 47279568049 | core/security success; browser cancelled by later push |
| a756740473b9 | 47279684165 | core/security success; browser cancelled by later push |
| a756740473b9 | 47279684220 | formatter execution success |
| c4d9004cc137 | 47279810597 | core and security success; browser in progress at recording |

Last independently checked product revision: c4d9004cc137fbfb23692c3acb9732bc56a41cb68eb8960f2564aaca7d14da6f. Node 24 npm ci, lint, typecheck, native 21/21, production and offline builds pass; audit reports 0 vulnerabilities in core install. Browser result not asserted at recording.

The generated npm lock was captured from the actual resolver run without upgrading existing locked package versions. Formatting was executed with Prettier and committed separately (103 files). Historical verification/archive files and SQL migrations were excluded from formatting.

New migrations 0002_wbs.sql and 0003_calendars.sql are append-only. Existing projects retain civil-day scheduling unless a calendar is explicitly selected. WBS stays independent of discipline. Successor calendar is the lag calendar; planned dates are never changed automatically by calendar edits.

Environment limitation: local execution environment has Node 22 and lacks GitHub DNS access. Actual execution evidence comes from remote Node 24 CI. Local Windows/WSL user environment and visual inspection are not asserted. Data Date, baselines, progress and constraints remain outstanding. Product remains NOT GREEN.
