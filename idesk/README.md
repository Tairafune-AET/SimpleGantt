# iDesk | デスクトップアプリ

0.1.8の12月17日朝の差分（Balanced Windowsアイコン、16:9 Quick Stage、Graph軸設定、My parameters）は [docs/UPDATE-0.1.8.md](docs/UPDATE-0.1.8.md) を参照してください。

0.1.7の作業画面プレビュー型Quick Stageと表示調整は [docs/UPDATE-0.1.7.md](docs/UPDATE-0.1.7.md) を参照してください。

0.1.6のSettings・Quick Stage・計算履歴・統合UI対応は [docs/UPDATE-0.1.6.md](docs/UPDATE-0.1.6.md) を参照してください。

0.1.4の全8ツール画面調整・Smith再規格化・インストーラーの既存版自動更新は [docs/UPDATE-0.1.4.md](docs/UPDATE-0.1.4.md) を参照してください。

0.1.3の操作UI・日本語／英語対応は [docs/UPDATE-0.1.3.md](docs/UPDATE-0.1.3.md) を参照してください。

0.1.2のLit Toolbar適用内容と確認範囲は [docs/UPDATE-0.1.2.md](docs/UPDATE-0.1.2.md) を参照してください。

現在のUI固定版と復元方法は [docs/BASELINE.md](docs/BASELINE.md)、元の実装計画に対する進捗は [docs/PLAN_STATUS.md](docs/PLAN_STATUS.md) を参照してください。Graph・電卓・数式解析・Convertorの計算コア分離と、粒子／周期表のオフライン参照整理、GanttのPNG保存、単体52件／Windowsの画面連携試験まで完了しています。参照データの出典と未確認範囲は [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) に記録しています。

v13の操作仕様を基準に、承認済みのPrismとLiquid Glassの意匠を適用し、研究用の各ツールを **同じソースから macOS・Windows に配布する** ための開発用プロジェクト。Research Gantt と同じ Electron / electron-builder を採用。既存 Gantt のリポジトリ・アプリ・保存データは変更しない。

このフォルダは開発用ソースであり、インストーラーではない。開発用のデスクトップ枠と、v13を基準にした画面を同梱している。v13の画面を使って操作を確認できるが、各ツールの製品実装はこれから。Smith chartは第1段階として **Touchstone 1.x（.s1p/.s2p/.s4p）の実データ読込** を追加済み。TXT・2.xは未対応。Smith chartは起動時に空で、ファイルを読み込むと描画します。進捗と操作確認は [docs/PROGRESS.md](docs/PROGRESS.md) を参照。

Ganttは専用JSON保存と確認付きインポートに対応しました。保存先・旧プレビューの引継ぎ・復元は [docs/GANTT.md](docs/GANTT.md) を参照してください。

## 開発時の起動

展開したフォルダで Node.js 22.18 以上と npm を使う。初回の npm ci にはインターネットが必要。プレビュー起動後はサーバーもログインも不要。

    npm ci
    npm test
    npm start

    npm run smoke
    npm run pack

- test: 操作画面の同梱、ナビゲーション制限と Electron の設定を確認。
- smoke: Electron を起動し、Smith の極値、電卓、Gantt の描画枠と Node.js の遮断を確認。既存データは読まない。
- pack: 実行中のOS向けに展開済みアプリを release/ に作る。

## 両OSのビルド入口

| ビルド場所 | コマンド | 対象 |
|---|---|---|
| macOS | npm run dist:mac | DMG、Apple Silicon / Intel |
| Windows | npm run dist:win | NSIS セットアップ EXE、x64 |

最初の実機確認は Apple Silicon Mac と Windows x64。Intel Mac はビルド設定あり、別途テスト。Windows ARM64 ネイティブは初版の範囲外。ビルドは公開・リリース登録をしない。署名・Appleの公証を済ませた配布物はまだ作っていない。署名用の資格情報をZIPやGitに入れない。配布前に [Electron公式の署名・公証手順](https://www.electronjs.org/docs/latest/tutorial/code-signing) と、実機のインストール・起動・削除テストを完了する。

## 構成

- desktop/: OSに接する Electron の入口。Node.js を画面に公開せず、外部通信・外部への画面遷移を遮断する。試作にある外部文献リンクはこの開発枠では開かない。
- renderer/index.html: v13を基準にTouchstone読込を追加した画面。Gantt部分は既存アプリのレンダラーをベースに、専用のJSON保存と確認付きインポートを追加。既存 Gantt の保存領域とは分離。
- electron-builder.yml: OS別ビルド設定と同梱範囲。公開・自動更新はオフ。
- docs/IMPLEMENTATION.md: 仕様、着手順、試験・配布の条件。

このスターターは個人確認用。外部配布前に SimpleGantt の利用・再配布条件および同梱物のライセンスを確定する。

## 元のスターターで確認済み（実装開始前）

Linux x64 のクラウドで、単体テスト4件と、開発版・パッケージ済みの両方で起動テストに合格。パッケージはデスクトップの入口・設定・v13の画面のみ。MacとWindowsでのビルド・署名・実機確認は未実施。

0.1.1の調整内容は [docs/UPDATE-0.1.1.md](docs/UPDATE-0.1.1.md) を参照してください。
