# 0.1.2 — Lit Toolbar

2026-12-16。iDesk-Next-Implementation-Lit-Toolbar.zip の START-HERE.txt、NEXT-IMPLEMENTATION.md、COPY-AUDIT.md、design-spec/DESIGN-SPEC.md を確認し、先行していた0.1.1の作業ツリーへ適用。

## 変更

- final-icons/toolbar の8つのSVGをローカル画像として使用。各モチーフのグラデーションを保持し、インラインSVGのID競合を回避。Smithの実プロットには変更なし。
- タイル50/42/38px、モチーフ43/36/33px。760px以下はコンパクト、510px以下は4列2行。テーマボタンは右に独立し、ツールバーの高さは内容に追従。
- 順番、ラベル、aria-current、キーボードフォーカス、Liquid Glassの移動する選択表示、共有テーマと設定保存を維持。
- 本体アイコン4形式を指定のP2確定版へ差し替え。Windows ICO / macOS ICNSの指定と配布ファイル一覧を確認。
- バージョンを0.1.2へ更新。appId、アプリ名、保存先・キーは変更なし。

## 文言・既存動作の確認

COPY-AUDIT.md の43項目は既に前回適用済み。docs/COPY-CHANGES.json の44置換断片を維持し、今回は文言の追加変更なし。空・エラー・読込済みの区別、出典URLコピー、数値のみのコピーも維持。

計算コア、物理定数・粒子・周期表データ、保存・読み込みの関連29ファイルを適用前後のSHA256で照合。renderer/index.htmlのアプリ処理部分も0.1.1配布ソースと一致。desktop/main.cjsの今回の変更はsmoke試験部分のみ。利用者の実データ、ルートのResearch Ganttには触れていない。

## 検証と配布物

Windows x64で npm ci、単体52件、開発版smokeを実施。ライト／ダークで通常・狭幅・アプリ内125%/150%拡大を確認。これはWindowsのOS表示倍率そのものを変更した試験ではない。

生成したインストーラー、パッケージEXEの起動・再起動、インストール操作、Mac試験は別項目として納品先の確認結果に記録する。生成だけでインストール済みと扱わない。macOS arm64/x64のDMGはWindows環境では未生成・実機未確認。署名・公証なし。GitHubへのpush・公開なし。

## 主な変更ファイル

- build/iDesk-Prism.{svg,png,ico,icns}
- renderer/assets/tools/*.svg（8ファイル）
- renderer/lit-toolbar.css（追加）とrenderer/index.html
- scripts/build-core.cjs、electron-builder.yml
- package.json、package-lock.json
- desktop/main.cjs（smoke検証）
- docs/UPDATE-0.1.2.md、README.md
