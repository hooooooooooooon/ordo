import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { Conflict, store } from '../app/server/store.ts';
import {
  ApiBodyTooLarge,
  isJsonContentType,
  readApiCommand,
  rejectOversizedBody,
} from '../app/server/api-contract.ts';

const port = Number(process.env.PORT ?? 4173);
const directory = resolve('build/offline');
const entry = resolve(directory, 'offline.html');
if (!existsSync(entry)) {
  throw new Error('Offline bundle missing. Run npm run build:offline first.');
}
const types: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const server = createServer(async (req, res) => {
  const send = (
    code: number,
    content: string | Buffer,
    type = 'application/json; charset=utf-8',
  ) => {
    res.writeHead(code, {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    });
    res.end(content);
  };
  try {
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host ?? '')) {
      return send(403, 'Forbidden', 'text/plain');
    }
    const url = new URL(req.url ?? '/', 'http://127.0.0.1:' + port);
    if (url.pathname === '/api') {
      if (req.method === 'GET') {
        const p = url.searchParams.get('project');
        return send(200, JSON.stringify(p ? store().snapshot(p) : store().list()));
      }
      if (req.method === 'POST') {
        if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) {
          return send(403, 'Forbidden', 'text/plain');
        }
        if (!isJsonContentType(req.headers['content-type'])) {
          return send(415, 'Unsupported', 'text/plain');
        }
        rejectOversizedBody(req.headers['content-length']);
        const command = await readApiCommand(req.iterator({ destroyOnReturn: false }));
        return send(200, JSON.stringify(store().command(command)));
      }
      return send(405, 'Method not allowed', 'text/plain');
    }
    if (req.method !== 'GET') return send(405, 'Method not allowed', 'text/plain');
    if (url.pathname === '/') return send(200, readFileSync(entry), 'text/html; charset=utf-8');
    if (url.pathname === '/favicon.svg')
      return send(200, readFileSync('public/favicon.svg'), 'image/svg+xml');
    if (url.pathname === '/favicon.ico')
      return send(200, readFileSync('public/favicon.ico'), 'image/x-icon');
    // Only flat Vite-generated assets, never arbitrary files or source modules.
    if (/^\/assets\/[a-zA-Z0-9_.-]+$/.test(url.pathname)) {
      const type = types[extname(url.pathname)];
      const path = resolve(directory, url.pathname.slice(1));
      if (type && existsSync(path)) return send(200, readFileSync(path), type);
    }
    return send(404, 'Not found', 'text/plain');
  } catch (e) {
    if (e instanceof ApiBodyTooLarge) req.resume();
    send(
      e instanceof ApiBodyTooLarge ? 413 : e instanceof Conflict ? 409 : 400,
      JSON.stringify({ error: e instanceof Error ? e.message : '오류' }),
    );
  }
}).listen(port, '127.0.0.1', () => console.log('ORDO http://127.0.0.1:' + port));
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
