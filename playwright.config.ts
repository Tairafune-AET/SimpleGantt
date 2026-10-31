import { defineConfig } from '@playwright/test';

// e2e は Electron で起動したアプリを操作する（SPEC A1）。`npm run e2e` が先に本番ビルドを作る。
// データフォルダは tests/e2e/fixtures.ts が test-results/e2e-data に作り直すので、テストは順に流す
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 60_000,
});
