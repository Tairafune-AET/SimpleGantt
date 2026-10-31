// CSS の cubic-bezier() と同じ曲線を JS で評価する。
// スクロールを CSS の遷移と同じ曲線・同じ時間で動かし、両者をずれなく重ねるために使う。

export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const bx = (s: number) => 3 * x1 * s * (1 - s) ** 2 + 3 * x2 * s ** 2 * (1 - s) + s ** 3;
  const by = (s: number) => 3 * y1 * s * (1 - s) ** 2 + 3 * y2 * s ** 2 * (1 - s) + s ** 3;
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    // x(s) は単調増加なので二分法で s を求める
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (bx(mid) < t) lo = mid;
      else hi = mid;
    }
    return by((lo + hi) / 2);
  };
}

/** 標準のイージング E = cubic-bezier(.2,.8,.2,1)（SPEC 10 章） */
export const easeStandard = cubicBezier(0.2, 0.8, 0.2, 1);
