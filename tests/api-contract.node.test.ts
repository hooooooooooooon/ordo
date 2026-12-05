import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ApiBodyTooLarge,
  isJsonContentType,
  MAX_API_BODY_BYTES,
  readApiCommand,
  rejectOversizedBody,
} from '../app/server/api-contract.ts';

async function* chunks(...parts: Uint8Array[]) {
  yield* parts;
}

test('shared HTTP command boundary preserves split Korean UTF-8 and rejects invalid envelopes', async () => {
  const command = { op: 'rename', project: 'p', revision: 7, name: '한글 업무명' };
  const bytes = Buffer.from(JSON.stringify(command));
  const split = bytes.indexOf(Buffer.from('한')) + 1;
  assert.deepEqual(
    await readApiCommand(chunks(bytes.subarray(0, split), bytes.subarray(split))),
    command,
  );
  await assert.rejects(readApiCommand(chunks(Buffer.from('{"op":"unknown"}'))));
  await assert.rejects(readApiCommand(chunks(Buffer.from('{"op":"rename","revision":"7"}'))));
  await assert.rejects(readApiCommand(chunks(Uint8Array.of(0xff))));
  assert.equal(isJsonContentType('Application/JSON; charset=utf-8'), true);
  assert.equal(isJsonContentType('application/jsonx'), false);
  assert.equal(isJsonContentType(undefined), false);
});

test('shared HTTP command boundary counts actual bytes before decoding', async () => {
  assert.throws(() => rejectOversizedBody(String(MAX_API_BODY_BYTES + 1)), ApiBodyTooLarge);
  assert.doesNotThrow(() => rejectOversizedBody(String(MAX_API_BODY_BYTES)));
  await assert.rejects(
    readApiCommand(chunks(Buffer.alloc(MAX_API_BODY_BYTES), Buffer.alloc(1))),
    ApiBodyTooLarge,
  );
});
