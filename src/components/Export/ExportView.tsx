import { forwardRef } from 'react';
import { STATUS_LABEL, themeColorVars } from '../../lib/colors';
import { formatMonthDay, formatSlashDate, fromDayNumber, toDayNumber } from '../../lib/date';
import { ZOOM_LABEL, type ExportRow } from '../../lib/exportImage';
import { barGeometry, buildTimeScale, dayCenterX, PX_PER_DAY } from '../../lib/layout';
import type { Zoom } from '../../model/types';
import { MILESTONE_LABEL_OFFSET } from '../Timeline/Milestone';
import band from '../rowBand.module.css';
import styles from './ExportView.module.css';

export interface ExportViewProps {
  workspaceName: string;
  rows: readonly ExportRow[];
  /** 書き出す期間（両端含む、通し日数） */
  days: { start: number; end: number };
  zoom: Zoom;
  today: number;
  /** 右上の「エクスポート YYYY-MM-DD HH:mm」 */
  stamp: string;
}

// 画像の中の印は SVG でなく要素で描く（html-to-image は CSS で付けた SVG の塗りを写さず、黒くなるため）

/** 完了の緑丸チェック */
function DoneMark({ size }: { size: number }) {
  return (
    <span className={styles.doneMark} style={{ width: size, height: size }}>
      <span className={styles.doneCheck} />
    </span>
  );
}

/** 3 本線のグリフ（ツールバーのロゴと同じ形・色） */
function Glyph() {
  return (
    <span className={styles.glyph}>
      <span className={styles.logo1} />
      <span className={styles.logo2} />
      <span className={styles.logo3} />
    </span>
  );
}

/**
 * PNG エクスポートの画像（SPEC A5、デザイン案「エクスポート（PNG）」）。画面外に描いて html-to-image で撮る。
 * 不透明な面だけを使い、ガラス・ぼかし・選択・ホバー・検索の薄さは描かない
 */
export const ExportView = forwardRef<HTMLDivElement, ExportViewProps>(function ExportView(
  { workspaceName, rows, days, zoom, today, stamp },
  ref,
) {
  const ppd = PX_PER_DAY[zoom];
  const scale = buildTimeScale(days, zoom);
  const last = rows[rows.length - 1];
  const bodyHeight = last ? last.top + last.height : 0;
  const todayIn = today >= days.start && today <= days.end;
  const todayX = dayCenterX(today, days.start, ppd);

  return (
    <div ref={ref} className={styles.root}>
      <div className={styles.head}>
        <Glyph />
        <span className={styles.title}>{workspaceName}</span>
        <span className={styles.period}>
          {formatSlashDate(fromDayNumber(days.start))} – {formatSlashDate(fromDayNumber(days.end))}
          {'　'}
          {ZOOM_LABEL[zoom]}
        </span>
        <span className={styles.spacer} />
        <span className={styles.stamp}>エクスポート {stamp}</span>
      </div>

      <div className={styles.card}>
        <div className={styles.tree}>
          <div className={styles.treeHead}>
            <span className={styles.colStatus}>ステータス</span>
            <span className={styles.colName}>テーマ / タスク</span>
            <span className={styles.colDate}>開始</span>
            <span className={styles.colDate}>終了</span>
          </div>
          {rows.map((row) =>
            row.kind === 'theme' ? (
              <div
                key={row.key}
                className={`${styles.treeRow} ${styles.themeRow}`}
                style={{ height: row.height, ...themeColorVars(row.theme.color) }}
              >
                <span className={styles.themeDot} />
                <span className={styles.themeName}>{row.theme.name || '新しいテーマ'}</span>
                <span className={styles.meta}>{row.tasks.length} 件</span>
              </div>
            ) : (
              <div
                key={row.key}
                className={`${styles.treeRow} ${styles.taskRow} ${band[row.task.status] ?? ''}`}
                style={{ height: row.height, ...themeColorVars(row.theme.color) }}
              >
                <span className={`${styles.pill} ${styles[`pill_${row.task.status}`]}`}>
                  <span className={styles.pillDot} />
                  {STATUS_LABEL[row.task.status]}
                </span>
                <span
                  className={`${styles.taskName} ${row.task.status === 'hold' ? styles.muted : ''}`}
                >
                  {row.task.name}
                </span>
                <span className={styles.colDate}>{formatMonthDay(row.task.start)}</span>
                <span className={styles.colDate}>
                  {row.task.kind === 'milestone' ? '—' : formatMonthDay(row.task.end)}
                </span>
              </div>
            ),
          )}
        </div>

        <div className={styles.chart} style={{ width: scale.width }}>
          <div className={styles.scale}>
            {scale.months.map((m) => (
              <span key={m.key} className={styles.month} style={{ left: m.left, width: m.width }}>
                {m.label}
              </span>
            ))}
            {scale.ticks.map((t) => (
              <span
                key={t.key}
                className={`${styles.tick} ${zoom === 'day' ? styles.tickDay : ''} ${t.weekend ? styles.tickWeekend : ''}`}
                style={{ left: t.left, width: t.width }}
              >
                {t.label}
              </span>
            ))}
          </div>
          <div className={styles.body} style={{ height: bodyHeight }}>
            {scale.weekends.map((w) => (
              <div
                key={w.key}
                className={styles.weekend}
                style={{ left: w.left, width: w.width }}
              />
            ))}
            {rows.map((row) => (
              <div
                key={row.key}
                className={`${styles.band} ${row.kind === 'theme' ? styles.bandTheme : `${styles.bandTask} ${band[row.task.status] ?? ''}`}`}
                style={{ top: row.top, height: row.height, ...themeColorVars(row.theme.color) }}
              />
            ))}
            {scale.gridLines.map((g) => (
              <div key={g.key} className={styles.gridLine} style={{ left: g.left }} />
            ))}
            {rows.map((row) => {
              const vars = themeColorVars(row.theme.color);
              if (row.kind === 'theme') {
                if (!row.span) return null;
                const g = barGeometry(row.span.start, row.span.end, days.start, ppd);
                return (
                  <div
                    key={row.key}
                    className={styles.summary}
                    style={{ left: g.x, width: g.width, top: row.top + 15, ...vars }}
                  />
                );
              }
              const t = row.task;
              const s = toDayNumber(t.start);
              const e = toDayNumber(t.end);
              const visible = e >= days.start && s <= days.end;
              const g = barGeometry(s, e, days.start, ppd);
              const cx = dayCenterX(s, days.start, ppd);
              const labelX = !visible
                ? 4
                : t.kind === 'milestone'
                  ? cx + MILESTONE_LABEL_OFFSET
                  : g.x + g.width + 8;
              return (
                <div key={row.key}>
                  {visible &&
                    (t.kind === 'milestone' ? (
                      <div
                        className={`${styles.milestone} ${styles[t.status]}`}
                        style={{ left: cx - 7, top: row.top + 9, ...vars }}
                      />
                    ) : (
                      <div
                        className={`${styles.bar} ${styles[t.status]}`}
                        style={{ left: g.x, width: g.width, top: row.top + 6, ...vars }}
                      />
                    ))}
                  <div className={styles.label} style={{ left: labelX, top: row.top + 8 }}>
                    {t.status === 'done' && <DoneMark size={14} />}
                    <span className={t.status === 'hold' ? styles.muted : undefined}>{t.name}</span>
                    {t.status === 'hold' && <span className={styles.holdChip}>保留</span>}
                  </div>
                </div>
              );
            })}
            {todayIn && (
              <>
                <div className={styles.todayLine} style={{ left: todayX }} />
                <span className={styles.todayChip} style={{ left: todayX }}>
                  今日 {formatMonthDay(fromDayNumber(today))}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.swatchTodo}`} />
          未着手
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.swatchDoing}`} />
          進行中
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.swatchHold}`} />
          保留
        </span>
        <span className={styles.legendItem}>
          <DoneMark size={12} />
          完了
        </span>
        <span className={styles.spacer} />
        <span>Research Gantt</span>
      </div>
    </div>
  );
});
