import { useEffect, useMemo, useState } from 'react';
import { Background } from './components/Background';
import { BulkBar } from './components/Overlays/BulkBar';
import { ConflictToast } from './components/Overlays/ConflictToast';
import { StatusMenu } from './components/Overlays/StatusMenu';
import { TaskSheet } from './components/Overlays/TaskSheet';
import { Toast } from './components/Overlays/Toast';
import { GlassPanel } from './components/glass/GlassPanel';
import { Timeline } from './components/Timeline/Timeline';
import { Toolbar } from './components/Toolbar/Toolbar';
import { EmptyState } from './components/Tree/EmptyState';
import { Tree } from './components/Tree/Tree';
import { useExportImage } from './hooks/useExportImage';
import { useGlobalKeys } from './hooks/useGlobalKeys';
import { useRowWindow } from './hooks/useRowWindow';
import { useScrollSync } from './hooks/useScrollSync';
import { useToday } from './hooks/useToday';
import {
  applyTheme,
  cacheAppearance,
  readCachedAppearance,
  resolveTheme,
  systemPrefersDark,
  watchSystemTheme,
  type Appearance,
} from './lib/appearance';
import { BODY_PADDING_BOTTOM, buildRows, rowsHeight, visibleRange } from './lib/layout';
import { retrySave, startPersistence } from './lib/persistence';
import { makeMatcher } from './lib/search';
import { addTaskFromToolbar, addTheme, exportImage } from './store/commands';
import { useGanttStore } from './store/useGanttStore';
import { useUiStore } from './store/useUiStore';
import styles from './App.module.css';

export function App() {
  const status = useGanttStore((s) => s.status);
  const loadError = useGanttStore((s) => s.loadError);
  const doc = useGanttStore((s) => s.doc);
  const saveState = useGanttStore((s) => s.saveState);
  const saveError = useGanttStore((s) => s.saveError);
  const { renameWorkspace, setAppearance, setZoom, setThemeCollapsed } = useGanttStore.getState();

  const workspaceName = doc?.workspace.name ?? '';
  const zoom = doc?.settings.zoom ?? 'week';

  // 読込前はキャッシュの外観で描き、読込後は settings.appearance を正とする
  const [cachedAppearance, setCachedAppearance] = useState<Appearance>(readCachedAppearance);
  const appearance = doc?.settings.appearance ?? cachedAppearance;
  const [systemDark, setSystemDark] = useState(systemPrefersDark);
  const query = useUiStore((s) => s.query);
  const matcher = useMemo(() => makeMatcher(query), [query]);
  const theme = resolveTheme(appearance, systemDark);
  const today = useToday();

  useEffect(() => startPersistence(), []);
  useGlobalKeys();
  useEffect(() => watchSystemTheme(setSystemDark), []);
  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => cacheAppearance(appearance), [appearance]);
  useEffect(() => {
    // ウィンドウのタイトルは「Research Gantt — ＜ワークスペース名＞」（SPEC A1）
    document.title = workspaceName ? `Research Gantt — ${workspaceName}` : 'Research Gantt';
  }, [workspaceName]);

  const rows = useMemo(() => (doc ? buildRows(doc.themes, doc.tasks) : []), [doc]);
  const bodyHeight = rowsHeight(rows) + BODY_PADDING_BOTTOM;
  // 範囲の値が変わらない限り同じオブジェクトを使い、時間軸の再計算を避ける
  const { start: rangeStart, end: rangeEnd } = visibleRange(doc?.tasks ?? [], today);
  const range = useMemo(() => ({ start: rangeStart, end: rangeEnd }), [rangeStart, rangeEnd]);

  // ツリーとタイムラインの縦スクロールを双方向に同期する
  const {
    treeRef: treeScroll,
    timelineRef: timelineScroll,
    onTreeScroll,
    onTimelineScroll,
    hScrollbar,
  } = useScrollSync();
  const editingId = useUiStore((s) => s.editingId);
  const windowRows = useRowWindow(rows, timelineScroll, editingId);
  const exporting = useUiStore((s) => s.exporting);
  const exportView = useExportImage({ doc, range, zoom, today, timelineRef: timelineScroll });

  // ＋ テーマ: 末尾に追加して名前を編集状態で開き、ツリーを末尾まで滑らかにスクロールする
  const onAddTheme = () => {
    if (!addTheme()) return;
    requestAnimationFrame(() => {
      const el = treeScroll.current;
      if (!el) return;
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    });
  };

  const changeAppearance = (next: Appearance) => {
    if (status === 'ready') setAppearance(next);
    else setCachedAppearance(next);
  };

  return (
    <>
      <Background />
      <div className={styles.shell}>
        <Toolbar
          workspaceName={workspaceName}
          editable={status === 'ready'}
          onRenameWorkspace={renameWorkspace}
          zoom={zoom}
          onZoomChange={setZoom}
          query={query}
          onQueryChange={useUiStore.getState().setQuery}
          theme={theme}
          onAppearanceChange={changeAppearance}
          saveState={saveState}
          saveError={saveError}
          onRetrySave={retrySave}
          onAddTheme={onAddTheme}
          onAddTask={addTaskFromToolbar}
          canAddTask={(doc?.themes.length ?? 0) > 0}
          canExport={status === 'ready' && (doc?.tasks.length ?? 0) > 0}
          exporting={exporting}
          onExport={exportImage}
        />
        <div className={styles.panes}>
          <GlassPanel
            as="section"
            aria-label="テーマとタスク"
            gloss={30}
            className={styles.treePane}
          >
            <Tree
              rows={rows}
              windowRows={windowRows}
              bodyHeight={bodyHeight}
              scrollRef={treeScroll}
              onScroll={onTreeScroll}
              extraBottom={hScrollbar}
              onToggleCollapse={setThemeCollapsed}
              matcher={matcher}
              notice={
                status === 'ready' && doc?.themes.length === 0 ? (
                  <EmptyState onCreateTheme={onAddTheme} />
                ) : (
                  status === 'error' && (
                    <p className={styles.notice} role="alert">
                      データを読み込めませんでした。
                      <br />
                      {loadError}
                    </p>
                  )
                )
              }
            />
          </GlassPanel>
          <GlassPanel as="section" aria-label="タイムライン" className={styles.timelinePane}>
            <Timeline
              ready={status === 'ready'}
              rows={windowRows}
              bodyHeight={bodyHeight}
              range={range}
              zoom={zoom}
              today={today}
              scrollRef={timelineScroll}
              onScroll={onTimelineScroll}
              matcher={matcher}
            />
          </GlassPanel>
        </div>
      </div>
      <TaskSheet />
      <BulkBar />
      <Toast />
      {exportView}
      <ConflictToast />
      <StatusMenu />
    </>
  );
}
