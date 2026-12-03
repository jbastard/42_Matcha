import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import sharp, { type Sharp } from 'sharp';

const OUT_DIR = join(import.meta.dirname, '../test/fixtures/photos');
const BOMB_EDGE = 7000;

function solid(width: number, height: number): Sharp {
  return sharp({ create: { width, height, channels: 3, background: '#c0392b' } });
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function pixelBomb(): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(BOMB_EDGE, 0);
  header.writeUInt32BE(BOMB_EDGE, 4);
  header.writeUInt8(1, 8);
  const rowBytes = 1 + Math.ceil(BOMB_EDGE / 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(Buffer.alloc(rowBytes * BOMB_EDGE), { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const html = Buffer.from('<!doctype html><html><body><script>alert(document.domain)</script></body></html>\n');
const plainJpeg = await solid(40, 20).jpeg().toBuffer();
const quantisationTable = plainJpeg.indexOf(Buffer.from([0xff, 0xdb]));

const fixtures: Record<string, Buffer> = {
  'gps-rotated.jpg': await solid(40, 20)
    .jpeg()
    .withMetadata({ orientation: 6 })
    .withExif({
      IFD0: { Make: 'Fixture Camera' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 53/1 1/1', GPSLongitudeRef: 'E', GPSLongitude: '2/1 19/1 17/1' },
    })
    .toBuffer(),
  'small.png': await solid(30, 30).png().toBuffer(),
  'small.webp': await solid(30, 30).webp().toBuffer(),
  'wide.png': await solid(3200, 200).png().toBuffer(),
  'image.gif': await solid(8, 8).gif().toBuffer(),
  'image.svg': Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script><rect width="10" height="10"/></svg>\n'),
  'html-renamed.jpg': html,
  'jpeg-html-polyglot.jpg': Buffer.concat([plainJpeg.subarray(0, quantisationTable), html, plainJpeg.subarray(quantisationTable)]),
  'pixel-bomb.png': pixelBomb(),
};

mkdirSync(OUT_DIR, { recursive: true });
for (const [name, bytes] of Object.entries(fixtures)) writeFileSync(join(OUT_DIR, name), bytes);
process.stdout.write(`Wrote ${Object.keys(fixtures).length} fixtures to ${OUT_DIR}\n`);
