// Content-Security-Policy（SPEC A2）。<meta>（vite.config.ts が index.html に入れる）と
// app:// の応答ヘッダ（electron/appProtocol.ts）の両方で同じものを使う。

/**
 * 本番。SPEC A2 の値から connect-src だけ 'self' に（PNG エクスポートで同梱フォントを app:// から読んで埋め込むため。
 * 外へは出ない。DECISIONS.md）
 */
export const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/**
 * 開発（npm run dev）。Vite の dev サーバーは React の再読込用にインラインのスクリプトと
 * WebSocket（127.0.0.1 だけ）を使うので、その 2 点だけ緩める。外部への通信は main の要求遮断で止まる
 */
export function devCsp(devServerUrl: string): string {
  const ws = devServerUrl.replace(/^http/, 'ws');
  return PRODUCTION_CSP.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'").replace(
    "connect-src 'self'",
    `connect-src 'self' ${ws}`,
  );
}
