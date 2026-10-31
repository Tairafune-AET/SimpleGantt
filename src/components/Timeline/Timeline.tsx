import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
  type UIEvent,
} from 'react';
import { formatMonthDay, fromDayNumber, toDayNumber } from '../../lib/date';
import { easeStandard } from '../../lib/easing';
import { buildTimeScale, dayCenterX, extendRange, PX_PER_DAY, type Row } from '../../lib/layout';
import { draggedDates, snapDays, useBarDrag, type DragState } from '../../hooks/useBarDrag';
import { usePan } from '../../hooks/usePan';
import type { Task, Zoom } from '../../model/types';
import { useUiStore } from '../../store/useUiStore';
import { Bar } from './Bar';
import { Milestone } from './Milestone';
import { RowBands } from './RowBands';
import { SummaryBar } from './SummaryBar';
import { TimeScale } from './TimeScale';
import { TodayLine } from './TodayLine';
import styles from './Timeline.module.css';

/** ズーム切替の動きの長さ。Timeline.module.css の .morphing と揃える */
const ZOOM_MORPH_MS = 320;

interface Props {
  ready: boolean;
  rows: readonly Row[];
  bodyHeight: number;
  range: { start: number; end: number };
  zoom: Zoom;
  today: number;
  scrollRef: RefObject<HTMLDivElement>;
  onScroll: (e: UIEvent<HTMLDivElement>) => void;
  /** 検索で一致したか。null なら絞り込みなし */
  matcher: ((task: Task) => boolean) | null;
}

type Range = { start: number; end: number };

/** ドラッグ中のバーが範囲の外へ出たら、その分だけ範囲を広げる（範囲外まで伸ばせる。ユーザー指定） */
function rangeWithDrag(
  range: Range,
  rows: readonly Row[],
  drag: DragState | null,
  ppd: number,
): Range {
  if (!drag) return range;
  const tasks = rows.flatMap((r) =>
    r.kind === 'task' && drag.ids.includes(r.task.id) ? [r.task] : [],
  );
  const grabbed = tasks.find((t) => t.id === drag.id);
  if (!grabbed) return range;
  const k = snapDays(grabbed, drag.edge, drag.dx, ppd);
  let out = range;
  for (const t of tasks) {
    const d = draggedDates(t, drag.edge, k);
    out = extendRange(out, toDayNumber(d.start), toDayNumber(d.end));
  }
  return out.start === range.start && out.end === range.end ? range : out;
}

export function Timeline({
  ready,
  rows,
  bodyHeight,
  range: dataRange,
  zoom,
  today,
  scrollRef,
  onScroll,
  matcher,
}: Props) {
  const ppd = PX_PER_DAY[zoom];
  const selection = useUiStore((s) => s.selection);
  const animIds = useUiStore((s) => s.animIds);
  const rangeStart = useRef(dataRange.start);
  const { drag, handlers } = useBarDrag(ppd, scrollRef, rangeStart);
  const range = useMemo(
    () => rangeWithDrag(dataRange, rows, drag, ppd),
    [dataRange, rows, drag, ppd],
  );
  const pan = usePan();
  const scale = useMemo(() => buildTimeScale(range, zoom), [range, zoom]);
  const todayX = dayCenterX(today, range.start, ppd);

  // ズーム切替の動き。バー・目盛り・今日線などの left / width を CSS で補間し、
  // 同じ曲線・同じ時間でスクロール位置も動かす。画面上の位置が旧→新へまっすぐ移るので、
  // 横スクロールできない月・四半期でも日・週と同じように滑らかに切り替わる。
  // 動いている間は内容の幅を旧・新の大きい方に保ち、スクロール位置が途中で切り詰められないようにする
  const displayedWidth = useRef(scale.width);
  const [morph, setMorph] = useState<{ zoom: Zoom; fromWidth: number | null }>({
    zoom,
    fromWidth: null,
  });
  if (morph.zoom !== zoom) {
    setMorph({
      zoom,
      fromWidth: ready ? displayedWidth.current : null,
    });
  }
  const morphing = morph.fromWidth !== null;
  const width = morphing ? Math.max(morph.fromWidth ?? 0, scale.width) : scale.width;
  useLayoutEffect(() => {
    displayedWidth.current = width;
  }, [width]);

  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // 起動時は今日線が表示幅の左 1/3 に来るよう即座にスクロールし、ズーム変更時は同じ位置へ動かす。
  // 範囲の開始が前に広がったら、その分だけずらして見えている位置を保つ（SPEC 6 章）
  const prev = useRef<{ zoom: Zoom; rangeStart: number } | null>(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !ready) return;
    const maxScroll = Math.max(0, scale.width - el.clientWidth);
    const target = Math.min(maxScroll, Math.max(0, todayX - el.clientWidth / 3));
    const last = prev.current;
    if (!last) {
      el.scrollLeft = target;
    } else if (last.zoom !== zoom) {
      cancelAnimationFrame(raf.current);
      if (!morphing) {
        el.scrollLeft = target;
      } else {
        const from = el.scrollLeft;
        const t0 = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - t0) / ZOOM_MORPH_MS);
          el.scrollLeft = from + (target - from) * easeStandard(t);
          if (t < 1) raf.current = requestAnimationFrame(step);
          else setMorph((m) => ({ ...m, fromWidth: null }));
        };
        raf.current = requestAnimationFrame(step);
      }
    } else if (last.rangeStart !== range.start) {
      el.scrollLeft += Math.round((last.rangeStart - range.start) * ppd);
    }
    prev.current = { zoom, rangeStart: range.start };
    // morphing はズーム切替と同じ描画で決まるので依存に入れない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, zoom, range.start, ppd, todayX, scale.width, scrollRef]);
  // ドラッグの移動量の計算に使う（上でスクロール位置をずらした後に更新する）
  useLayoutEffect(() => {
    rangeStart.current = range.start;
  }, [range.start]);

  return (
    <div ref={scrollRef} className={`scroll ${styles.scroll}`} onScroll={onScroll} {...pan}>
      <div className={`${styles.content} ${morphing ? styles.morphing : ''}`} style={{ width }}>
        <TimeScale scale={scale} zoom={zoom} />
        <div className={styles.body} style={{ minHeight: bodyHeight }}>
          <RowBands rows={rows} scale={scale} selection={selection} />
          {rows.map((row) => {
            if (row.kind === 'theme') {
              return (
                <SummaryBar
                  key={row.key}
                  row={row}
                  rangeStart={range.start}
                  ppd={ppd}
                  animated={row.tasks.some((t) => animIds.includes(t.id))}
                />
              );
            }
            if (row.kind === 'task') {
              const props = {
                row,
                rangeStart: range.start,
                ppd,
                drag,
                handlers,
                selected: selection.includes(row.task.id),
                animated: animIds.includes(row.task.id),
                dimmed: matcher !== null && !matcher(row.task),
              };
              return row.task.kind === 'milestone' ? (
                <Milestone key={row.key} {...props} />
              ) : (
                <Bar key={row.key} {...props} />
              );
            }
            return null;
          })}
          {ready && <TodayLine x={todayX} label={formatMonthDay(fromDayNumber(today))} />}
        </div>
      </div>
    </div>
  );
}
