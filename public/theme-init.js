// 初回描画前に data-theme を決めてちらつきを防ぐ（SPEC 9 章）。
// CSP の script-src 'self'（SPEC A2）でインラインのスクリプトが使えないので、同じ場所のファイルとして読む。
// キー名と解決規則は src/lib/appearance.ts と同じにすること。
(() => {
  let a = null;
  try {
    a = localStorage.getItem('rg-appearance');
  } catch {
    // ストレージが使えなくても OS の配色で続ける
  }
  if (a !== 'light' && a !== 'dark') {
    a = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', a);
})();
