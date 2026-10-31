import { useEffect, useState } from 'react';
import { todayDayNumber } from '../lib/date';

const CHECK_INTERVAL_MS = 30_000;

/**
 * 端末のローカル日付での「今日」（通し日数）。0 時をまたいだら再計算する（SPEC 6 章）。
 * スリープ明けでも追従するよう、時刻指定のタイマーではなく定期確認とフォーカス復帰で見る
 */
export function useToday(): number {
  const [today, setToday] = useState(() => todayDayNumber());

  useEffect(() => {
    const check = () => setToday(todayDayNumber());
    const id = window.setInterval(check, CHECK_INTERVAL_MS);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  return today;
}
