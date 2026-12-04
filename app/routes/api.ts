import { z } from 'zod';
import { desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { projects } from '../server/schema.ts';
import { Conflict, store } from '../server/store.ts';
const input = z.object({ op: z.enum(['create', 'duplicate', 'rename', 'delete', 'save', 'link', 'library_list', 'library_save', 'library_import', 'library_upgrade']), project: z.string().optional(), revision: z.number().int().optional() }).passthrough();
const fail = (e: unknown) => Response.json({ error: e instanceof Error ? e.message : '오류' }, { status: e instanceof Conflict ? 409 : 400 });
export async function loader({ request }: {
    request: Request;
}) { try {
    const id = new URL(request.url).searchParams.get('project');
    const s = store();
    return Response.json(id ? s.snapshot(id) : await drizzle(async (query, params, method) => { const stmt = s.db.prepare(query); if (method === 'run') {
        stmt.run(...params);
        return { rows: [] };
    } const rows = stmt.all(...params).map(row => Object.values(row)); return { rows: method === 'get' ? (rows[0] ?? []) : rows }; }).select().from(projects).orderBy(desc(projects.created_at)).all());
}
catch (e) {
    return fail(e);
} }
export async function action({ request }: {
    request: Request;
}) { try {
    if (request.method !== 'POST' || !request.headers.get('content-type')?.startsWith('application/json'))
        return new Response('Unsupported', { status: 415 });
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin)
        return new Response('Forbidden', { status: 403 });
    return Response.json(store().command(input.parse(await request.json())));
}
catch (e) {
    return fail(e);
} }
