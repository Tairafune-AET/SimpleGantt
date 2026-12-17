# UI固定版（2026-12-15）

利用者の「一旦ここまで実装した内容をfixしてもとの実装計画を進める」という指示により、現時点のUI・操作仕様を基準として固定した。以降は元のIMPLEMENTATION.mdに沿って、計算処理の分離と検証を進める。

固定版: `../../checkpoints/iDesk-ui-baseline-2026-12-15.zip`

SHA-256: `7d381993ba79663f367a0264006d28a98b78ee76dc5b12fe723b5ef87d11ef13`

ZIP内の `CHECKPOINT-MANIFEST.json` に、全38ファイルのSHA-256を記録。作成後にZIPのCRCと全ファイルのハッシュを再検証した。元のスターターZIPも保持している。

内容: ソース、生成済みレンダラー、設定、ドキュメント、サンプル、テスト。node_modules・一時画像・利用者の保存データは含めない。単体24件とWindows Electron smokeの合格状態を保存した。

確認済み仕様:

- アプリ名iDesk、共通のGantt配色・ライト／ダーク・モーション。
- 電卓とConvertorは隣接。Ganttのロゴ・通常保存status・保存先表示を外し、Exportの隣にImport。
- PNG出力、結果コピー、数式組版・自動縮小／折返し、SI接頭語。
- 電子質量はJ選択時kg、eV選択時MeV。UnitsにenergyとTemperatureを表示。
- 電卓には温度パラメータを置かず、K／℃は前提のみ。温度の換算はConvertor側で行う。
- Gantt専用保存、検証・コピー・確認を伴うインポート、旧プレビューの手動引継ぎ。

このZIPはソースの復元点であり、インストーラーではない。復元時は新しいフォルダへ展開して `npm ci` → `npm test` → `npm start`。稼働中のプロジェクトやユーザーデータへ直接上書きしない。
