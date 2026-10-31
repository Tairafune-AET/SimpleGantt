// PNG エクスポートに埋め込むフォント（SPEC A5「同梱フォントを埋め込み」）。
// 同梱の Noto Sans JP は文字の範囲ごとに 120 以上のファイルに分かれている。html-to-image に任せると
// 使っていない範囲・太さまで全部を読み込んで遅くなるので、画像の中の文字と太さに要るものだけを選び、
// data: URL にした @font-face を fontEmbedCSS として渡す。読み込みは app:// の同じ出どころだけ（CSP の connect-src 'self'）。

/** 'U+0-ff,U+131,U+2000-206f' → [[0, 255], [305, 305], [8192, 8303]]。無指定なら全域 */
export function parseUnicodeRange(value: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const part of value.split(',')) {
    const m = /^\s*u\+([0-9a-f?]+)(?:-([0-9a-f]+))?\s*$/i.exec(part);
    if (!m || !m[1]) continue;
    if (m[1].includes('?')) {
      out.push([parseInt(m[1].replace(/\?/g, '0'), 16), parseInt(m[1].replace(/\?/g, 'f'), 16)]);
    } else {
      const a = parseInt(m[1], 16);
      out.push([a, m[2] ? parseInt(m[2], 16) : a]);
    }
  }
  return out.length ? out : [[0, 0x10ffff]];
}

export function coversAny(
  ranges: ReadonlyArray<[number, number]>,
  codes: Iterable<number>,
): boolean {
  for (const c of codes) {
    if (ranges.some(([a, b]) => c >= a && c <= b)) return true;
  }
  return false;
}

/** 要素の下の文字を、描かれる太さごとに集める */
export function collectGlyphs(root: Element): Map<number, Set<number>> {
  const byWeight = new Map<number, Set<number>>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent ?? '';
    if (!text.trim() || !n.parentElement) continue;
    const weight = Number(getComputedStyle(n.parentElement).fontWeight) || 400;
    let set = byWeight.get(weight);
    if (!set) byWeight.set(weight, (set = new Set()));
    for (const ch of text) set.add(ch.codePointAt(0) ?? 0);
  }
  return byWeight;
}

const dataUrlCache = new Map<string, Promise<string>>();

function toDataUrl(url: string): Promise<string> {
  let p = dataUrlCache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${url}`);
        return r.blob();
      })
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error ?? new Error('read failed'));
            reader.readAsDataURL(blob);
          }),
      );
    p.catch(() => dataUrlCache.delete(url));
    dataUrlCache.set(url, p);
  }
  return p;
}

function fontFaceRules(): Array<{ rule: CSSFontFaceRule; base: string }> {
  const out: Array<{ rule: CSSFontFaceRule; base: string }> = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSFontFaceRule) {
        out.push({ rule, base: sheet.href ?? document.baseURI });
      }
    }
  }
  return out;
}

/** 太さの指定（'400' / 'normal' / 'bold' / '100 900'）がその太さを含むか */
function weightMatches(desc: string, weight: number): boolean {
  const named: Record<string, number> = { normal: 400, bold: 700 };
  const parts = desc
    .trim()
    .split(/\s+/)
    .map((p) => named[p] ?? Number(p));
  const [a = 400, b = a] = parts;
  return weight >= a && weight <= b;
}

/** 画像（root の下）の文字と太さに要る @font-face だけを data: URL にして返す */
export async function buildFontEmbedCss(root: Element): Promise<string> {
  const glyphs = collectGlyphs(root);
  const jobs: Array<Promise<string>> = [];
  for (const { rule, base } of fontFaceRules()) {
    const s = rule.style;
    const family = s.getPropertyValue('font-family');
    const weightDesc = s.getPropertyValue('font-weight') || '400';
    const ranges = parseUnicodeRange(s.getPropertyValue('unicode-range'));
    const used = [...glyphs].some(
      ([w, codes]) => weightMatches(weightDesc, w) && coversAny(ranges, codes),
    );
    if (!used) continue;
    // woff2 を優先（どの Chromium でも読める）
    const urls = [...s.getPropertyValue('src').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)]
      .map((m) => m[1] ?? '')
      .filter(Boolean);
    const url = urls.find((u) => u.endsWith('.woff2')) ?? urls[0];
    if (!url) continue;
    const abs = new URL(url, base).href;
    const format = abs.endsWith('.woff2') ? 'woff2' : abs.endsWith('.woff') ? 'woff' : 'truetype';
    jobs.push(
      toDataUrl(abs).then(
        (data) =>
          `@font-face{font-family:${family};font-style:${s.getPropertyValue('font-style') || 'normal'};` +
          `font-weight:${weightDesc};src:url(${data}) format('${format}');` +
          `unicode-range:${s.getPropertyValue('unicode-range') || 'U+0-10FFFF'};}`,
      ),
    );
  }
  return (await Promise.all(jobs)).join('\n');
}
