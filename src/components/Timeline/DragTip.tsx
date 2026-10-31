import styles from './Timeline.module.css';

/**
 * ドラッグ中にバーの上に出す「10/19 → 11/13・26日」（吸着後の日付）。
 * 毎フレーム動くので backdrop-filter を掛けない不透明な面にする（SPEC 12 章のガラス面 4 枚以内）
 */
export function DragTip({ text, left, top }: { text: string; left: number; top: number }) {
  return (
    <div className={`${styles.dragTip} anim-fade-in`} style={{ left, top }}>
      {text}
    </div>
  );
}
