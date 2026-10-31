import styles from './Timeline.module.css';

interface Props {
  x: number;
  label: string;
}

/** 今日線。普段は半透明で日付を出さず、線にカーソルが重なったときだけ「今日 M/D」を出す */
export function TodayLine({ x, label }: Props) {
  return (
    <div className={styles.today} style={{ left: x }}>
      <div className={styles.todayLine} aria-hidden="true" />
      <div className={styles.todayChip}>今日 {label}</div>
    </div>
  );
}
