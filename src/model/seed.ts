import { DEFAULT_WORKSPACE_NAME, SCHEMA_VERSION, type GanttFile, type Task } from './types';

// 初期データ（SPEC 3 章）。日付はプロトタイプと同じ仮置きで、ユーザーが直す前提

const SEED_TASKS: ReadonlyArray<Pick<Task, 'name' | 'kind' | 'start' | 'end' | 'status'>> = [
  {
    name: 'PPM 先行研究サーベイ',
    kind: 'task',
    start: '2026-09-13',
    end: '2026-10-08',
    status: 'done',
  },
  {
    name: 'Kory 再現 geometry nominal 案',
    kind: 'task',
    start: '2026-10-02',
    end: '2026-10-16',
    status: 'done',
  },
  {
    name: 'Kory 再現 CST モデル構築・磁場確認',
    kind: 'task',
    start: '2026-10-19',
    end: '2026-11-13',
    status: 'doing',
  },
  {
    name: '理想（軸対称）PPM モデル',
    kind: 'task',
    start: '2026-11-02',
    end: '2026-11-20',
    status: 'todo',
  },
  {
    name: 'テストビーム条件決定',
    kind: 'task',
    start: '2026-11-09',
    end: '2026-11-20',
    status: 'hold',
  },
  {
    name: '磁場差分評価（ε = B⊥/B_pk）',
    kind: 'task',
    start: '2026-11-23',
    end: '2026-12-04',
    status: 'todo',
  },
  {
    name: '透過率・中心軌道偏差の評価',
    kind: 'task',
    start: '2026-12-07',
    end: '2026-12-23',
    status: 'todo',
  },
  {
    name: '影響の有無を判定',
    kind: 'milestone',
    start: '2026-12-24',
    end: '2026-12-24',
    status: 'todo',
  },
];

export function createSeed(
  nowIso: string,
  newId: () => string = () => crypto.randomUUID(),
): GanttFile {
  const themeId = newId();
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    workspace: { name: DEFAULT_WORKSPACE_NAME, createdAt: nowIso, updatedAt: nowIso },
    themes: [
      {
        id: themeId,
        name: '研究テーマ1：3次元磁界分布が TWT 特性に及ぼす影響',
        color: 'c4',
        order: 0,
        collapsed: false,
      },
    ],
    tasks: SEED_TASKS.map((t, i) => ({ id: newId(), themeId, ...t, order: i })),
    settings: { appearance: 'system', zoom: 'week' },
  };
}
