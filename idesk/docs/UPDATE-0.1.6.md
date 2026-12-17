# iDesk 0.1.6 — Integrated handoff

`iDesk-v0.1.5-Integrated-Codex-Handoff-No-Chevrons.zip` の START-HERE.md を既存0.1.5へ差分適用。

- Settingsを9個目の50pxタイルとして追加。共通の選択枠を1枚だけ移動し、利用中ツールを維持する。外観・Languageの既存保存キーとGanttへの伝播を維持。Versionはpackage.jsonから生成。
- Quick Stageは直前のツールへクリック／Enterで戻る。左上の曲線から伸縮し、作業幅55%以上の位置で離したときだけ入れ替える。縮小・Esc・pointercancelは中止。OFFで履歴をクリアする。元のDOM・入力・ファイル・iframeは複製しない。
- Quick Stageの縮小画像は取得していないため、資料で許容されるツールアイコンのフォールバックを使用する。画面サムネイルの永続化・IPC追加はない。
- CalculatorのUnits直下に成功した明示的計算の直近10件を保存。連続重複・エラー・自動再計算・呼び出しは追加しない。元の入力、結果、3種類のモード、組版、コピーを復元する。破損した保存データは無視する。
- Convertorの単位は通常文字だけで表示し、ホバー／フォーカス時に選択可能であることを示す。Masslessに光子の波長入力を追加。Waveの出力単位は結果欄に移動し、再計算で選択欄やフォーカスを作り直さない。
- Graphの系列操作をTeX/ASCII、Both-side Y-axis、Color、削除の順に統一。色パネルのライブ反映・Apply・取消しを維持し、SettingsやQuick Stageでも未確定色を取り消す。
- アイコンのみの閉じるボタンは正方形viewBox内で対称に交差するSVGを中央配置。通常は赤丸＋白、Quick Stageは半透明グレー。文字のCancel／閉じるはテキストのまま維持。
- Analysisの例読み込みボタンと処理を削除。起動時の既定関数は維持。ダイアログの外側クリックは既存の取消し処理を通して閉じる。

## 検証方法

`npm test` は既存55件。`npm run smoke` は従来8ツールの計算・ファイル読込・保存・Gantt import/PNG/自動保存・日英・共有テーマに加え、履歴、Quick Stage、単位入力の回帰を確認する。ツールバーの旧8タイル／独立テーマ条件は9タイル／単一共有枠／Settingsの条件に更新した。

`$env:IDESK_TEST_SCALE='1'; npm run smoke -- --integrated-interactions` および `1.25` は、Windows ElectronのDPIを固定し、実ブラウザポインター入力による伸縮・中止・入れ替え、閉じるSVGの中心、760×560の明暗・日英配置を確認する。WindowsのOS表示設定自体は変更しない。試験データは隔離プロファイルを使用する。

appId、インストール先、既存データ保存先、アンインストール時にユーザーデータを残す設定は維持。今回GitHubへのpush・公開は行わない。
