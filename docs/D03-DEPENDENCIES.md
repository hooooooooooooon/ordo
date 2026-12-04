# D03 dependency consolidation

Owner evidence at c59395b, 2026-12-04: typecheck PASS; Vitest 3/3; native 6/6; browser 1/1; client and SSR build PASS. npm audit reported 8 findings through Vitest, tinypool, Drizzle ORM and Drizzle Kit's old esbuild.

Remove duplicate Vitest suite after preserving boundary assertions; native tests are canonical. Remove unused parallel Drizzle schema and generator; SQL migrations and native SQLite runtime remain unchanged. Lockfile is pruned by resolving dependency, optional dependency and peer dependency edges from surviving roots, not by upgrading unrelated packages. 90 unreachable entries removed. No npm execution or audit has been performed for this commit; verify with npm ci, npm audit, npm run typecheck, npm test, npm run test:e2e, npm run build. Do not run audit fix --force. Existing databases must not be deleted. NOT GREEN until new evidence.
