import { app, type Session } from 'electron';

// 外部通信の禁止（SPEC A2）。どれか 1 つが漏れても通信が起きないよう、層を重ねて塞ぐ。
// 遮断したものは「[blocked] …」として main のログ（標準エラー）に出す。

/**
 * Chromium 内部の通信を止める起動スイッチ（SPEC A2「Chromium 内部」）。app の ready より前に呼ぶ
 */
export function applyChromiumSwitches(): void {
  for (const sw of [
    'disable-background-networking',
    'disable-component-update',
    'disable-domain-reliability',
    'no-pings',
  ]) {
    app.commandLine.appendSwitch(sw);
  }
  app.commandLine.appendSwitch(
    'disable-features',
    'AutofillServerCommunication,MediaRouter,OptimizationHints,SpareRendererForSitePerProcess',
  );
}

function log(kind: string, detail: string): void {
  console.warn(`[blocked] ${kind} ${detail}`);
}

/**
 * セッションの要求・権限・スペルチェックを塞ぐ。isAllowedUrl に合う URL（app:// と devtools:、
 * 開発時は 127.0.0.1 の dev サーバー）以外の要求はすべて取り消す
 */
export function lockDownSession(session: Session, isAllowedUrl: (url: string) => boolean): void {
  session.webRequest.onBeforeRequest((details, callback) => {
    if (isAllowedUrl(details.url)) {
      callback({});
      return;
    }
    log('request', `${details.method} ${details.url}`);
    callback({ cancel: true });
  });

  // 通知・位置・カメラ・マイクなど、すべての権限を断る
  session.setPermissionRequestHandler((_webContents, permission, callback) => {
    log('permission', permission);
    callback(false);
  });
  session.setPermissionCheckHandler(() => false);

  // スペルチェックの辞書をダウンロードさせない
  session.setSpellCheckerEnabled(false);
}

/** すべての画面（webContents）で、画面遷移と新しいウィンドウを禁止する（外部ブラウザでも開かない） */
export function lockDownNavigation(isAllowedUrl: (url: string) => boolean): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-navigate', (event, url) => {
      // 同じ画面の読み直し（開発時の Vite の再読込など）は通す。それ以外の遷移は止める
      if (isAllowedUrl(url) && url.split('#')[0] === contents.getURL().split('#')[0]) return;
      log('navigation', url);
      event.preventDefault();
    });
    contents.on('will-redirect', (event, url) => {
      if (isAllowedUrl(url)) return;
      log('redirect', url);
      event.preventDefault();
    });
    contents.on('will-attach-webview', (event) => {
      log('webview', '');
      event.preventDefault();
    });
    contents.setWindowOpenHandler(({ url }) => {
      log('window.open', url);
      return { action: 'deny' };
    });
  });
}
