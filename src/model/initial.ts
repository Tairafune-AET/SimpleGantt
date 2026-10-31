import { SCHEMA_VERSION, type GanttFile } from './types';

// 初回起動（gantt.json が無いとき）に作るデータ（SPEC A3）。サンプルのテーマやタスクは入れない

export const INITIAL_WORKSPACE_NAME = 'Workspace1';

export function createInitialFile(nowIso: string): GanttFile {
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: 1,
    workspace: { name: INITIAL_WORKSPACE_NAME, createdAt: nowIso, updatedAt: nowIso },
    themes: [],
    tasks: [],
    settings: { appearance: 'system', zoom: 'week' },
  };
}
