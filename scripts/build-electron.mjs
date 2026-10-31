// Electron の main / preload を dist-electron/ にビルドする（SPEC A1）。追加の依存は使わず Vite のビルド API で組む。
//   node scripts/build-electron.mjs              … 本番（__DEV__ = false。seed の枝は消える）
//   import { buildElectron } … scripts/dev.mjs から開発ビルド（__DEV__ = true）
// preload は sandbox で動くので、ほかのチャンクを require しない 1 ファイルとして別にビルドする。

import { copyFile } from 'node:fs/promises';
import { builtinModules } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'dist-electron');
const external = ['electron', ...builtinModules, ...builtinModules.map((m) => `node:${m}`)];

/** @param {'development' | 'production'} mode */
export async function buildElectron(mode) {
  const dev = mode === 'development';
  const one = (entry, name, emptyOutDir) =>
    build({
      root,
      configFile: false,
      // public/（画面用の theme-init.js）を dist-electron/ に写さない
      publicDir: false,
      mode,
      logLevel: 'warn',
      define: { __DEV__: JSON.stringify(dev) },
      build: {
        outDir,
        emptyOutDir,
        target: 'node20',
        minify: false,
        sourcemap: dev,
        lib: { entry: path.join(root, entry), formats: ['cjs'], fileName: () => `${name}.cjs` },
        rollupOptions: { external },
      },
    });
  await one('electron/main.ts', 'main', true);
  await one('electron/preload.ts', 'preload', false);
  // ウィンドウのアイコン（SPEC A6）。build/icon.ico は scripts/make-icons.mjs が作る
  await copyFile(path.join(root, 'build', 'icon.ico'), path.join(outDir, 'icon.ico'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildElectron('production');
}
