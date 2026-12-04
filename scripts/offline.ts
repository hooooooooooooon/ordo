import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { resolve, extname } from 'node:path';
import { Conflict, store } from '../app/server/store.ts';
const port = Number(process.env.PORT ?? 4173);
const html = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ORDO</title><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="stylesheet" href="/style.css"><div id="root"></div><script type="module">import {mountWorkspace} from "/offline/client/workspace.js";mountWorkspace(document.getElementById("root"));</script></html>';
const server = createServer(async (req, res) => { const send = (code: number, content: string | Buffer, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }); res.end(content); }; try {
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host ?? ''))
        return send(403, 'Forbidden', 'text/plain');
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
    if (url.pathname === '/api') {
        if (req.method === 'GET') {
            const p = url.searchParams.get('project');
            return send(200, JSON.stringify(p ? store().snapshot(p) : store().list()));
        }
        if (req.method === 'POST') {
            if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`)
                return send(403, 'Forbidden', 'text/plain');
            if (!req.headers['content-type']?.startsWith('application/json'))
                return send(415, 'Unsupported', 'text/plain');
            let body = '';
            for await (const b of req) {
                body += b;
                if (body.length > 2000000)
                    return send(413, 'Too large', 'text/plain');
            }
            return send(200, JSON.stringify(store().command(JSON.parse(body))));
        }
        return send(405, 'Method not allowed', 'text/plain');
    }
    if (req.method !== 'GET')
        return send(405, 'Method not allowed', 'text/plain');
    if (url.pathname === '/')
        return send(200, html, 'text/html; charset=utf-8');
    if (url.pathname === '/favicon.svg') return send(200, readFileSync('public/favicon.svg'), 'image/svg+xml');
    if (url.pathname === '/favicon.ico') return send(200, readFileSync('public/favicon.ico'), 'image/x-icon');
    if (url.pathname === '/style.css')
        return send(200, readFileSync('app/client/style.css', 'utf8'), 'text/css; charset=utf-8');
    if (/^\/offline\/(client|core)\/[a-z-]+\.js$/.test(url.pathname)) {
        // Serve the canonical shared TypeScript, never a stale generated copy.
        const source = readFileSync(resolve('app', url.pathname.slice('/offline/'.length).replace(/\.js$/, '.ts')), 'utf8');
        const js = stripTypeScriptTypes(source, { mode: 'strip' }).replace(/(from\s+['"][^'"]+)\.ts(['"])/g, '$1.js$2');
        return send(200, js, 'text/javascript; charset=utf-8');
    }
    return send(404, 'Not found', 'text/plain');
}
catch (e) {
    send(e instanceof Conflict ? 409 : 400, JSON.stringify({ error: e instanceof Error ? e.message : '오류' }));
} }).listen(port, '127.0.0.1', () => console.log(`ORDO http://127.0.0.1:${port}`));
for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.on(signal, () => { server.close(() => { store().db.close(); process.exit(0); }); });
