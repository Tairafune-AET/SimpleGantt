import { toBlob } from 'html-to-image';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ExportView, type ExportViewProps } from '../components/Export/ExportView';
import { formatLocalStamp, fromDayNumber } from '../lib/date';
import { buildFontEmbedCss } from '../lib/exportFonts';
import { defaultFileName, exportDays, exportRows, fitPixelRatio } from '../lib/exportImage';
import { PX_PER_DAY } from '../lib/layout';
import type { Zoom } from '../model/types';
import type { GanttDoc } from '../store/useGanttStore';
import { useUiStore } from '../store/useUiStore';

interface Options {
  doc: GanttDoc | null;
  /** タイムラインの表示範囲（通し日数） */
  range: { start: number; end: number };
  zoom: Zoom;
  today: number;
  timelineRef: RefObject<HTMLDivElement>;
}

/**
 * PNG エクスポート（SPEC A5）。ツールバーのボタンと Ctrl+Shift+E が useUiStore.requestExport を呼ぶと、
 * そのときの表示期間と行で画像を画面外に描き、html-to-image で PNG にして main の保存ダイアログへ渡す。
 * 描いている間だけ画面外の要素を返すので、App はそれを置くだけ
 */
export function useExportImage({ doc, range, zoom, today, timelineRef }: Options): ReactNode {
  const request = useUiStore((s) => s.exportRequest);
  const [job, setJob] = useState<ExportViewProps | null>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const handled = useRef(request);

  // 押されたら、その瞬間の表示期間・行・ズームで画像の中身を決める
  useEffect(() => {
    if (request === handled.current) return;
    handled.current = request;
    const ui = useUiStore.getState();
    const el = timelineRef.current;
    if (ui.exporting || !doc || doc.tasks.length === 0 || !el) return;
    ui.setExporting(true);
    setJob({
      workspaceName: doc.workspace.name,
      rows: exportRows(doc.themes, doc.tasks),
      days: exportDays(range, PX_PER_DAY[zoom], el.scrollLeft, el.clientWidth),
      zoom,
      today,
      stamp: formatLocalStamp(new Date()),
    });
  }, [request, doc, range, zoom, today, timelineRef]);

  // 描けたら撮って保存する
  useEffect(() => {
    if (!job) return;
    let cancelled = false;
    const ui = useUiStore.getState();
    void (async () => {
      try {
        await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => r(null)));
        const node = viewRef.current;
        if (!node || cancelled) return;
        const width = node.offsetWidth;
        const height = node.offsetHeight;
        const ratio = fitPixelRatio(width, height);
        if (ratio === null) {
          ui.showToast('画像が大きすぎます。表示期間か行数を減らしてください', { kind: 'none' });
          return;
        }
        const fontEmbedCSS = await buildFontEmbedCss(node);
        const blob = await toBlob(node, {
          pixelRatio: ratio,
          width,
          height,
          fontEmbedCSS,
          skipAutoScale: true,
        });
        if (cancelled) return;
        if (!blob) throw new Error('画像を作れませんでした');
        const png = new Uint8Array(await blob.arrayBuffer());
        const name = defaultFileName(
          job.workspaceName,
          fromDayNumber(job.days.start),
          fromDayNumber(job.days.end),
        );
        const saved = await window.gantt?.exportPng(png, name);
        if (!saved) return;
        const w = Math.round(width * ratio);
        const h = Math.round(height * ratio);
        ui.showToast(`画像を保存しました（PNG・${w} × ${h} px）`, {
          kind: 'reveal',
          path: saved.path,
        });
      } catch (e) {
        console.error('[export]', e);
        ui.showToast('画像を書き出せませんでした', { kind: 'none' });
      } finally {
        if (!cancelled) {
          setJob(null);
          ui.setExporting(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      ui.setExporting(false);
    };
  }, [job]);

  if (!job) return null;
  return createPortal(
    // 画面外に置く。撮るのは中の ExportView だけなので、この位置は画像に入らない
    <div aria-hidden="true" style={{ position: 'fixed', left: -100000, top: 0 }}>
      <ExportView ref={viewRef} {...job} />
    </div>,
    document.body,
  );
}
