$ErrorActionPreference = 'Stop'
# Local-only watchdog: no model calls and no Feishu messages.
$root = Split-Path $PSScriptRoot -Parent
$config = Get-Content -LiteralPath (Join-Path $root 'config/settings.json') -Raw | ConvertFrom-Json
$now = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow, 'China Standard Time')
$start = [TimeSpan]::Parse($config.deliveryLocalTime)
$deadline = $now.Date.Add($start).AddHours(3)
if ($now.TimeOfDay -lt $start -or $now.DateTime -ge $deadline) { exit 0 }
$date = $now.AddDays(-1).ToString('yyyy-MM-dd')
while ([TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow, 'China Standard Time').DateTime -lt $deadline) {
$done = $true
foreach ($kind in @('cost', 'daily')) {
    $file = Join-Path $root "data\delivery-ledger\$(if ($kind -eq 'cost') { "$date-published-cost" } else { "$date-daily" }).json"
    if (!(Test-Path -LiteralPath $file)) { $done = $false; break }
    try {
        $record = Get-Content -LiteralPath $file -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($record.status -ne 'sent' -or ($kind -eq 'daily' -and ($record.kind -ne 'file' -or $record.editionDate -ne $date))) { $done = $false; break }
    } catch { $done = $false; break }
}
if ($done) { exit 0 }
$task = Get-ScheduledTask -TaskName 'Pi-Feishu-Bridge'
if ($task.State -ne 'Running') { Start-ScheduledTask -TaskName 'Pi-Feishu-Bridge' }
Start-Sleep -Seconds 600
}
