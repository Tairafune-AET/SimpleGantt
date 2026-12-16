# 0.1.4 — Screen handoff

iDesk-v0.1.3-Screen-Handoff.zipのSTART-HERE.mdと10枚の参照画像（全8ツール）を、1d93a33を継続した作業ツリーへ反映。

| ツール | 反映内容 |
|---|---|
| Graph | Color直下の非モーダルパネル。色見本・HEXを初期表示し、Advanced／色見本の枠／選択色の枠からホイール詳細を展開。色チップは即時プレビュー、枠の余白では色を変えず展開。Applyで確定、Esc・閉じる・ツール移動で復元。X・左Y・右Yの設定を軸ごとに配置。 |
| Calculator | 入力側の高さを圧縮。定数は上段に記号と単位、下段に常時数値。既存の精度・単位換算を維持。結果側のDOM・計算・コピー・出典は変更なし。 |
| Convertor | Value・Mass・Resultsを数値＋単位の一体型表示へ。無次元値は単位なし。コピーは表示中の数値。既存の変換関数・接頭語・温度の仕様を維持。 |
| Analysis | 数式プレビューの下へ設定を集約。Taylor・Fourier・Derivativeの入力・計算・描画・係数表は維持。 |
| Smith | File referenceとDisplay referenceを分離。元のS行列から全ポートを再規格化。表示・ホバー・PNGが同じ変換済みデータを参照。無効・特異な指定では直前の表示を保持。Use file valueで復元。初期は未読込のまま。 |
| Particle Data | BR一覧の有無と円グラフの区分未収録を区別。Zの一覧を維持し、排他的区分が未収録の場合は説明を表示。数値の追加や再規格化は行わない。既存Higgs等の円グラフは維持。 |
| Periodic Table | 118元素のグリッドを維持。詳細の原子番号・質量値の種類・質量数の注記を視覚的に区別。 |
| Gantt | 英語ステータスを104pxの専用幅に配置し、タスク名と重ねない。ヘッダーとPNG用の対応する列も整合。保存形式・タイムライン・予定色は維持。 |

## Smith再規格化

Touchstone 1.xの読み込み対象である1・2・4ポート、各ポート共通の正の実数基準インピーダンスに対応。r=(Znew−Zfile)/(Znew+Zfile)として、(I−rS)Snew=S−rIを複素行列の部分ピボット付き消去で解く。各トレースを個別に1ポート扱いしない。S→Zの中間変換を避け、理想開放・短絡・スルーにも対応。元データから毎回計算し、累積再変換しない。

同じ実数基準を全ポートに適用する範囲。ポートごとに異なる基準や複素基準は今回のUIの対象外。数学的背景は[scikit-rfの再規格化の説明](https://scikit-rf.readthedocs.io/en/latest/api/generated/skrf.network.Network.renormalize.html)も参照。

## Windowsインストーラーの自動更新

NSISをワンクリック方式へ変更。既存appId `jp.local.idesk`、自動生成GUID、製品名、保存先を維持し、インストーラーが既存版を検出して同じインストール先へ更新する。利用者データの削除は無効。インストール後の自動起動は無効とし、完了後にショートカットから起動できる。

これはインストーラー起動時の自動更新。[electron-builderのNSIS仕様](https://www.electron.build/nsis/)に従う。実際の生成、0.1.3からの更新、起動・再起動、既存データの照合は納品先のUPDATE-REPORT.mdに実測結果を記載する。Windows版は未署名。macOSは今回も未生成・実機未確認。
