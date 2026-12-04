import { z } from 'zod';
import { Conflict, store } from '../server/store.ts';
const input = z
  .object({
    op: z.enum([
      'create',
      'duplicate',
      'rename',
      'delete',
      'save',
      'link',
      'library_list',
      'library_save',
      'library_import',
      'library_upgrade',
      'wbs_save',
      'wbs_reorder',
      'wbs_activity_reorder',
      'activity_control_save',
      'data_date',
      'target_finish',
      'progress_save',
      'constraints_save',
      'forecast_save',
      'forecast_apply',
      'planned_apply',
      'planned_reverse',
      'forecast_reverse',
      'baseline_create',
      'baseline_select',
      'calendar_save',
      'calendar_default',
      'activity_calendar',
    ]),
    project: z.string().optional(),
    revision: z.number().int().optional(),
  })
  .passthrough();
const fail = (e: unknown) =>
  Response.json(
    { error: e instanceof Error ? e.message : '오류' },
    { status: e instanceof Conflict ? 409 : 400 },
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
    if (
      request.method !== 'POST' ||
      !request.headers.get('content-type')?.startsWith('application/json')
    )
      return new Response('Unsupported', { status: 415 });
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin)
      return new Response('Forbidden', { status: 403 });
    return Response.json(store().command(input.parse(await request.json())));
  } catch (e) {
    return fail(e);
  }
}
