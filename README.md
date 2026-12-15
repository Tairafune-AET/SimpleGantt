# Research Gantt

## iDesk — 研究ツールを統合した拡張版

GanttにSmith chart・Graph・関数電卓・数式解析・単位換算・粒子データ・周期表を加えた開発版を [idesk/](idesk/README.md) に追加しています。既存のResearch Ganttの起動方法と保存先はそのままです。

Node.js 22.18以上を使い、リポジトリ直下から次の手順で起動します。

```sh
cd idesk
npm ci
npm test
npm start
```

iDeskのGanttデータは既存Research Ganttと別に保存します。利用者の計画・実測データ・バックアップはリポジトリに含めません。Gantt JSONはアプリ内から明示的にコピーして取り込みます。

Windowsで単体51件とElectron smokeを確認済みです。Mac実機、インストーラー、署名・公証、同梱データの再配布条件の確認は未完です。詳細は [実装進捗](idesk/docs/PLAN_STATUS.md) と [データ出典](idesk/docs/DATA_SOURCES.md) を参照してください。

研究テーマとタスクを管理する、Windows 11 用のローカル専用ガントチャートです。インターネットには接続せず、データはこの PC の中にだけ保存します。

## インストール

インストーラーは [Releases](https://github.com/Tairafune-AET/SimpleGantt/releases/latest) からダウンロードします（`Research-Gantt-Setup-1.1.0.exe`）。ファイルが壊れていないかは、PowerShell の `Get-FileHash .\Research-Gantt-Setup-1.1.0.exe` の値を Release のページの SHA256 と比べて確かめられます。

1. `Research-Gantt-Setup-1.1.0.exe` を実行します。管理者権限は要りません（このユーザーだけにインストールします）。インターネット接続も要りません。
2. 「ようこそ」→「インストール先」（既定は `%LOCALAPPDATA%\Programs\Research Gantt`。デスクトップのショートカットはチェックで外せます）→「完了」の順に進みます。
3. 完了画面の「Research Gantt を今すぐ起動する」がオンなら、そのまま起動します。以後はスタート メニューかデスクトップのアイコンから起動します。

インストール直後は、テーマもタスクもない空のワークスペース「Workspace1」から始まります。

### 「Windows によって PC が保護されました」と出たとき

このインストーラーはコード署名をしていないため、初回の実行時に Microsoft Defender SmartScreen の画面が出ることがあります。

1. 画面の「詳細情報」をクリックします。
2. アプリ名が `Research-Gantt-Setup-1.1.0.exe`、発行元が「不明な発行元」であることを確かめます。
3. 「実行」をクリックします。

### タスクバーにピン留めする

Windows 11 では、アプリやインストーラーから自動でピン留めできません。起動中にタスクバーのアイコンを右クリックし、「タスクバーにピン留めする」を選んでください。

## データの場所

| 場所                                         | 中身                                 |
| -------------------------------------------- | ------------------------------------ |
| `%APPDATA%\Research Gantt\gantt.json`        | ワークスペースのデータ（正本）       |
| `%APPDATA%\Research Gantt\backups\`          | 自動バックアップ                     |
| `%APPDATA%\Research Gantt\window-state.json` | ウィンドウの位置・大きさ             |
| `%APPDATA%\Research Gantt\settings.json`     | エクスポートで前回保存したフォルダー |
| `%APPDATA%\Research Gantt\Chromium\`         | 画面の部品が使うキャッシュ           |

エクスプローラーのアドレス欄に `%APPDATA%\Research Gantt` と入力すると開けます。保存場所は変えられません。

## 以前のデータを引き継ぐ（開発版の data/gantt.json から）

1. Research Gantt を終了します（ウィンドウを閉じる）。
2. 引き継ぐ `gantt.json`（開発版のフォルダーの `data\gantt.json`）を、`%APPDATA%\Research Gantt\gantt.json` に上書きでコピーします。念のため、上書きする前の `gantt.json` は別の場所に退避しておきます。
3. Research Gantt を起動します。

アプリの中にインポートの画面はありません。

## アンインストール

「設定 → アプリ → インストールされているアプリ」の「Research Gantt」から「アンインストール」を選びます。

- 既定では、アプリ本体とショートカットだけを削除し、`%APPDATA%\Research Gantt` のデータは残します。再インストールすると、残したデータがそのまま読み込まれます。
- 「ワークスペースのデータとバックアップも削除する」にチェックを入れたときだけ、`%APPDATA%\Research Gantt` も削除します。元に戻せないので、必要なら先に `gantt.json` を退避してください。

## 開発

Node.js 20 以上が要ります。

| コマンド                                                | 内容                                                                                                                                     |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `npm install`                                           | 依存を入れる                                                                                                                             |
| `npm run dev`                                           | Vite の dev サーバーと Electron を起動（`start-gantt.cmd` でも同じ）。`npm run dev -- --seed` は gantt.json が無いときだけサンプルで作る |
| `npm run build` / `npm start`                           | 本番ビルドと、それを Electron で開く                                                                                                     |
| `npm run dist`                                          | アイコン生成 → ビルド → `release/Research-Gantt-Setup-1.1.0.exe`                                                                         |
| `npm test` / `npm run e2e`                              | 単体テスト / Electron を起動するテスト                                                                                                   |
| `npm run lint` / `npm run typecheck` / `npm run format` | 静的検査と整形                                                                                                                           |

仕様は [docs/SPEC.md](docs/SPEC.md)、決めたことの記録は [docs/DECISIONS.md](docs/DECISIONS.md)、受け入れ基準の確認表は [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) にあります。
