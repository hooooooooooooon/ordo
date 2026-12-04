import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';

// Independent central-directory reader for the ZIP32 output witness.
export function readWorkbookPackage(bytes: Uint8Array) {
  const zip = Buffer.from(bytes);
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50);
  const count = zip.readUInt16LE(end + 10);
  const size = zip.readUInt32LE(end + 12);
  let offset = zip.readUInt32LE(end + 16);
  assert.equal(offset + size, end);
  const files = new Map<string, string>();
  for (let i = 0; i < count; i++) {
    assert.equal(zip.readUInt32LE(offset), 0x02014b50);
    assert.equal(zip.readUInt16LE(offset + 10), 0);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const local = zip.readUInt32LE(offset + 42);
    const name = zip.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    assert.equal(zip.readUInt16LE(local + 8), 0);
    const length = zip.readUInt32LE(offset + 24);
    assert.equal(length, zip.readUInt32LE(offset + 20));
    assert.equal(length, zip.readUInt32LE(local + 22));
    const localNameLength = zip.readUInt16LE(local + 26);
    assert.equal(zip.subarray(local + 30, local + 30 + localNameLength).toString('utf8'), name);
    const start = local + 30 + localNameLength + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + length);
    assert.equal(data.length, length);
    assert.equal(crc32(data), zip.readUInt32LE(offset + 16));
    assert.equal(crc32(data), zip.readUInt32LE(local + 14));
    assert.ok(!files.has(name));
    files.set(name, data.toString('utf8'));
    offset += 46 + nameLength + extraLength + commentLength;
  }
  assert.equal(offset, end);
  return files;
}
