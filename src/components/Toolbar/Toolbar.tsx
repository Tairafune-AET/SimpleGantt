import type { Appearance, ResolvedTheme } from '../../lib/appearance';
import type { Zoom } from '../../model/types';
import type { SaveState } from '../../store/useGanttStore';
import { GlassButton } from '../glass/GlassButton';
import { GlassPanel } from '../glass/GlassPanel';
import { AddKindSwitch } from './AddKindSwitch';
import { ExportButton } from './ExportButton';
import { SaveStatus } from './SaveStatus';
import { Search } from './Search';
import { ThemeToggle } from './ThemeToggle';
import { WorkspaceName } from './WorkspaceName';
import { ZoomSwitch } from './ZoomSwitch';
import styles from './Toolbar.module.css';

interface Props {
  workspaceName: string;
  /** データを読み込み済みで編集できる */
  editable: boolean;
  onRenameWorkspace: (name: string) => void;
  zoom: Zoom;
  onZoomChange: (zoom: Zoom) => void;
  query: string;
  onQueryChange: (query: string) => void;
  theme: ResolvedTheme;
  onAppearanceChange: (appearance: Appearance) => void;
  saveState: SaveState;
  saveError: string | null;
  onRetrySave: () => void;
  onAddTheme?: () => void;
  onAddTask?: () => void;
  /** テーマが 0 件の間は「＋ タスク」を使えない（SPEC A3） */
  canAddTask: boolean;
  /** タスクが 0 件の間は「エクスポート」を使えない（SPEC A3） */
  canExport: boolean;
  exporting: boolean;
  onExport: () => void;
}

export function Toolbar(props: Props) {
  return (
    <GlassPanel as="header" gloss={45} className={styles.toolbar}>
      <div className={styles.brand}>
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
          <rect className={styles.logo1} x="3" y="6" width="14" height="4" rx="2" />
          <rect className={styles.logo2} x="8" y="12" width="15" height="4" rx="2" />
          <rect className={styles.logo3} x="5" y="18" width="10" height="4" rx="2" />
        </svg>
        <div className={styles.brandText}>
          <WorkspaceName
            name={props.workspaceName}
            onCommit={props.onRenameWorkspace}
            disabled={!props.editable}
          />
          <span className={styles.subtitle}>Research Gantt</span>
        </div>
      </div>
      <div className={styles.divider} aria-hidden="true" />
      <GlassButton variant="accent" onClick={props.onAddTheme}>
        ＋ テーマ
      </GlassButton>
      <AddKindSwitch onAdd={props.onAddTask} canAdd={props.canAddTask} />
      <ZoomSwitch value={props.zoom} onChange={props.onZoomChange} />
      <div className={styles.spacer} />
      <Search value={props.query} onChange={props.onQueryChange} />
      <ExportButton
        canExport={props.canExport}
        exporting={props.exporting}
        onExport={props.onExport}
      />
      <ThemeToggle theme={props.theme} onChange={props.onAppearanceChange} />
      <SaveStatus state={props.saveState} error={props.saveError} onRetry={props.onRetrySave} />
    </GlassPanel>
  );
}
