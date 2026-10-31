// npm run dev（SPEC A1）: Vite の dev サーバー（127.0.0.1:5173）と Electron を同時に起動する。
//   npm run dev            … 空の Workspace1 から（%APPDATA%\Research Gantt に gantt.json が無ければ）
//   npm run dev -- --seed  … gantt.json が無いときだけ、開発用の seed（研究テーマ1 と 8 件）で作る
// Electron を閉じると dev サーバーも止まる。

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { buildElectron } from './build-electron.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
/** electron パッケージを Node から require すると実行ファイルのパスが返る */
const electronPath = require('electron');
const DEV_URL = 'http://127.0.0.1:5173';

const server = await createServer({ root, configFile: path.join(root, 'vite.config.ts') });
await server.listen();
await buildElectron('development');

const args = ['.', ...process.argv.slice(2).filter((a) => a === '--seed')];
const child = spawn(electronPath, args, {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, RG_DEV_SERVER_URL: DEV_URL },
});

const stop = async (code) => {
  await server.close();
  process.exit(code ?? 0);
};
child.on('exit', (code) => void stop(code));
process.on('SIGINT', () => child.kill());
