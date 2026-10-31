// 日付は 'YYYY-MM-DD' 文字列で持ち、計算は 1970-01-01 からの通し日数（整数）で行う（SPEC 3 章・12 章）。
// Date のローカル時刻演算や toISOString() は使わない。暦の変換は H. Hinnant の days_from_civil を使う。

export type ISODate = string;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  if (m === 2) return isLeapYear(y) ? 29 : 28;
  return m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31;
}

/** 年月日 → 通し日数 */
export function daysFromCivil(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m > 2 ? m - 3 : m + 9) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** 通し日数 → [年, 月, 日] */
export function civilFromDays(n: number): [number, number, number] {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  const y = yoe + era * 400 + (m <= 2 ? 1 : 0);
  return [y, m, d];
}

export function isValidISODate(s: string): boolean {
  const m = ISO_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

export function toDayNumber(iso: ISODate): number {
  const m = ISO_RE.exec(iso);
  if (!m) throw new Error(`不正な日付: ${iso}`);
  return daysFromCivil(Number(m[1]), Number(m[2]), Number(m[3]));
}

export function fromDayNumber(n: number): ISODate {
  const [y, m, d] = civilFromDays(n);
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function addDays(iso: ISODate, days: number): ISODate {
  return fromDayNumber(toDayNumber(iso) + days);
}

/** 両端を含む日数 */
export function spanDays(start: ISODate, end: ISODate): number {
  return toDayNumber(end) - toDayNumber(start) + 1;
}

/** 0 = 日曜 … 6 = 土曜。1970-01-01 は木曜 */
export function dayOfWeek(n: number): number {
  return (((n + 4) % 7) + 7) % 7;
}

/** 「今日」は端末のローカルの年月日だけを取り出して通し日数にする */
export function todayDayNumber(now: Date = new Date()): number {
  return daysFromCivil(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function todayISO(now: Date = new Date()): ISODate {
  return fromDayNumber(todayDayNumber(now));
}

/** 'YYYY/MM/DD'（エクスポート画像の期間、SPEC A5） */
export function formatSlashDate(iso: ISODate): string {
  return iso.replace(/-/g, '/');
}

/** 端末のローカル時刻の 'YYYY-MM-DD HH:mm'（エクスポート画像の右上、SPEC A5） */
export function formatLocalStamp(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${todayISO(now)} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

/** 'M/D'（先頭ゼロなし） */
export function formatMonthDay(iso: ISODate): string {
  const [, m, d] = civilFromDays(toDayNumber(iso));
  return `${m}/${d}`;
}
