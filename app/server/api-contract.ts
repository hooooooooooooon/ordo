import { z } from 'zod';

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

export const MAX_API_BODY_BYTES = 2_000_000;

export class ApiBodyTooLarge extends Error {}

export function isJsonContentType(value: string | null | undefined): boolean {
  return value?.split(';', 1)[0]?.trim().toLowerCase() === 'application/json';
}

export function rejectOversizedBody(contentLength: string | null | undefined) {
  if (Number(contentLength) > MAX_API_BODY_BYTES) throw new ApiBodyTooLarge('Too large');
}

// Count wire bytes and decode once, including UTF-8 characters split across chunks.
// Both supported HTTP runtimes use the same command envelope and size boundary.
export async function readApiCommand(chunks: AsyncIterable<Uint8Array>) {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of chunks) {
    size += chunk.byteLength;
    if (size > MAX_API_BODY_BYTES) throw new ApiBodyTooLarge('Too large');
    parts.push(chunk);
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts));
  return input.parse(JSON.parse(text));
}

export async function* webBodyChunks(body: ReadableStream<Uint8Array> | null) {
  if (!body) return;
  const reader = body.getReader();
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) return;
      yield next.value;
    }
  } finally {
    reader.releaseLock();
  }
}
