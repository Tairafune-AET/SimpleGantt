import type { Task } from '../model/types';

// 検索（SPEC 5 章）。タスク名と notes を部分一致で照合し、大文字小文字・全角半角を区別しない

export function normalizeForSearch(text: string): string {
  return text.normalize('NFKC').toLowerCase();
}

/** 空の検索語なら null（絞り込みなし） */
export function makeMatcher(query: string): ((task: Task) => boolean) | null {
  const q = normalizeForSearch(query.trim());
  if (!q) return null;
  return (task) =>
    normalizeForSearch(task.name).includes(q) || normalizeForSearch(task.notes ?? '').includes(q);
}
