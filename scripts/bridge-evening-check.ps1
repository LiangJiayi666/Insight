$ErrorActionPreference = 'Stop'
# Retry only the cloud upload; never send a chat message or call a model.
$root = Split-Path $PSScriptRoot -Parent
$config = Get-Content -LiteralPath (Join-Path $root 'config/settings.json') -Raw | ConvertFrom-Json
$now = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow, 'China Standard Time')
$start = [TimeSpan]::Parse($config.deliveryLocalTime)
$deadline = $now.Date.Add($start).AddHours(3)
if ($now.TimeOfDay -lt $start -or $now.DateTime -ge $deadline) { exit 0 }
$date = $now.AddDays(-1).ToString('yyyy-MM-dd')
$file = Join-Path $root "data\delivery-ledger\$date-drive.json"
while ([TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow, 'China Standard Time').DateTime -lt $deadline) {
    if (Test-Path -LiteralPath $file) {
        try {
            $record = Get-Content -LiteralPath $file -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($record.status -in @('uploaded', 'uncertain', 'uploading')) { exit 0 }
        } catch { exit 1 }
    }
    & node (Join-Path $root 'scripts/upload-daily-drive.mjs') $date
    Start-Sleep -Seconds 600
}
