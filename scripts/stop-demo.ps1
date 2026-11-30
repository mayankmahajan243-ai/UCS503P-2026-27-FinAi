$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$PidsFile = Join-Path $RepoRoot "logs\demo.pids.json"

if (-not (Test-Path $PidsFile)) {
    Write-Host "No tracked demo PIDs found at $PidsFile."
    exit 0
}

$data = Get-Content $PidsFile -Raw | ConvertFrom-Json
foreach ($prop in $data.PSObject.Properties) {
    $name = $prop.Name
    $procId = [int]$prop.Value
    $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($proc) {
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        Write-Host "[STOPPED] $name (PID $procId)"
    } else {
        Write-Host "[SKIP] $name (PID $procId already exited)"
    }
}

Remove-Item $PidsFile -Force -ErrorAction SilentlyContinue
Write-Host "Demo processes cleaned up."
