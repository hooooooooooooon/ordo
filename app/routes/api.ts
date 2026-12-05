import {
  ApiBodyTooLarge,
  isJsonContentType,
  readApiCommand,
  rejectOversizedBody,
  webBodyChunks,
} from '../server/api-contract.ts';
import { Conflict, store } from '../server/store.ts';
const fail = (e: unknown) =>
  Response.json(
    { error: e instanceof Error ? e.message : '오류' },
    { status: e instanceof ApiBodyTooLarge ? 413 : e instanceof Conflict ? 409 : 400 },
  );
function localHost(request: Request): boolean {
  const url = new URL(request.url);
  const host = request.headers.get('host') ?? url.host;
  return ['127.0.0.1', 'localhost'].includes(url.hostname) && host === url.host;
}
export async function loader({ request }: { request: Request }) {
  try {
    if (!localHost(request)) return new Response('Forbidden', { status: 403 });
    const id = new URL(request.url).searchParams.get('project');
    const s = store();
    return Response.json(id ? s.snapshot(id) : s.list());
  } catch (e) {
    return fail(e);
  }
}
export async function action({ request }: { request: Request }) {
  try {
    if (!localHost(request)) return new Response('Forbidden', { status: 403 });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    if (!isJsonContentType(request.headers.get('content-type')))
      return new Response('Unsupported', { status: 415 });
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin)
      return new Response('Forbidden', { status: 403 });
    rejectOversizedBody(request.headers.get('content-length'));
    const command = await readApiCommand(webBodyChunks(request.body));
    return Response.json(store().command(command));
  } catch (e) {
    return fail(e);
  }
}
