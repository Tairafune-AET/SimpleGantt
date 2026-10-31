import { parseGanttFile } from './schema';
import { DEFAULT_WORKSPACE_NAME, SCHEMA_VERSION, THEME_COLOR_CYCLE, type GanttFile } from './types';

// 旧形式の読み替え（SPEC 3 章）。v0.1 形式（schemaVersion 1）は progress と dependencies を捨て、
// status の blocked を hold に読み替える。足りないフィールドは既定値で補う。

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function arr(v: unknown): Obj[] {
  return Array.isArray(v) ? v.filter(isObj) : [];
}

export interface MigrateResult {
  file: GanttFile;
  migrated: boolean;
}

export function migrate(raw: unknown, nowIso: string): MigrateResult {
  if (!isObj(raw)) throw new Error('データが JSON オブジェクトではありません');
  const version = raw.schemaVersion;
  if (version === SCHEMA_VERSION) return { file: parseGanttFile(raw), migrated: false };
  if (version !== 1) throw new Error(`未対応の schemaVersion: ${String(version)}`);
  return { file: parseGanttFile(fromV1(raw, nowIso)), migrated: true };
}

function fromV1(raw: Obj, nowIso: string): Obj {
  const ws = isObj(raw.workspace) ? raw.workspace : {};
  const settings = isObj(raw.settings) ? raw.settings : {};
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: typeof raw.revision === 'number' ? raw.revision : 0,
    workspace: {
      name: typeof ws.name === 'string' ? ws.name : DEFAULT_WORKSPACE_NAME,
      createdAt: typeof ws.createdAt === 'string' ? ws.createdAt : nowIso,
      updatedAt: typeof ws.updatedAt === 'string' ? ws.updatedAt : nowIso,
    },
    themes: arr(raw.themes).map((th, i) => ({
      id: th.id,
      name: th.name,
      color: th.color ?? THEME_COLOR_CYCLE[i % THEME_COLOR_CYCLE.length],
      order: typeof th.order === 'number' ? th.order : i,
      collapsed: typeof th.collapsed === 'boolean' ? th.collapsed : false,
    })),
    tasks: arr(raw.tasks).map((t, i) => {
      // progress・dependencies などの旧フィールドはここで落とす
      const out: Obj = {
        id: t.id,
        themeId: t.themeId,
        name: t.name,
        kind: t.kind ?? 'task',
        start: t.start,
        end: t.end,
        status: t.status === 'blocked' ? 'hold' : t.status,
        order: typeof t.order === 'number' ? t.order : i,
      };
      if (typeof t.notes === 'string') out.notes = t.notes;
      return out;
    }),
    settings: {
      appearance: settings.appearance ?? 'system',
      zoom: settings.zoom ?? 'week',
    },
  };
}
