import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { devCsp, PRODUCTION_CSP } from './electron/csp';

// renderer のビルド（dist/）。Electron の main / preload は scripts/build-electron.mjs で dist-electron/ に作る。
// 開発時の dev サーバーは 127.0.0.1 だけで待ち受け、Electron がここを読む（SPEC A1）
const DEV_HOST = '127.0.0.1';
const DEV_PORT = 5173;

/** CSP の <meta> を index.html に入れる（SPEC A2）。本番は厳しい値、dev サーバーのときだけ開発用 */
function cspMeta(): Plugin {
  return {
    name: 'research-gantt-csp-meta',
    transformIndexHtml(html, ctx) {
      const csp = ctx.server ? devCsp(`http://${DEV_HOST}:${DEV_PORT}`) : PRODUCTION_CSP;
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), cspMeta()],
  server: { host: DEV_HOST, port: DEV_PORT, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // Windows では並列のワーカーが同じ変換済みモジュールを一時フォルダへ同時に書いて
    // 「UNKNOWN: open …\ssr\…」で失敗し、テストファイルが黙って落ちることがある。全体で数秒なので順に流す
    fileParallelism: false,
  },
});
