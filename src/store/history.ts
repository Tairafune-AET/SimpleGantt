import type { Patch } from 'immer';

// Undo / Redo の履歴（SPEC 7 章）。immer のパッチを 1 操作 1 エントリで積み、最大 100 件

export interface HistoryEntry {
  patches: Patch[];
  inverse: Patch[];
}

export const HISTORY_LIMIT = 100;

export class History {
  private past: HistoryEntry[] = [];
  private future: HistoryEntry[] = [];

  constructor(private readonly limit = HISTORY_LIMIT) {}

  push(entry: HistoryEntry): void {
    this.past.push(entry);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  /** 戻すエントリを取り出す。適用するのは inverse */
  undo(): HistoryEntry | undefined {
    const e = this.past.pop();
    if (e) this.future.push(e);
    return e;
  }

  /** やり直すエントリを取り出す。適用するのは patches */
  redo(): HistoryEntry | undefined {
    const e = this.future.pop();
    if (e) this.past.push(e);
    return e;
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }
}
