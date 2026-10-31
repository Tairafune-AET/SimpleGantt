; Research Gantt のインストーラーとアンインストーラーの画面（SPEC A7、デザイン案「インストーラー」）。
; electron-builder の NSIS テンプレートに nsis.include で差し込む。インストーラーとアンインストーラーで
; 2 回読まれるので、変数と関数はマクロの中に置く（使わない側で警告＝エラーにならないように）。
;   1. ようこそ … 標準のようこそページ（サイドバー付き）の文言を差し替える
;   2. インストール先とショートカット … 自前のページ（フォルダー・参照・デスクトップのチェック）
;   3. 完了 … 標準の完了ページ（「今すぐ起動する」既定オン）
;   4. アンインストール … ようこそページに「データも削除する」チェック（既定オフ）を足す
; インストールはユーザー単位に固定し、「すべてのユーザー / 自分だけ」の選択ページは出さない。

; ウィンドウのタイトル（デザイン案: 「Research Gantt 1.1.0 セットアップ」「Research Gantt のアンインストール」）
!macro customHeader
  Caption "${PRODUCT_NAME} ${VERSION} セットアップ"
  UninstallCaption "${PRODUCT_NAME} のアンインストール"
!macroend

!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "${PRODUCT_NAME} をインストールします"
  !define MUI_WELCOMEPAGE_TEXT "研究テーマとタスクを管理するローカルのガントチャートです。インターネットには接続せず、データはこの PC の中にだけ保存されます。$\r$\n$\r$\nインストール直後は空のワークスペース「Workspace1」から始まります。"
  !insertmacro MUI_PAGE_WELCOME
!macroend

; ── 2. インストール先とショートカット ──
; electron-builder の標準（MUI_PAGE_DIRECTORY）にはデスクトップのチェックを置けないので、同じ働きを自前で作る。
; 選んだフォルダーが「Research Gantt」で終わらなければ付け足す（標準の instFilesPre と同じ規則）
!macro customPageAfterChangeDir
  ; rgNoDesktop: 空 = デスクトップに作る（既定）、1 = 作らない
  Var rgDirInput
  Var rgDesktopCheck
  Var rgNoDesktop

  Page custom rgDirPageShow rgDirPageLeave

  Function rgDirPageShow
    ${if} ${isUpdated}
      Abort
    ${endif}
    !insertmacro MUI_HEADER_TEXT "インストール先" "このユーザーだけにインストールします（管理者権限は不要です）。"
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateLabel} 0 0 100% 12u "インストール先フォルダー"
    Pop $0
    ${NSD_CreateDirRequest} 0 14u -62u 14u "$INSTDIR"
    Pop $rgDirInput
    ${NSD_CreateBrowseButton} -58u 13u 58u 16u "参照…"
    Pop $0
    ${NSD_OnClick} $0 rgDirPageBrowse
    ${NSD_CreateCheckbox} 0 44u 100% 12u "デスクトップにショートカットを作る"
    Pop $rgDesktopCheck
    ${if} $rgNoDesktop == "1"
      ${NSD_Uncheck} $rgDesktopCheck
    ${else}
      ${NSD_Check} $rgDesktopCheck
    ${endif}
    ; 次がインストールなので、ボタンは「インストール」
    GetDlgItem $0 $HWNDPARENT 1
    SendMessage $0 ${WM_SETTEXT} 0 "STR:$(^InstallBtn)"
    nsDialogs::Show
  FunctionEnd

  Function rgDirPageBrowse
    ${NSD_GetText} $rgDirInput $0
    nsDialogs::SelectFolderDialog "インストール先フォルダーを選んでください" "$0"
    Pop $0
    ${if} $0 != error
      ${NSD_SetText} $rgDirInput "$0"
    ${endif}
  FunctionEnd

  Function rgDirPageLeave
    ${NSD_GetText} $rgDirInput $0
    ${NSD_GetState} $rgDesktopCheck $1
    ${if} $1 == ${BST_CHECKED}
      StrCpy $rgNoDesktop ""
    ${else}
      StrCpy $rgNoDesktop "1"
    ${endif}
    ${if} $0 == ""
      MessageBox MB_ICONEXCLAMATION|MB_OK "インストール先フォルダーを入力してください。"
      Abort
    ${endif}
    ; 末尾の「\」を外してから、最後がアプリ名のフォルダーかを見る
    StrCpy $1 $0 1 -1
    ${if} $1 == "\"
      StrCpy $0 $0 -1
    ${endif}
    StrLen $2 "\${APP_FILENAME}"
    IntOp $2 0 - $2
    StrCpy $1 $0 "" $2
    ${if} $1 != "\${APP_FILENAME}"
      StrCpy $0 "$0\${APP_FILENAME}"
    ${endif}
    StrCpy $INSTDIR $0
  FunctionEnd
!macroend

; デスクトップのチェックを外したときは、テンプレートが作ったショートカットを消す（スタート メニューは常に作る）
!macro customInstall
  ${ifNot} ${isUpdated}
  ${andIf} $rgNoDesktop == "1"
    WinShell::UninstShortcut "$newDesktopLink"
    Delete "$newDesktopLink"
    System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  ${endIf}
!macroend

; ── 3. 完了 ──
!macro customFinishPage
  ; テンプレートの StartApp マクロは変数を宣言するので（インストール節でも使われ二重になる）、同じ処理を直接書く
  Function rgStartApp
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" ""
  FunctionEnd

  !define MUI_FINISHPAGE_TITLE "インストールが完了しました"
  !define MUI_FINISHPAGE_TEXT "スタート メニューまたはデスクトップのアイコンから起動できます。"
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_TEXT "${PRODUCT_NAME} を今すぐ起動する"
  !define MUI_FINISHPAGE_RUN_FUNCTION "rgStartApp"
  !insertmacro MUI_PAGE_FINISH
!macroend

; ── 4. アンインストール ──
; チェックを入れたときだけ %APPDATA%\Research Gantt（gantt.json・backups・window-state.json・settings.json・Chromium）を消す。
; 上書きインストールで旧版のアンインストーラーが走るとき（--updated）と、黙って実行するとき（/S）は消さない
!macro customUnWelcomePage
  ; rgDeleteData: 空 = 残す（既定）、1 = 消す
  Var rgDeleteCheck
  Var rgDeleteData

  !define MUI_WELCOMEPAGE_TITLE "${PRODUCT_NAME} を削除します"
  !define MUI_WELCOMEPAGE_TEXT "アプリ本体とショートカットを削除します。ワークスペースのデータ（%APPDATA%\${PRODUCT_NAME}）は、チェックを入れたときだけ削除します。"
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW un.rgUnWelcomeShow
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE un.rgUnWelcomeLeave
  !insertmacro MUI_UNPAGE_WELCOME

  Function un.rgUnWelcomeShow
    ; ようこそページの説明文の下（サイドバーの右）にチェックを置く
    ${NSD_CreateCheckbox} 120u 150u -130u 12u "ワークスペースのデータとバックアップも削除する"
    Pop $rgDeleteCheck
    SetCtlColors $rgDeleteCheck "" "${MUI_BGCOLOR}"
    ${if} $rgDeleteData == "1"
      ${NSD_Check} $rgDeleteCheck
    ${endif}
    ; 次は削除の実行なので、ボタンは「アンインストール」
    GetDlgItem $0 $HWNDPARENT 1
    SendMessage $0 ${WM_SETTEXT} 0 "STR:$(^UninstallBtn)"
  FunctionEnd

  Function un.rgUnWelcomeLeave
    ${NSD_GetState} $rgDeleteCheck $0
    ${if} $0 == ${BST_CHECKED}
      StrCpy $rgDeleteData "1"
    ${else}
      StrCpy $rgDeleteData ""
    ${endif}
  FunctionEnd
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
  ${andIfNot} ${Silent}
  ${andIf} $rgDeleteData == "1"
    SetShellVarContext current
    RMDir /r "$APPDATA\${PRODUCT_NAME}"
  ${endIf}
!macroend
