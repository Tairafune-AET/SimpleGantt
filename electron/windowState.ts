// ウィンドウの位置・サイズ・最大化状態（SPEC A1）。window-state.json に保存して次回復元する。
// 画面構成が変わって保存位置がどの画面にも入らなくなったときは、初期の大きさで中央に開く。
// 中央に開くときは、主画面の作業領域に入らない大きさを作業領域まで縮める（最小 1024 × 700 は守る。DECISIONS.md）。

export const DEFAULT_SIZE = { width: 1440, height: 900 } as const;
export const MIN_SIZE = { width: 1024, height: 700 } as const;
/** 保存位置がこれ以上どこかの画面の作業領域に重なっていれば、そのまま使う */
const VISIBLE_MIN = { width: 120, height: 60 } as const;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowState {
  /** 位置。無ければ中央に置く */
  x?: number;
  y?: number;
  width: number;
  height: number;
  maximized: boolean;
}

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function overlap(a: Rect, b: Rect): { width: number; height: number } {
  return {
    width: Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
    height: Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
  };
}

/** 作業領域に入るよう縮める。ただし最小の大きさより小さくはしない */
function fitTo(size: { width: number; height: number }, area: Rect) {
  return {
    width: Math.max(MIN_SIZE.width, Math.min(size.width, area.width)),
    height: Math.max(MIN_SIZE.height, Math.min(size.height, area.height)),
  };
}

/**
 * 保存された内容（壊れていてもよい）と、いまの画面の作業領域から、開くときの状態を決める。
 * primary は主画面の作業領域（中央に開くときの基準）
 */
export function resolveWindowState(
  saved: unknown,
  workAreas: readonly Rect[],
  primary: Rect,
): WindowState {
  const fallback: WindowState = { ...fitTo(DEFAULT_SIZE, primary), maximized: false };
  if (typeof saved !== 'object' || saved === null) return fallback;
  const s = saved as Record<string, unknown>;
  if (!isNum(s.x) || !isNum(s.y) || !isNum(s.width) || !isNum(s.height)) return fallback;
  const rect: Rect = {
    x: Math.round(s.x),
    y: Math.round(s.y),
    width: Math.max(MIN_SIZE.width, Math.round(s.width)),
    height: Math.max(MIN_SIZE.height, Math.round(s.height)),
  };
  const visible = workAreas.some((area) => {
    const o = overlap(rect, area);
    return o.width >= VISIBLE_MIN.width && o.height >= VISIBLE_MIN.height;
  });
  const maximized = s.maximized === true;
  // 位置が画面外なら大きさと最大化だけ引き継いで中央に開く
  return visible ? { ...rect, maximized } : { ...fitTo(rect, primary), maximized };
}
