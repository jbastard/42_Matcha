import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

export const PHOTO_CONTENT_TYPE = 'image/webp';

const ALLOWED_FORMATS = ['jpeg', 'png', 'webp'];
const MAX_INPUT_PIXELS = 40e6;
const MAX_EDGE = 1600;
const WEBP_QUALITY = 82;

sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({ operation: ['VipsForeignLoadJpegBuffer', 'VipsForeignLoadPngBuffer', 'VipsForeignLoadWebpBuffer'] });

export async function reencodePhoto(input: Buffer): Promise<Buffer | null> {
  try {
    const image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'warning', autoOrient: true });
    const { format } = await image.metadata();
    if (!ALLOWED_FORMATS.includes(format)) return null;
    return await image.resize(MAX_EDGE, MAX_EDGE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer();
  } catch {
    return null;
  }
}

export type PhotoStorage = {
  write(id: string, data: Buffer): Promise<void>;
  read(id: string): Promise<Buffer | null>;
  remove(id: string): Promise<void>;
};

export function createPhotoStorage(dir: string): PhotoStorage {
  return {
    async write(id, data) {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, id), data, { flag: 'wx', mode: 0o640 });
    },
    async read(id) {
      try {
        return await readFile(join(dir, id));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
    async remove(id) {
      await rm(join(dir, id), { force: true });
    },
  };
}
