import { protocol } from 'electron';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// renderer を配るアプリ専用のスキーム app://research-gantt/（DECISIONS.md 2026-10-30 確認 2）。
// file: と違って HTTP の応答として返せるので、CSP を応答ヘッダにも付けられ（Phase 7）、
// 同梱フォントを fetch できる。配るのは dist/ の中のファイルだけで、外には出ない。

export const APP_SCHEME = 'app';
export const APP_HOST = 'research-gantt';
export const APP_URL = `${APP_SCHEME}://${APP_HOST}/index.html`;

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

/** app.whenReady() より前に呼ぶ */
export function registerAppScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
}

/** app.whenReady() の後に呼ぶ。distDir の中のファイルだけを返す */
export function handleAppScheme(distDir: string, extraHeaders: Record<string, string> = {}): void {
  const root = path.resolve(distDir);
  protocol.handle(APP_SCHEME, async (request) => {
    const url = new URL(request.url);
    if (url.host !== APP_HOST) return new Response('Not Found', { status: 404 });
    const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.resolve(root, `.${rel}`);
    // ../ などで dist/ の外を指したら返さない
    if (file !== root && !file.startsWith(root + path.sep)) {
      return new Response('Forbidden', { status: 403 });
    }
    try {
      const body = await readFile(file);
      const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
      return new Response(body, {
        status: 200,
        headers: { 'Content-Type': type, ...extraHeaders },
      });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  });
}
