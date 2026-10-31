// アイコンとインストーラーの画像を作る（SPEC A6・A7）。npm run dist の最初に実行する。
//   build/icon.svg（24px 以上）と build/icon-small.svg（16 / 20px）→ 各サイズの PNG → build/icon.ico
//   サイドバー（164 × 314、パレットのグラデーション + 中央にアイコン）→ build/installerSidebar.bmp（24bit）
// 依存は A1 の @resvg/resvg-js と png-to-ico だけ。ビルド時にだけ使い、アプリには入らない。

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import pngToIco from 'png-to-ico';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const buildDir = path.join(root, 'build');

const ICON_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];
const SMALL_MAX = 20;

const SIDEBAR = { width: 164, height: 314, icon: 96 };

/** SVG を幅 px で描く。fitTo で拡大縮小し、背景は透明 */
function render(svg, width) {
  return new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: false },
  }).render();
}

/**
 * サイドバーの原図。デザイン案「インストーラー」と同じ 160° のグラデーション
 * （#F8B2B2 → 45% #AF719D → #403D88）に、白いプレートのアイコンを中央に置く。
 * CSS の linear-gradient(160deg) と同じ向き・長さの線を userSpaceOnUse で引く
 */
function sidebarSvg(source) {
  const { width: w, height: h, icon } = SIDEBAR;
  const rad = (160 * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const [cx, cy] = [w / 2, h / 2];
  const glyph = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^[\s\S]*?<\/defs>/, '')
    .replace(/<\/svg>\s*$/, '')
    // 光沢のプレートは外し、プレートは白 88%・枠は白 90%（デザイン案のサイドバーのアイコン）
    .replace(/<rect[^>]*url\(#gloss\)[^>]*\/>/, '')
    .replace(
      'fill="url(#plate)" stroke="rgba(64,61,136,0.22)"',
      'fill="rgba(255,255,255,0.88)" stroke="rgba(255,255,255,0.9)"',
    );
  const s = icon / 64;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" gradientUnits="userSpaceOnUse" x1="${cx - dx * half}" y1="${cy - dy * half}" x2="${cx + dx * half}" y2="${cy + dy * half}">
      <stop offset="0" stop-color="#F8B2B2"/>
      <stop offset="0.45" stop-color="#AF719D"/>
      <stop offset="1" stop-color="#403D88"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <g transform="translate(${(w - icon) / 2} ${(h - icon) / 2}) scale(${s})">${glyph}</g>
</svg>`;
}

/** RGBA（不透明）を 24bit の BMP にする。NSIS のサイドバーは 24bit・下から上の行順 */
function toBmp24(rgba, width, height) {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const dataSize = rowSize * height;
  const buf = Buffer.alloc(54 + dataSize);
  buf.write('BM', 0, 'ascii');
  buf.writeUInt32LE(54 + dataSize, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(dataSize, 34);
  buf.writeInt32LE(2835, 38);
  buf.writeInt32LE(2835, 42);
  for (let y = 0; y < height; y++) {
    const out = 54 + (height - 1 - y) * rowSize;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      buf[out + x * 3] = rgba[i + 2];
      buf[out + x * 3 + 1] = rgba[i + 1];
      buf[out + x * 3 + 2] = rgba[i];
    }
  }
  return buf;
}

const large = await readFile(path.join(buildDir, 'icon.svg'), 'utf8');
const small = await readFile(path.join(buildDir, 'icon-small.svg'), 'utf8');

const pngs = ICON_SIZES.map((px) => render(px <= SMALL_MAX ? small : large, px).asPng());
await writeFile(path.join(buildDir, 'icon.ico'), await pngToIco(pngs));

const sidebar = render(sidebarSvg(large), SIDEBAR.width);
await writeFile(
  path.join(buildDir, 'installerSidebar.bmp'),
  toBmp24(sidebar.pixels, sidebar.width, sidebar.height),
);

console.log(
  `icon.ico（${ICON_SIZES.join(', ')} px）と installerSidebar.bmp（${SIDEBAR.width} × ${SIDEBAR.height}）を build/ に書きました`,
);
