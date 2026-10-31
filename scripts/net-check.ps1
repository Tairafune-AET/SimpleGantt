# 外部通信の確認（SPEC A2・docs/network-check.md）。
# Research Gantt の全プロセスの TCP 接続を 5 秒ごとに見て、外向き（ループバック・待ち受け以外）を net-log.txt に書く。
# 実行は同じフォルダーの net-check.cmd をダブルクリック（実行ポリシーで .ps1 が止められる PC でも動く）。
#   -Minutes  監視する分数（既定 30）
#   -Interval 間隔の秒数（既定 5）
#   -Name     見るプロセス名（既定 'Research Gantt'。スクリプト自体の確認用）

param(
  [double]$Minutes = 30,
  [int]$Interval = 5,
  [string]$Name = 'Research Gantt'
)

$log = Join-Path $PSScriptRoot 'net-log.txt'
$ignore = '0.0.0.0', '::', '127.0.0.1', '::1'
$start = Get-Date
$end = $start.AddMinutes($Minutes)
$found = 0
$checks = 0
$seenApp = $false

"=== 開始 $($start.ToString('yyyy-MM-dd HH:mm:ss'))（$Minutes 分・$Interval 秒ごと） ===" | Add-Content $log -Encoding UTF8
Write-Host "$Name の外向き接続を $Minutes 分間記録します。記録先: $log"
Write-Host '途中でやめるときは Ctrl+C。'

while ((Get-Date) -lt $end) {
  $ids = @(Get-Process $Name -ErrorAction SilentlyContinue | ForEach-Object Id)
  if ($ids.Count -gt 0) {
    $seenApp = $true
    $checks++
    $rows = @(Get-NetTCPConnection -ErrorAction SilentlyContinue |
        Where-Object { $_.OwningProcess -in $ids -and $_.RemoteAddress -notin $ignore })
    if ($rows.Count -gt 0) {
      $found += $rows.Count
      $time = Get-Date -Format 'HH:mm:ss'
      $rows | ForEach-Object {
        "$time  pid=$($_.OwningProcess)  $($_.RemoteAddress):$($_.RemotePort)  $($_.State)"
      } | Add-Content $log -Encoding UTF8
      Write-Host "[$time] 外向きの接続 $($rows.Count) 件（net-log.txt に記録）" -ForegroundColor Red
    }
  }
  $left = [math]::Ceiling(($end - (Get-Date)).TotalMinutes)
  $state = if ($ids.Count -gt 0) { "起動中（$($ids.Count) プロセス）" } else { '起動していません' }
  Write-Progress -Activity "$Name の外向き接続を記録中" -Status "残り約 $left 分 / アプリ: $state / 外向き: $found 件"
  Start-Sleep -Seconds $Interval
}
Write-Progress -Activity "$Name の外向き接続を記録中" -Completed

$stop = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
$summary = "=== 終了 $stop  確認 $checks 回・外向きの接続 $found 件 ==="
$summary | Add-Content $log -Encoding UTF8
Write-Host ''
Write-Host $summary
if (-not $seenApp) {
  Write-Host 'アプリが一度も起動していませんでした。起動してからやり直してください。' -ForegroundColor Yellow
} elseif ($found -eq 0) {
  Write-Host '合格: 外向きの接続は 0 件でした。' -ForegroundColor Green
} else {
  Write-Host "不合格: 外向きの接続が $found 件ありました。net-log.txt を送ってください。" -ForegroundColor Red
}
