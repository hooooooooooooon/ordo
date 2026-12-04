// Minimal ZIP32 writer for deterministic, uncompressed OOXML packages.
// It does not read arbitrary archives or accept paths from project data.
const encoder = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let crc = i;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc >>> 0;
});

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255]!;
  return (crc ^ 0xffffffff) >>> 0;
}

export function createStoredZip(entries: Readonly<Record<string, string>>) {
  const files = Object.entries(entries).map(([name, content]) => {
    if (!/^[A-Za-z0-9_./\[\]-]+$/.test(name) || name.startsWith('/') || name.includes('..'))
      throw Error('Invalid package path');
    const filename = encoder.encode(name);
    const bytes = encoder.encode(content);
    return { filename, bytes, crc: crc32(bytes) };
  });
  let localSize = 0;
  let centralSize = 0;
  for (const file of files) {
    localSize += 30 + file.filename.length + file.bytes.length;
    centralSize += 46 + file.filename.length;
  }
  const total = localSize + centralSize + 22;
  if (files.length > 65535 || total > 0xffffffff) throw Error('ZIP32 capacity exceeded');
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  const u16 = (offset: number, value: number) => view.setUint16(offset, value, true);
  const u32 = (offset: number, value: number) => view.setUint32(offset, value, true);
  let local = 0;
  let central = localSize;
  for (const { filename, bytes, crc } of files) {
    u32(local, 0x04034b50);
    u16(local + 4, 20);
    u16(local + 6, 0x0800);
    u16(local + 12, 0x21);
    u32(local + 14, crc);
    u32(local + 18, bytes.length);
    u32(local + 22, bytes.length);
    u16(local + 26, filename.length);
    out.set(filename, local + 30);
    out.set(bytes, local + 30 + filename.length);

    u32(central, 0x02014b50);
    u16(central + 4, 20);
    u16(central + 6, 20);
    u16(central + 8, 0x0800);
    u16(central + 14, 0x21);
    u32(central + 16, crc);
    u32(central + 20, bytes.length);
    u32(central + 24, bytes.length);
    u16(central + 28, filename.length);
    u32(central + 42, local);
    out.set(filename, central + 46);
    local += 30 + filename.length + bytes.length;
    central += 46 + filename.length;
  }
  u32(central, 0x06054b50);
  u16(central + 8, files.length);
  u16(central + 10, files.length);
  u32(central + 12, centralSize);
  u32(central + 16, localSize);
  return out;
}
