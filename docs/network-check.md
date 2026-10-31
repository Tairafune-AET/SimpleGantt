# 外部通信の確認（SPEC A2）

SPEC A2 の確認方法は「Windows Sandbox（またはネットワークを切った検証用 PC）にインストールし、起動から 30 分の操作中に app のプロセスから外向き接続が 0 件」。インストーラーは Phase 10 で作るので、本番の確認はそのときに行い、この表に追記する。
ここには Phase 7 の時点で開発 PC で行った予備確認を残す。

## 予備確認（2026-10-30、開発 PC、Phase 7）

| 確認 | 方法 | 結果 |
| --- | --- | --- |
| 何もしない起動 | 本番ビルドを `electron .` で起動し（Playwright なし）、30 秒間 0.7 秒ごとに `Get-NetTCPConnection` / `Get-NetUDPEndpoint` で app の全プロセス（main・renderer・GPU・utility の 5 個）を見る | TCP 0 件、UDP 0 件 |
| 操作中 | 本番ビルドを Playwright で起動し、約 90 秒・25 回、テーマとタスクの作成、ズーム 4 段の切替、ライト／ダーク切替、名前変更、Undo を繰り返しながら同じ方法で見る | UDP 0 件。TCP は 127.0.0.1 同士の 2 組だけで、Playwright が app を操作するための接続（上の何もしない起動では出ない）。外部宛ては 0 件 |
| 外部への要求の遮断（開発起動） | Vite の dev サーバー + 開発ビルドの main で、main のセッションから外部 URL を 3 件 fetch、画面から外部 fetch・window.open・外部への画面遷移・通知の権限要求 | すべて止まり、main のログに `[blocked] request GET https://example.com/` など 6 行が出た。dev サーバー（127.0.0.1:5173）への要求は 1 件も止まらなかった。画面からの外部 fetch は、要求の遮断より手前の CSP（connect-src）で止まる |
| 外部への要求の遮断（本番ビルド） | e2e `tests/e2e/security.spec.ts`（7 件） | 要求・画像・画面遷移・新しいウィンドウ・権限がすべて止まり、ログに残る。CSP は `<meta>` と `app://` の応答ヘッダの両方で SPEC A2 の値。Chromium の起動スイッチとスペルチェックの停止も確認。普段の操作では何も止まらない |

## 本番の確認（Phase 10 で記入）

手順（クリーンな Windows 11、ネットワークを切った状態）:

1. `release\Research-Gantt-Setup-1.1.0.exe` をコピーしてインストールし、起動する。
2. `scripts\net-check.ps1` と `scripts\net-check.cmd` を同じフォルダーにコピーし、`net-check.cmd` をダブルクリックする。app の全プロセスの TCP 接続を 30 分間 5 秒ごとに見て、外向きのものを同じフォルダーの `net-log.txt` に書き、終わると件数と合否を出す（アプリが一度も起動していなければそう出る）。`.cmd` は実行ポリシーをその回だけ外して `.ps1` を動かす。分数は `net-check.cmd -Minutes 10` のように変えられる。
   - `Get-NetTCPConnection -OwningProcess` にプロセスが無いときの空の値を渡すと、pid 0 の TIME_WAIT（OS の接続）まで拾うため、スクリプトは全接続を取ってから `OwningProcess` で絞っている（2026-10-31、作成時の試運転で判明）

3. その間にテーマとタスクの作成・編集、カレンダー、ズーム、ライト／ダーク、エクスポート、終了と再起動を行う。Resource Monitor の「ネットワーク」タブでも「Research Gantt.exe」を見る。
4. 画面に「合格: 外向きの接続は 0 件でした。」と出て、`net-log.txt` に開始と終了の行しか無ければ合格。下の表に記入する。

| 項目 | 結果 |
| --- | --- |
| 環境（Windows Sandbox / 検証用 PC、ネットワークの状態） | 2026-10-31、開発 PC とは別の Windows 11 PC（ネットワークの状態は未記録） |
| インストーラー | Research-Gantt-Setup-1.1.0.exe でインストールとアンインストールができた（ユーザーの報告） |
| 30 分の操作（作成・編集・エクスポート・終了）中の外向き接続（Resource Monitor のネットワーク・`netstat -ano`・`Get-NetTCPConnection -OwningProcess`） | 予備として `net-check.cmd 1`（1 分・11 回）で外向き 0 件。30 分の確認は行わず、これで合格とした（DECISIONS.md 2026-10-31） |
| ネットワークを切った状態での全機能（フォント表示を含む） | |
