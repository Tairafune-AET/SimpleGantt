'use strict';
(() => {
 const embedded=window.parent!==window, originals=new WeakMap(),attributes=new WeakMap();
 let language='ja',scheduled=false;
 if(!embedded)try{language=localStorage.getItem('idesk.language')==='en'?'en':'ja';}catch{}
 const dictionary={
 '履歴なし':'No history yet','パラメータを保存':'Save parameter','変更を保存':'Save changes','変更を取り消す':'Cancel changes',
 '同じ名前のパラメータがあります。':'A parameter with this name already exists.',
 '名前は英字で始まる20文字以内の英数字・_にしてください。定数・関数名は使えません。':'Use up to 20 letters, digits or underscores, starting with a letter. Constants and functions are reserved.',
 '式は1〜400文字、説明は300文字以内で入力してください。':'Use 1–400 characters for the expression and up to 300 for the description.',
 '未定義または自己参照のパラメータがあります。':'The expression contains an undefined or self-referencing parameter.',
 '有限の実数として計算できません。':'The expression does not evaluate to a finite real number.',
 'パラメータは100件まで登録できます。':'Up to 100 parameters can be saved.',
 'パラメータを保存できませんでした。入力内容は保持しています。':'Could not save the parameter. Your input has been kept.',

 '外観':'Appearance','計算履歴':'Calculation history','Quick Stageのサイズ変更':'Resize Quick Stage',
 '解析':'Analysis','電卓':'Calculator','換算':'Convertor','粒子':'Particle Data','周期表':'Periodic Table',
 '結果':'Results','保存':'Save','削除':'Delete','閉じる':'Close','キャンセル':'Cancel','適用':'Apply','入力':'Input','表示':'Show','非表示':'Hide','値':'Value','量':'Quantity','単位':'Unit','自動':'Auto','最小':'Minimum','最大':'Maximum','計算':'Calculate','数式':'Expression','温度':'Temperature','質量':'Mass','系列':'Series','点':'points','列':'columns','軸':'axis',
 '系列の色':'Series color','色相と彩度':'Hue and saturation','明るさ':'Brightness','不透明度':'Opacity','入力単位':'Input unit','結果の単位':'Result unit',
 '全体表示':'Reset View','PNG保存':'Save PNG','入力系列':'Input series','データとトレース':'Data and traces','ファイルを選択':'Choose file','ファイルを選ぶ／ドロップ':'Choose or drop a file','ここにファイルをドロップ':'Drop a file here','クリックでも選択':'Click to choose','周波数と振幅':'Frequency and magnitude','周波数に対するSパラメータの振幅':'S-parameter magnitude versus frequency','周波数表示 GHz':'Frequency in GHz','表示／非表示':'Show / hide','この系列を削除':'Delete this series','凡例：クリックで表示切替':'Legend: click to toggle visibility',
 'カーソルを合わせると測定値を表示。サブグラフを選択すると切替。':'Hover to inspect values. Select a subgraph to switch.',
 '関数テンプレート':'Function templates','関数テンプレート・物理定数':'Function templates and constants','物理定数':'Physical constants','独立変数':'Independent variable','パラメーター':'Parameters','パラメータ候補を表示':'Find parameters','パラメータを追加':'Add parameter','複素成分':'Complex component','空白／タブ／カンマ':'space / tab / comma','系列を追加':'Add series','軸・ラベル設定':'Axes and labels','軸の設定を初期化':'Reset axes','左Y軸':'Left Y-axis','右Y軸':'Right Y-axis','左Y軸ラベル':'Left Y label','右Y ラベル':'Right Y label','左Y 最小':'Left Y minimum','左Y 最大':'Left Y maximum','右Y 最小':'Right Y minimum','右Y 最大':'Right Y maximum','表示 X 最小':'X minimum','表示 X 最大':'X maximum',
 'ホイールで拡大・縮小、ドラッグで移動。左右のY軸の色は、各軸の先頭の表示系列に対応。ASCIIファイルはブラウザ内で処理。':'Scroll to zoom and drag to pan. Each Y-axis uses its first visible series color. ASCII files are processed locally.',
 '数式（TeX）':'Expression (TeX)','数式プレビュー':'Expression preview','TeXプレビュー':'TeX preview','TeX数式':'TeX expression','三角関数の角度単位':'Trigonometric angle unit','定数のエネルギー単位':'Energy unit for constants','温度入力の単位':'Temperature assumption','計算の前提単位':'Unit assumptions','電卓キーパッド':'Calculator keypad','式をクリア':'Clear expression','文字削除':'Delete character','電卓の結果':'Calculator result','物理定数 · J':'Physical constants · J','物理定数 · eV':'Physical constants · eV','接頭語':'Prefix',
 '真空中の光速':'Speed of light in vacuum','Boltzmann定数':'Boltzmann constant','真空の誘電率':'Vacuum permittivity','真空の透磁率':'Vacuum permeability','Planck定数':'Planck constant','換算Planck定数':'Reduced Planck constant','電気素量':'Elementary charge','電子質量':'Electron mass','電子の静止エネルギー mₑc²':'Electron rest energy mₑc²','厳密':'exact','近似':'approximate','ミリ':'milli','マイクロ':'micro','ナノ':'nano','キロ':'kilo','メガ':'mega','ギガ':'giga',
 '換算の種類':'Conversion type','電磁波':'Electromagnetic wave','エネルギー':'Energy','エネルギーの単位':'Energy unit','全エネルギー':'Total energy','運動エネルギー':'Kinetic energy','運動量の大きさ':'Momentum magnitude','運動量':'Momentum','速度 v':'Velocity v','光子の周波数':'Photon frequency','周波数 f':'Frequency f','角周波数 ω':'Angular frequency ω','波長 λ':'Wavelength λ','定義なし':'undefined','質量 (MeV/c²)':'Mass (MeV/c²)',
 '質量あり：E² = (pc)² + (mc²)²。γ と β は無次元、運動量は大きさを表示。':'Massive: E² = (pc)² + (mc²)². γ and β are dimensionless; momentum is a magnitude.',
 '質量なし：β = 1、γ は定義されない。E = pc。周波数は光子を想定し E = hf。':'Massless: β = 1; γ is undefined. E = pc. Frequency assumes a photon, E = hf.',
 '真空中の電磁波：λ = c/f = 2πc/ω。ω は角周波数、f は通常の周波数。':'Vacuum electromagnetic wave: λ = c/f = 2πc/ω. ω is angular frequency; f is frequency.',
 '1 eV = 1.602176634 × 10⁻¹⁹ J（厳密）。':'1 eV = 1.602176634 × 10⁻¹⁹ J (exact).',
 '粒子を選ぶ':'Choose a particle','粒子名・記号':'Particle name or symbol','よく使う粒子':'Common particles','検索結果':'Search results','粒子候補':'Particle candidates','粒子の分類':'Particle categories','基本量':'Properties','平均寿命':'Mean lifetime','崩壊幅 Γ':'Decay width Γ','換算に渡す →':'Send to Convertor →','PDGの粒子ページ':'Particle page at PDG','PDG公式データ／API':'PDG official data / API','同梱の抜粋・自動更新なし':'Bundled extract; no automatic updates','安定として扱う':'Treated as stable','崩壊未観測（崩壊モード別制限はPDG参照）':'No observed decay (see PDG for channel limits)',
 'PDG 2026.0 の抜粋。%のない数値は 0〜1 の割合。上限には信頼水準（CL）を併記。':'PDG 2026.0 extract. Values without % are fractions from 0 to 1. Limits include confidence levels (CL).',
 '崩壊は未観測。PDGの部分寿命下限は分岐比とは別。':'No observed decay. PDG partial-lifetime limits are separate from branching ratios.',
 '色付きの排他的モードだけを円に表示。上限・包括モードは除外。「その他」は100%との差分。':'Only selected exclusive modes are plotted. Limits and inclusive modes are excluded. Other is the remainder to 100%.',
 '円グラフに含む':'Included in pie chart','円グラフに含まない':'Excluded from pie chart','重複しない選定崩壊モードの分岐比と残り':'Selected exclusive branching fractions and remainder','その他（差分）':'Other (remainder)','その他':'Other','合計が100%を超えるため円グラフは表示しません。':'The total exceeds 100%; the pie chart is not shown.',
 '元素を検索':'Search elements','元素の詳細':'Element details','元素周期表':'Periodic Table','元素周期表・横スクロールできます':'Periodic table; scroll horizontally','ランタノイド・アクチノイド':'Lanthanides and actinides','標準原子量':'Standard atomic weight','標準原子量なし':'No standard atomic weight','同位体質量':'Isotopic mass','質量数のみ':'Mass number only','関連する原子・分子など':'Related atoms and molecules','関連項目の収録はなし。':'No related entries in this extract.','一致する元素はありません':'No matching elements','簡約値。天然の同位体組成による平均。':'Abridged value; natural isotopic-composition average.','原子質量の収録なし。質量数は質量（u）とは異なる。':'No atomic mass in this extract. Mass number differs from mass in u.','標準原子量に対応する平均原子質量':'Mean atomic mass corresponding to the standard atomic weight','は推定値':'indicates an estimated value','同位体による）':'depending on isotope)',
 '数式解析':'Analysis','数式解析モード':'Analysis mode','係数・計算結果':'Coefficients and results','計算して描画':'Calculate and plot','微分':'Derivative','多項式':'Polynomial','導関数':'Derivative','元の式':'Original expression','部分和':'Partial sum','展開点':'Expansion point','最高次数':'Maximum degree','最高調波 N':'Maximum harmonic N','微分の階数':'Derivative order','周期の下端':'Period start','係数':'Coefficients','基底':'Basis','係数の式':'Coefficient formula','係数の積分式':'Integral formula for coefficients','式（TeX、右辺）':'Expression (TeX, right-hand side)','解析結果の数式':'Analysis result expression','元の関数と展開または微分の比較':'Compare the original function with its expansion or derivative','実数の1変数式。角度はラジアン。':'Real-valued function of one variable. Angles are radians.','次数ごとの係数と数値':'Coefficients and values by degree','収束範囲の自動判定は行いません。':'The convergence interval is not determined automatically.',
 'このコピーを取り込む':'Import this copy','旧プレビューから選択':'Choose from the previous preview','現在のiDeskの内容をバックアップして置き換えます。元ファイルは変更しません。':'Back up and replace the current iDesk content. The source file is unchanged.',
 'テーマ':'Theme','タスク':'Task','テーマを追加':'Add theme','タスクを追加':'Add task','テーマとタスク':'Themes and tasks','タイムライン':'Timeline','ワークスペース':'Workspace','名前':'Name','開始':'Start','終了':'End','開始日':'Start date','終了日':'End date','進捗':'Progress','メモ':'Notes','詳細':'Details','編集':'Edit','複製':'Duplicate','今日':'Today','日':'Day','週':'Week','月':'Month','年':'Year','検索':'Search','元に戻す':'Undo','やり直す':'Redo','テーマを作成':'Create theme','最初のテーマを作成':'Create the first theme','テーマ名':'Theme name','タスク名':'Task name','並べ替え':'Sort','色':'Color','作成':'Create','変更':'Change','取り消す':'Cancel','保存中':'Saving','保存済み':'Saved','再試行':'Retry','読込中':'Loading','選択':'Select','すべて選択':'Select all','選択を解除':'Clear selection','システム':'System','ライト':'Light','ダーク':'Dark','JSONをインポート':'Import JSON',
 '式を入力してください。':'Enter an expression.','数式を表示できません。入力を確認してください。':'Cannot render the expression. Check the input.','未定義の記号があります。':'Undefined symbols.','変換できません。数値と単位を確認してください。':'Cannot convert. Check the value and unit.','変換に失敗しました。':'Conversion failed.','保存できるグラフがありません。':'No graph to save.','画像を作成できません。':'Cannot create the image.','パラメータは8個まで。':'Up to 8 parameters are supported.','追加候補はありません。':'No additional parameters found.','式を入力すると表示':'Enter an expression to preview','表示できる系列がありません。':'No series to display.','ファイルを読み込むか、式を入力してください。':'Load a file or enter an expression.','独立変数に x などの識別子を指定してください。':'Use an identifier such as x for the independent variable.','変数に x などの識別子を指定してください。':'Use an identifier such as x for the variable.','実数の範囲で計算できないか、計算範囲外。':'Outside the real-valued or supported calculation range.','ファイルは8 MiB以内にしてください。':'Files must be 8 MiB or smaller.','読み込めるファイルは1 MBまでです。':'Files must be 1 MB or smaller.','データを読み込めませんでした。':'Could not load the data.','コピーしました':'Copied','コピー':'Copy','ダークモードに切り替え':'Switch to dark mode','ライトモードに切り替え':'Switch to light mode',
 '例：電子、μ、proton':'e.g. electron, μ, proton','例：O、酸素、Oxygen、8、deuteron':'e.g. O, Oxygen, 8, deuteron','例：a x':'e.g. a x','例を読み込む':'Load example',
 };
 const reverseEnglish={Results:'結果',Colors:'色',Brightness:'明るさ',Opacity:'不透明度',Advanced:'詳細',Axis:'軸',Scale:'スケール',Min:'最小',Max:'最大',Label:'ラベル','Left Y':'左Y','Right Y':'右Y','File reference':'ファイルの基準値','Display reference':'表示の基準値','Use file value':'ファイルの値に戻す'};
 Object.assign(dictionary,{
 '選定した分岐比の合計が100%を超えるため、円グラフは表示しません。':'The selected branching fractions exceed 100%; the pie chart is not shown.','円グラフ用の分岐比の参照に整合性エラーがあります。':'The branching-ratio references for this chart are inconsistent.',
 '分岐比の一覧があります。この粒子には重複しない円グラフ用の区分が未収録です。':'Branching ratios are listed. No non-overlapping chart partition is available for this particle.','分岐比の一覧が未収録です。':'No branching-ratio entries are available in this extract.',
 '基準インピーダンスは正の有限値を指定してください。':'Reference impedance must be positive and finite.','この基準インピーダンスでは再規格化が特異または数値的に不安定です。':'Renormalization is singular or numerically unstable at this reference.','再規格化後の値が描画可能な範囲を超えています。':'The renormalized values exceed the supported plotting range.',
 'Axis':'Axis','Scale':'Scale','Min':'Min','Max':'Max','Label':'Label',
 '0（標準模型）':'0 (Standard Model)','このフレーバーの質量・寿命の数値は、この抜粋には収録していません。':'This extract contains no numerical mass or lifetime for this flavor.','クォーク質量は定義・スケールに依存。換算への自動入力は行いません。':'Quark masses depend on definition and scale; they are not sent automatically to Convertor.','質量は直接測定の値。':'The mass is a direct measurement.','単独の自由粒子としての換算は行いません。':'Not converted as an isolated free particle.','質量は共通のK⁰の値。寿命は各状態の収録値。':'Mass uses the common K⁰ value; lifetimes are specific to each state.','寿命はCPTを仮定した値。':'The lifetime assumes CPT.','質量・幅は中性ρの e⁺e⁻ 測定の値。':'Mass and width use neutral-ρ measurements in e⁺e⁻.','質量は上限値。':'The mass is an upper limit.','換算では光子を質量0として扱う。':'The photon is treated as massless in Convertor.',
 '（構成原子の質量和、結合による差を無視）':' (sum of constituent atomic masses; binding mass defect omitted)','代表同位体の中性原子':'Neutral atom of a representative isotope','同位体の中性原子':'Neutral isotopic atom','（中性原子）':' (neutral atom)','（²Hの原子核、CODATA 2022）':' (²H nucleus, CODATA 2022)','質量数':'Mass number','フッ素分子':'Fluorine molecule','塩素分子':'Chlorine molecule','臭素分子':'Bromine molecule','ヨウ素分子':'Iodine molecule','窒素分子':'Nitrogen molecule','酸素分子':'Oxygen molecule','オゾン':'Ozone',
 'テーマ / タスク':'Theme / Task','タスク・メモを検索':'Search tasks and notes','タスク·メモを検索':'Search tasks and notes','を追加':' (add)',
 '件に適用':'Apply to items','件を選択中':'items selected','このタスクを削除':'Delete this task','すべてのタスクを選択':'Select all tasks','はじめに':'Getting started','まだ研究テーマがありません':'No research themes yet','テーマを作り、その下にタスクを追加していきます。':'Create a theme, then add tasks beneath it.',
 'クリックして名前を変更':'Click to rename','クリックで再送':'Click to retry','クリックで詳細の開閉（Ctrl / Shift で複数選択）':'Click for details (Ctrl / Shift for multiple selection)','ステータス':'Status','ステータスを変更':'Change status','ズーム':'Zoom','保留':'On hold','ドラッグで動かせます':'Drag to move',
 'タスク名を入力して Enter':'Enter a task name and press Enter','テーマ名を入力して Enter':'Enter a theme name and press Enter','マイルストーン名を入力して Enter':'Enter a milestone name and press Enter','マイルストーン名':'Milestone name','マイルストーンの日付を選びます':'Choose a milestone date','マイルストーンの日付を選択':'Choose milestone date',
 'メニューを閉じる':'Close menu','メモ（Markdown）':'Notes (Markdown)','ワークスペース名':'Workspace name','ワークスペース名は左上をクリックして変更できます。':'Click the workspace name at the top left to rename it.','DOI、CST プロジェクトのパス、検討メモなど':'DOI, CST project paths, research notes, etc.',
 '保存エラー（再試行）':'Save error (retry)','保存中…':'Saving…','再読込':'Reload','新しいテーマ':'New theme','日数':'Days','日表示':'Day view','週表示':'Week view','月表示':'Month view','四半期表示':'Quarter view','前の月':'Previous month','次の月':'Next month','火':'Tue','水':'Wed','木':'Thu','金':'Fri','土':'Sat',
 'エクスポート中…':'Exporting…','画像が大きすぎます。表示期間か行数を減らしてください':'The image is too large. Reduce the date range or row count.','画像を作れませんでした':'Could not create the image','画像を書き出せませんでした':'Could not export the image','終了日を選択':'Choose end date','開始日を選択':'Choose start date','詳細を閉じる':'Close details','追加する種類':'Item type','選択中のタスクの一括操作':'Batch actions for selected tasks','選択中の ':'Selected ','（無題）':'(Untitled)','（選択中）':'(Selected)','＋ テーマ':'+ Theme','＋ 最初のテーマを作成':'+ Create the first theme','表示中の期間を画像（PNG）でエクスポート（Ctrl+Shift+E）':'Export the visible date range as PNG (Ctrl+Shift+E)',
 'データを読み込めていないため変更できません':'Cannot edit before data is loaded','ファイルが外部で更新されました':'The file was changed externally','フォルダを開く':'Open folder','自分の変更で上書き':'Overwrite with my changes','試作データの読み書きがタイムアウトしました':'Data access timed out','iDesk のアプリから開いてください（ブラウザでは保存できません）':'Open in the iDesk app (saving is unavailable in a browser)',
 '温度には有限の数値が必要です。':'Temperature must be finite.','絶対零度より低い温度には変換できません。':'Cannot convert temperatures below absolute zero.','計算可能な数値範囲を超えています。':'The value exceeds the supported numerical range.','計算可能な数値範囲を下回っています。':'The value is below the supported numerical range.','質量・入力値の範囲を確認してください。':'Check the mass and input ranges.','正の値を入力してください。':'Enter a positive value.','未対応のエネルギー単位です。':'Unsupported energy unit.','未対応の波動の単位です。':'Unsupported wave unit.','正の値と単位を確認してください。':'Check the positive value and unit.',
 '四半期':'Quarter','エクスポート':'Export','件':'items',
 'Sパラメーター':'S-parameter','右Y':'Right Y','X軸':'X-axis','X 最小':'X minimum','X 最大':'X maximum','X軸ラベル':'X-axis label','文字色':'Text color','サイズ':'Size','フォント':'Font','Taylor近似':'Taylor approximation','Taylor多項式':'Taylor polynomial','数値':'Value','CIAAWの元素情報':'Element information at CIAAW',
 '水素分子（構成原子の質量和、結合による差を無視）':'Hydrogen molecule (sum of constituent atomic masses; binding mass defect omitted)',
 '重水素分子（構成原子の質量和、結合による差を無視）':'Deuterium molecule (sum of constituent atomic masses; binding mass defect omitted)',
 'は原子ごと':'per atom','質量数 A':'Mass number A','実データ：':'Measured data: ','基準 ':'Reference ',
 'RI / MA / DB対応。TXTは未対応。0振幅は −∞ dB（描画は下端）。':'Supports RI / MA / DB. TXT is not supported. Zero magnitude is −∞ dB (drawn at the lower boundary).',
 'をTeXでコピー':' — copy TeX','の数値をコピー':' — copy value','をコピーしました。':' copied.','をコピーしました':' copied','コピーできませんでした。もう一度お試しください。':'Could not copy. Please retry.','のコピーに失敗しました。再試行':' — copy failed; retry','コピーできませんでした。':'Could not copy.',
 '式が長すぎるため、この階数の記号式は表示できません。':'The expression is too long to show symbolically at this order.','指定した展開点と次数ではTaylor係数を計算できません。':'Cannot calculate Taylor coefficients at this expansion point and order.',
 '指定した範囲に描画できる結果がありません。':'No plottable result in this range.','この表示範囲ではFourier部分和を描画できません。':'Cannot plot the Fourier partial sum in this range.','この表示範囲では結果の曲線を描画できません。':'Cannot plot the result curve in this range.','比較線を描画できない区間があります。':'Some intervals of the comparison curve cannot be plotted.',
 '取込エラー：':'Import error: ','テーマを作成して始めましょう':'Create a theme to start','テーマを検索':'Search themes','タスクを検索':'Search tasks','名前を変更':'Rename','期間':'Date range','完了':'Complete','未着手':'Not started','進行中':'In progress','マイルストーン':'Milestone','タスクの詳細':'Task details','テーマの詳細':'Theme details',
 'データを読み込めませんでした。':'Could not load data.','Ganttの応答を確認できません。タブを開き直してください。':'Gantt is not responding. Reopen the tab.','Ganttの読込・保存エラーを解消してから取り込んでください。':'Resolve Gantt load/save errors before importing.','作成中の項目の名前を確定してから取り込んでください。':'Finish naming the new item before importing.','保存が完了してから、もう一度取り込んでください。':'Wait for saving to finish, then retry the import.','旧プレビューの保存データはありません。':'No saved data from the previous preview.','画面の再読込が完了しません。データは保存済みです。':'The view did not finish reloading. Data has been saved.','コピーを取り込みました。':'Imported the copy.'
 });
 const replacements=[['表示中：','Displaying: '],['読込エラー（','Load error ('],['保存エラー：','Save error: '],['未設定のパラメータ：','Unset parameters: '],['未定義の記号：','Undefined symbols: '],['候補：','Candidates: '],['系列を表示中','series displayed'],['を挿入',': insert'],['件一致','matches'],['原子番号 Z = ','Atomic number Z = '],['質量数 A = ','Mass number A = '],['右Y）','right Y)'],['左Y）','left Y)'],['（直前の式を表示中）','(showing previous expression)']];
 const fragments=Object.entries(dictionary).filter(([key])=>key.length>=3&&/[ぁ-んァ-ヶ一-龯]/.test(key)).sort((a,b)=>b[0].length-a[0].length);
 function translate(text){
   const trimmed=text.trim(),padding=text.match(/^\s*/)[0],tail=text.match(/\s*$/)[0];
   if(language==='ja')return reverseEnglish[trimmed]?padding+reverseEnglish[trimmed]+tail:text;
   let result=dictionary[trimmed];
   if(result!==undefined)return padding+result+tail;
   if(!/[ぁ-んァ-ヶ一-龯]/.test(text))return text;
   const particle=window.iDeskReference?.catalog?.find(p=>p.name===trimmed);if(particle)return padding+particle.label+tail;
   const element=window.iDeskReference?.elements?.find(p=>p[3]===trimmed);if(element)return padding+element[2]+tail;
   result=text;
   for(const [a,b] of replacements)result=result.split(a).join(b);
   // Handle dynamic quantities without translating user-entered expressions or filenames.
   result=result.replace(/^(\s*)物理定数\s*·/,'$1Physical constants ·').replace(/^(\s*)[＋+] 系列を追加/,'$1+ Add series');
   for(const [a,b] of fragments)result=result.split(a).join(b);
   result=result.replace(/(\d+)元素/g,'$1 elements').replace(/([spdf])ブロック/g,'$1-block').replace(/(\d+)点/g,'$1 points').replace(/中心 /g,'Center ').replace(/（同位体による）/g,'(depends on isotope)');
   const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
   result=result.replace(/(\d{4})年(\d{1,2})月/g,(_,year,month)=>months[Number(month)-1]+' '+year).replace(/^(\d{1,2})月$/,(_,month)=>months[Number(month)-1]);
   return result.replace(/^値 \(/,'Value (');
 }
 function excluded(element){return element?.closest('script,style,textarea,input,math,.toolLabel,[data-tab],#colorHex,[contenteditable],[data-user-content]')||(embedded&&!element?.closest('[class*="_header_"]')&&element?.closest('.idesk-gantt-title,[class*="_name_"],[class*="_themeName_"],[class*="_taskName_"],[class*="_sheetName_"],[class*="_labelName_"],[class*="_notes_"]'));}
 function apply(){
   scheduled=false;if(!document.body)return;document.documentElement.lang=language;
   const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
   while((node=walker.nextNode())){
     const parent=node.parentElement;if(!parent||excluded(parent)||!node.data.trim())continue;
     let state=originals.get(node);if(!state||node.data!==state.last){state={source:node.data,last:node.data};originals.set(node,state);}
     if(parent.tagName==='OPTION'&&!parent.hasAttribute('value'))parent.setAttribute('value',parent.value);
     const value=translate(state.source);if(node.data!==value)node.data=value;state.last=value;
   }
   for(const el of document.querySelectorAll('[aria-label],[title],[placeholder]')){
     if(excluded(el)&&!el.matches('input,textarea'))continue;let map=attributes.get(el);if(!map){map={};attributes.set(el,map);}
     for(const attr of ['aria-label','title','placeholder']){
       const current=el.getAttribute(attr);if(current===null)continue;let state=map[attr];if(!state||state.last!==current)state=map[attr]={source:current,last:current};
       const value=translate(state.source);if(value!==current)el.setAttribute(attr,value);state.last=value;
     }
   }
 }
 function set(value){
   if(!['ja','en'].includes(value))return;language=value;
   if(!embedded){try{localStorage.setItem('idesk.language',language);}catch{}document.getElementById('languageControl').value=language;document.getElementById('researchGantt')?.contentWindow?.postMessage({channel:'idesk-language',language},'*');}
   apply();window.dispatchEvent(new CustomEvent('idesk-language-change',{detail:language}));
 }
 const schedule=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(apply);}};
 window.iDeskLanguage=Object.freeze({get:()=>language,set,translate,apply});
 window.addEventListener('message',event=>{
   if(embedded&&event.source===parent&&event.data?.channel==='idesk-language')set(event.data.language);
   if(!embedded&&event.source===document.getElementById('researchGantt')?.contentWindow&&event.data?.channel==='idesk-language-request')event.source.postMessage({channel:'idesk-language',language},'*');
 });
 function start(){
   if(!embedded){const select=document.createElement('select');select.id='languageControl';select.setAttribute('aria-label','Language');select.replaceChildren(new Option('日本語','ja'),new Option('English','en'));select.value=language;select.oninput=()=>set(select.value);document.querySelector('header.toolbar')?.append(select);}
   new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder']});
   apply();if(embedded)parent.postMessage({channel:'idesk-language-request'},'*');
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
