import { deflateSync } from "node:zlib";

const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = bytes => { let c = 0xffffffff; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(name, body) {
  const head = Buffer.alloc(8), tail = Buffer.alloc(4), data = Buffer.concat([Buffer.from(name), body]);
  head.writeUInt32BE(body.length);
  data.copy(head, 4, 0, 4);
  tail.writeUInt32BE(crc(data));
  return Buffer.concat([head, body, tail]);
}

export function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) pixel((x + 0.25 + i / 2) / size, (y + 0.25 + j / 2) / size).forEach((v, k) => { sum[k] += v; });
    sum.forEach((v, k) => { raw[y * (size * 3 + 1) + 1 + x * 3 + k] = Math.round(v / 4); });
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

export const plainIcon = (size, color) => {
  const main = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  return png(size, (x, y) => { const d = Math.hypot(x - 0.5, y - 0.5); return d < 0.14 || d > 0.266 ? main : [255, 255, 255]; });
};
