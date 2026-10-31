# Research Gantt

Windows 11 で動くローカル単一ユーザー用ガントチャート。仕様は [docs/SPEC.md](docs/SPEC.md)、見た目と挙動の参照は [docs/design-reference/Main.dc.html](docs/design-reference/Main.dc.html)。

## 進め方

5 フェーズに分け、各フェーズの終わりで止まり、ユーザーが Windows 11 で動作確認してから次へ進む（SPEC 14 章）。

| Phase | 内容                       | 状態 |
| ----- | -------------------------- | ---- |
| 0     | 土台と見た目               | 完了 |
| 1     | データと保存               | 完了 |
| 2     | ツリーとタイムラインの描画 | 完了 |
| 3     | 操作                       | 完了 |
| 4     | 仕上げ                     | 完了 |

### v1.1（SPEC 第 1 部 A9）

| Phase | 内容                            | 状態           |
| ----- | ------------------------------- | -------------- |
| 5     | 現状調査（docs/v1.1-survey.md） | 完了・回答済み |
| 6     | Electron 化と保存先             | 完了           |
| 7     | 外部通信の遮断                  | 完了           |
| 8     | カレンダー                      | 完了           |
| 9     | エクスポート                    | 完了           |
| 10    | アイコンとインストーラー        | 完了           |

## 開発ルール（SPEC 14 章から転記）

- 見た目と挙動の正は `docs/design-reference/` のプロトタイプ、数値の正は `docs/SPEC.md`。v1.1 からは、食い違いに当たったら自分で決めずにユーザーに確認し、回答を `docs/DECISIONS.md` に日付と理由で 1 行残す
- プロトタイプのコードをそのまま移植しない（独自の DC 形式で書かれている）。React コンポーネントとして書き直す
- 日付は必ず `lib/date.ts` 経由で扱い、`Date` の生演算・`toISOString()` をコンポーネントに書かない
- 色は CSS 変数（`src/styles/tokens.css`）と `lib/colors.ts` からのみ参照し、HEX を直書きしない
- ストアの更新はアクション関数経由に限り、各アクションは Undo 履歴に 1 エントリだけ積む。ドラッグ中・入力中の途中値はストアに書かない
- リストの key には必ずエンティティの ID を使う（インデックス禁止）
- SPEC 2 章の表にない依存を足す前にユーザーに確認する
- スコープ外（SPEC 1 章）の機能は、頼まれても先に仕様の改訂を提案してから実装する
- （v1.1・A0）本書の要件どうし・本書と現行実装・本書とデザイン案が食い違う、技術的に本書どおりに作れない、A1 の表にない依存を足したい、のどれかに当たったら作業を止め、衝突の内容・選択肢（2〜3 個）・推奨と理由を示してユーザーに確認する。回答は docs/DECISIONS.md に 1 行で残す。SPEC とプロトタイプの細かな食い違いも、当たるたびに確認する（2026-10-30 の回答）

## 章の参照先

| 作業                                                    | SPEC の章 |
| ------------------------------------------------------- | --------- |
| 技術スタック・コマンド・ディレクトリ                    | 2         |
| データモデル・seed                                      | 3         |
| 画面寸法                                                | 4         |
| ツリー                                                  | 5         |
| タイムライン・ドラッグ・今日線                          | 6         |
| 選択・詳細シート・Undo・キーボード                      | 7         |
| 入力（名前・IME。月日入力は A4 のカレンダーに置き換え） | 8・A4     |
| 色トークン・状態別スタイル                              | 9         |
| モーション                                              | 10        |
| 永続化 API・自動保存                                    | 11        |
| Windows 11・非機能                                      | 12        |
| 受け入れ基準                                            | 13        |

## コマンド

- `npm run dev` … Vite の dev サーバーと Electron を同時に起動（データは `%APPDATA%\Research Gantt`）。`npm run dev -- --seed` は gantt.json が無いときだけ seed で作る
- `npm run build` … renderer（dist/）と main / preload（dist-electron/）を本番ビルド。`npm start` で本番ビルドを Electron で開く
- `npm run dist` … アイコン生成（`npm run icons`）→ ビルド → `release/Research-Gantt-Setup-1.1.0.exe`
- `start-gantt.cmd` … 開発用。`npm run dev` を起動するだけ
- `npm test` / `npm run e2e`（本番ビルド → Playwright の Electron 起動）/ `npm run lint` / `npm run typecheck` / `npm run format`

## 構成メモ

- 共通のガラス面・ボタン・入力欄・チェックボックスはグローバルクラス（`src/styles/glass.css` の `.glass` `.btn` `.in` `.chk` など）、コンポーネント固有のレイアウトは CSS Modules
- ライト／ダークは `<html data-theme>`。初回描画前の決定は `public/theme-init.js`（CSP でインラインが使えないためファイル）、以後は `src/lib/appearance.ts`。両者のキー名と規則を揃える
- 入力欄の確定ルール（Enter / blur で確定、Esc で破棄、IME 変換中は無視）は `src/hooks/useCommitField.ts`
- 開始・終了の日付はカレンダー（SPEC A4 とユーザー指定の変更。DECISIONS.md）。月は縦につながった週の並びで、両端はドラッグでも動かせる。ボタンは `src/components/Calendar/DateButton.tsx`（ツリーとシートで共用）、ポップオーバーは `CalendarPopover.tsx`（body へのポータル、`data-keep-sheet`）、グリッドとキー移動の計算は `src/lib/calendar.ts`。開いているカレンダーは `useUiStore.calendar` に 1 つだけで、開いている間は `useGlobalKeys` が何もしない
- ストアは `src/store/useGanttStore.ts`。doc の変更は `change()` 経由で `version` が進み、`src/lib/persistence.ts` が 800ms 後に `window.gantt.save` で保存する
- 行配置・表示範囲・時間軸は `src/lib/layout.ts` の純粋関数。ツリーとタイムラインは同じ `rows` を描くので行位置が必ず揃う
- 状態別の行の背景は `src/components/rowBand.module.css` をツリーとタイムラインで共有する。テーマ色は要素に `themeColorVars()` で `--theme-fill` / `--theme-border` を渡して CSS 側で混ぜる
- 画面だけの状態（選択・詳細シート・名前の編集・メニュー・トースト・位置の動き・検索）は `src/store/useUiStore.ts`。データと画面をまたぐ操作は `src/store/commands.ts` に置き、コンポーネントとキーボード（`src/hooks/useGlobalKeys.ts`）はそこを呼ぶ
- バーのドラッグは `src/hooks/useBarDrag.ts`。途中値はローカル状態だけで描き、離したときに `setDates` で 1 回だけ確定する。左右の端に寄せると自動でスクロールし、Timeline がドラッグ中だけ表示範囲を広げる（`extendRange`）
- 「＋」で作る種類（タスク／マイルストーン）は `useUiStore.addKind`。ツールバーの `AddKindSwitch`（「＋」と切替が一体）で切り替え、localStorage に覚える
- 位置の遷移は `useUiStore.animIds`（操作したタスクだけ、320ms）に含まれる要素にだけ付ける
- Windows の「アニメーション効果」オフ（prefers-reduced-motion）には合わせず、常に動かす（DECISIONS.md）
- ツールバーの切替（ズーム・追加する種類）のつまみは `src/hooks/useSegmentThumb.ts` と glass.css の `.seg-thumb`
- 調べもの用のスクリプトは `.tmp/`（git 対象外）に置く。`test-results/` は Playwright が実行のたびに消す
- 受け入れ基準（SPEC 13 章）の確認表は [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)。自動テストと実機確認の分担を書いている
- 200 行を超えると `src/hooks/useRowWindow.ts` が見えている行だけを返す。ツリーもタイムラインも row.top に絶対配置
- v1.1 に入る前の v1.0 一式（ソースと data/）は `../GanttChartTool-backups/GanttChartTool-v1.0_2026-10-30.zip` に退避済み（戻し方は同じフォルダの README.txt）
- Electron（v1.1）: main は `electron/main.ts`（ウィンドウ・単一起動・IPC）、保存は `electron/storage.ts`、renderer は `app://research-gantt/` で配る（`electron/appProtocol.ts`）。preload は `window.gantt`（`src/lib/ganttApi.ts` に型と名前）
- 保存先は `%APPDATA%\Research Gantt`（gantt.json・backups・window-state.json、Chromium のキャッシュは `Chromium\`）。初回は空の Workspace1（`src/model/initial.ts`）。seed は開発の --seed と e2e だけ
- e2e は `tests/e2e/fixtures.ts` が本番ビルドを Electron で起動する。データフォルダは `test-results/e2e-data`（`RG_USER_DATA_DIR`、未パッケージ時だけ有効）で、テストごとに作り直す（`test.use({ data: ... })`）
- 外部通信の遮断（SPEC A2）は `electron/networkGuard.ts`（要求・遷移・新規ウィンドウ・権限・Chromium の起動スイッチ）と `electron/csp.ts`（CSP の値。`<meta>` と `app://` の応答ヘッダの両方）。遮断したものは main の標準エラーに `[blocked] …`。e2e では `mainLog` fixture で読める
- PNG エクスポート（SPEC A5）: ボタンは `src/components/Toolbar/ExportButton.tsx`、Ctrl+Shift+E と合わせて `commands.exportImage` → `useUiStore.requestExport`。App の `src/hooks/useExportImage.tsx` が画面外に `src/components/Export/ExportView.tsx` を描き、html-to-image で PNG にして `window.gantt.exportPng` へ。範囲・行・ファイル名・キャンバス上限は `src/lib/exportImage.ts`（main も使う）、フォントの選り分けは `src/lib/exportFonts.ts`。main 側は `electron/exportFile.ts`（引数の確認・settings.json の exportDir）。画像の中は SVG を使わない（DECISIONS.md）
- トーストは `src/components/Overlays/Toast.tsx`（`showToast(text, action)`。action は undo / reveal / none）
- アイコンとインストーラー（SPEC A6・A7）: 原図は `build/icon.svg`・`build/icon-small.svg`、`scripts/make-icons.mjs` が `build/icon.ico` と `build/installerSidebar.bmp` を作る。ウィンドウのアイコンは `scripts/build-electron.mjs` が `dist-electron/icon.ico` に写す。electron-builder の設定は `electron-builder.yml`、画面の差し替え（ようこそ・インストール先・完了・アンインストールのデータ削除）は `build/uninstaller.nsh`
- 利用者向けの説明（インストール・SmartScreen・データの場所・移行・アンインストール）は `README.md`
- 接続の確認結果は [docs/network-check.md](docs/network-check.md)（インストール版の確認は 1 分で合格とした。DECISIONS.md）
