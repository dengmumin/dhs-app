import { Inflate, zipSync } from 'fflate';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const maxPartSize = 24 * 1024 * 1024;
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
  return crc;
});

function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function open(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const u16 = offset => view.getUint16(offset, true);
  const u32 = offset => view.getUint32(offset, true);
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65557)) {
    if (u32(end) === 0x06054B50 && end + 22 + u16(end + 20) === bytes.length) break;
    end--;
  }
  if (end < Math.max(0, bytes.length - 65557) || u16(end + 4) || u16(end + 6)) {
    throw new Error('无法读取此 .xlsx 文件。请用 Excel 或 WPS 另存为 .xlsx 后重试。');
  }
  const entries = new Map();
  let offset = u32(end + 16);
  for (let entry = 0; entry < u16(end + 10); entry++) {
    if (offset + 46 > end || u32(offset) !== 0x02014B50) throw new Error('Excel 文件结构不完整。');
    const nameSize = u16(offset + 28);
    const next = offset + 46 + nameSize + u16(offset + 30) + u16(offset + 32);
    if (next > end) throw new Error('Excel 文件结构不完整。');
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameSize));
    entries.set(name, {
      flags: u16(offset + 8), method: u16(offset + 10), crc: u32(offset + 16),
      packed: u32(offset + 20), size: u32(offset + 24), local: u32(offset + 42),
    });
    offset = next;
  }

  return async name => {
    const info = entries.get(name);
    if (!info) return null;
    const { flags, method, crc, packed, size, local } = info;
    if ((flags & 1) || size > maxPartSize || local + 30 > bytes.length || u32(local) !== 0x04034B50) {
      throw new Error('Excel 文件已加密、过大或已损坏。');
    }
    const start = local + 30 + u16(local + 26) + u16(local + 28);
    if (start + packed > bytes.length || ![0, 8].includes(method)) throw new Error('Excel 文件的压缩格式无法读取。');
    let data = bytes.subarray(start, start + packed);
    if (method === 8) {
      const compressed = data;
      const output = new Uint8Array(size);
      let cursor = 0;
      const inflater = new Inflate(chunk => {
        if (cursor + chunk.length > size) throw new Error('Excel 文件的解压大小不匹配。');
        output.set(chunk, cursor);
        cursor += chunk.length;
      });
      for (let offset = 0; offset < compressed.length; offset += 4096) {
        const end = Math.min(compressed.length, offset + 4096);
        inflater.push(compressed.subarray(offset, end), end === compressed.length);
      }
      if (cursor !== size) throw new Error('Excel 文件的解压大小不匹配。');
      data = output;
    }
    if (data.length !== size || crc32(data) !== crc) throw new Error('Excel 文件校验失败。');
    return decoder.decode(data);
  };
}

function write(files) {
  const parts = Object.fromEntries(Object.entries(files).map(([name, content]) => [name, encoder.encode(content)]));
  return new Blob([zipSync(parts, { level: 3 })], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export { open, write }
