import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  _electron as electron,
  expect,
  test as base,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { serializeGanttFile } from '../../src/model/schema';
import { createSeed } from '../../src/model/seed';

// e2e は Playwright の Electron 起動で動かす（SPEC A1）。本番ビルド（dist/・dist-electron/）を起動する。
// テストごとにデータフォルダ（%APPDATA% の代わり）を作り直してから起動し、終わったら閉じる。
// 本物の %APPDATA%\Research Gantt は触らない（RG_USER_DATA_DIR は未パッケージ時だけ効く）。

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const E2E_DATA_DIR = path.join(ROOT, 'test-results', 'e2e-data');

/**
 * 起動前のデータ:
 * - 'seed'  … 開発用の seed（研究テーマ1 と 8 件）。既定
 * - 'empty' … gantt.json なし（アプリが初回起動として空の Workspace1 を作る）
 * - 'keep'  … 前の起動のデータをそのまま使う（再起動の確認用）
 * - { write } … 空のフォルダを渡すので、そこに好きな内容を書く（test.use に関数をそのまま渡すと
 *   Playwright が fixture と取り違えるので、オブジェクトで包む）
 */
export type DataSetup = 'seed' | 'empty' | 'keep' | { write: (dir: string) => Promise<void> };

async function prepareData(setup: DataSetup): Promise<void> {
  if (setup === 'keep') return;
  await rm(E2E_DATA_DIR, { recursive: true, force: true });
  await mkdir(E2E_DATA_DIR, { recursive: true });
  if (setup === 'seed') {
    const seed = createSeed(new Date().toISOString());
    await writeFile(path.join(E2E_DATA_DIR, 'gantt.json'), serializeGanttFile(seed), 'utf8');
  } else if (typeof setup === 'object') {
    await setup.write(E2E_DATA_DIR);
  }
}

/** アプリを起動して、最初のウィンドウでデータを読み終えるまで待つ */
export async function launchApp(
  args: string[] = [],
): Promise<{ app: ElectronApplication; page: Page; mainLog: string[] }> {
  const app = await electron.launch({
    // テストの窓は他の窓の裏に開くことが多い。Chromium は隠れた窓のアニメーションやタイマーを間引くので、
    // 動きやホバーを確かめるテストが不安定になる。テストの起動だけ間引きを止める（アプリ本体の設定は変えない）
    args: [
      ROOT,
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      ...args,
    ],
    cwd: ROOT,
    env: { ...process.env, RG_USER_DATA_DIR: E2E_DATA_DIR },
  });
  // main プロセスの標準出力・標準エラー（外部通信を遮断した「[blocked] …」のログなど）を集める
  const mainLog: string[] = [];
  for (const stream of [app.process().stdout, app.process().stderr]) {
    stream?.on('data', (chunk: Buffer) => {
      mainLog.push(...chunk.toString('utf8').split(/\r?\n/).filter(Boolean));
    });
  }
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  await expect(page.getByLabel('ワークスペース名')).not.toHaveValue('');
  return { app, page, mainLog };
}

interface Options {
  data: DataSetup;
  /** Electron に渡す追加の引数（表示倍率の強制など） */
  launchArgs: string[];
}

interface Fixtures {
  app: ElectronApplication;
  page: Page;
  /** main プロセスのログ（1 行ずつ） */
  mainLog: string[];
}

export const test = base.extend<
  Options & Fixtures & { launched: { app: ElectronApplication; mainLog: string[] } }
>({
  data: ['seed', { option: true }],
  launchArgs: [[], { option: true }],
  launched: async ({ data, launchArgs }, provide) => {
    await prepareData(data);
    const { app, mainLog } = await launchApp(launchArgs);
    let closed = false;
    app.on('close', () => {
      closed = true;
    });
    await provide({ app, mainLog });
    // 再起動を確かめるテストは自分で閉じているので、まだ動いているときだけ閉じる
    if (!closed) await app.close();
  },
  app: async ({ launched }, provide) => {
    await provide(launched.app);
  },
  mainLog: async ({ launched }, provide) => {
    await provide(launched.mainLog);
  },
  page: async ({ app }, provide) => {
    await provide(await app.firstWindow());
  },
});

export { expect };
