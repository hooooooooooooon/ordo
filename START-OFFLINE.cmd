@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 LTS first. & pause & exit /b 1)
if not exist node_modules\drizzle-orm\package.json (echo Run npm ci once before offline use. & pause & exit /b 1)
echo ORDO - http://127.0.0.1:4173
echo Open this address in your browser after the server starts.
node --experimental-strip-types scripts/offline.ts
pause
