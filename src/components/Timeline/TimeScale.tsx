import type { TimeScale as TimeScaleData } from '../../lib/layout';
import type { Zoom } from '../../model/types';
import styles from './Timeline.module.css';

const TICK_CLASS: Record<Zoom, string | undefined> = {
  day: styles.tickDay,
  week: styles.tickWeek,
  month: styles.tickMonth,
  quarter: styles.tickQuarter,
};

interface Props {
  scale: TimeScaleData;
  zoom: Zoom;
}

/** 時間軸ヘッダ（上段 = 月、下段 = ズームごとの目盛り） */
export function TimeScale({ scale, zoom }: Props) {
  return (
    <div className={styles.scale}>
      {scale.months.map((m) => (
        <div key={m.key} className={styles.month} style={{ left: m.left, width: m.width }}>
          {m.label}
        </div>
      ))}
      {scale.ticks.map((t) => (
        <div
          key={t.key}
          className={[styles.tick, TICK_CLASS[zoom], t.weekend && styles.tickWeekend]
            .filter(Boolean)
            .join(' ')}
          style={{ left: t.left, width: t.width }}
        >
          {t.label}
        </div>
      ))}
    </div>
  );
}
