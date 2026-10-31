import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { safeFileName } from '../src/lib/exportImage';

// PNG エクスポートの保存（SPEC A5）。前回保存したフォルダは settings.json の exportDir に覚える（SPEC A3）。

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** 一辺 16,384px・総画素 2.68 億の上限で、圧縮しても PNG がこれを超えることはまず無い */
const MAX_PNG_BYTES = 512 * 1024 * 1024;

/** renderer から来た引数を確かめる。不正なら投げる */
export function checkPngArgs(
  png: unknown,
  defaultName: unknown,
): { png: Uint8Array; name: string } {
  if (!(png instanceof Uint8Array) || png.byteLength < 8 || png.byteLength > MAX_PNG_BYTES) {
    throw new Error('PNG のデータが不正です');
  }
  if (!PNG_SIGNATURE.every((b, i) => png[i] === b)) throw new Error('PNG のデータが不正です');
  if (typeof defaultName !== 'string' || defaultName.length > 300) {
    throw new Error('ファイル名が不正です');
  }
  let name = safeFileName(defaultName);
  if (!/\.png$/i.test(name)) name = `${name}.png`;
  return { png, name };
}

/** 保存先に .png が無ければ付ける（ダイアログで拡張子を消して打ったとき） */
export function withPngExtension(file: string): string {
  return /\.png$/i.test(file) ? file : `${file}.png`;
}

export function createExportSettings(dataDir: string) {
  const file = path.join(dataDir, 'settings.json');

  async function read(): Promise<Record<string, unknown>> {
    try {
      const v: unknown = JSON.parse(await readFile(file, 'utf8'));
      return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  return {
    async lastDir(): Promise<string | undefined> {
      const dir = (await read()).exportDir;
      return typeof dir === 'string' && path.isAbsolute(dir) ? dir : undefined;
    },
    async rememberDir(dir: string): Promise<void> {
      const next = { ...(await read()), exportDir: dir };
      await mkdir(dataDir, { recursive: true });
      await writeFile(file, JSON.stringify(next, null, 2) + '\n', 'utf8');
    },
  };
}
