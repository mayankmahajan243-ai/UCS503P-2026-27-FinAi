param(
    [switch]$RebuildBackend,
    [switch]$NoWait,
    [switch]$KeepAlive
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$LogsDir  = Join-Path $RepoRoot "logs"
$PidsFile = Join-Path $LogsDir "demo.pids.json"
$Utf8NoBom = New-Object System.Text.UTF8Encoding $false

New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null

function Load-DotEnv([string]$Path) {
    if (-not (Test-Path $Path)) { return }
    Get-Content $Path | ForEach-Object {
        $line = $_.Trim()
        if (-not $line -or $line.StartsWith("#")) { return }
        $idx = $line.IndexOf("=")
        if ($idx -lt 1) { return }
        $k = $line.Substring(0, $idx).Trim()
        $v = $line.Substring($idx + 1).Trim()
        [Environment]::SetEnvironmentVariable($k, $v, "Process")
    }
}

function Test-PortOpen([string]$HostName, [int]$Port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $ar = $client.BeginConnect($HostName, $Port, $null, $null)
        $ok = $ar.AsyncWaitHandle.WaitOne(800, $false)
        if ($ok -and $client.Connected) {
            $client.EndConnect($ar)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

function Get-HttpBody([string]$Url) {
    try {
        $req = [System.Net.WebRequest]::Create($Url)
        $req.Method = "GET"
        $req.Timeout = 2000
        $req.Proxy = $null
        $resp = $req.GetResponse()
        $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
        $body = $reader.ReadToEnd()
        $reader.Close()
        $resp.Close()
        return @{ Ok = $true; Body = $body }
    } catch {
        return @{ Ok = $false; Body = "" }
    }
}

function Wait-Http([string]$Name, [string]$Url, [string]$MatchText, [int]$TimeoutSec, [System.Diagnostics.Process]$Proc, [string]$ErrLog) {
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
        if ($Proc -and $Proc.HasExited) {
            Write-Host "[ERROR] $Name exited prematurely with code $($Proc.ExitCode)." -ForegroundColor Red
            if (Test-Path $ErrLog) { Get-Content $ErrLog -Tail 30 }
            exit 1
        }
        $res = Get-HttpBody $Url
        if ($res.Ok -and (-not $MatchText -or $res.Body -like "*$MatchText*")) {
            return $true
        }
        Start-Sleep -Milliseconds 700
    }
    Write-Host "[ERROR] Timed out waiting for $Name at $Url" -ForegroundColor Red
    if (Test-Path $ErrLog) { Get-Content $ErrLog -Tail 30 }
    exit 1
}

function Find-JavaExe {
    $candidates = @(
        $env:JAVA_HOME,
        "C:\Users\HP\.jdks\ms-21.0.9",
        "C:\Program Files\Java\jdk-21"
    ) | Where-Object { $_ }
    foreach ($homeDir in $candidates) {
        $exe = Join-Path $homeDir "bin\java.exe"
        if (Test-Path $exe) {
            [Environment]::SetEnvironmentVariable("JAVA_HOME", $homeDir, "Process")
            return $exe
        }
    }
    $cmd = Get-Command java -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    throw "Java 21 executable not found. Set JAVA_HOME to your JDK 21 path."
}

function Find-MvnCmd {
    $cmd = Get-Command mvn -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $ij = "C:\Program Files\JetBrains\IntelliJ IDEA 2025.3.1\plugins\maven\lib\maven3\bin\mvn.cmd"
    if (Test-Path $ij) { return $ij }
    $wrapper = Get-ChildItem "C:\Users\HP\.m2\wrapper\dists" -Recurse -Filter "mvn.cmd" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($wrapper) { return $wrapper.FullName }
    throw "Maven (mvn.cmd) not found."
}

Write-Host "=== FinSight AI Demo Launcher ===" -ForegroundColor Cyan

# 1. Load environment variables
Load-DotEnv (Join-Path $RepoRoot ".env")

# 2. Check PostgreSQL
if (-not (Test-PortOpen "127.0.0.1" 5432)) {
    Write-Host "[ERROR] PostgreSQL is not listening on localhost:5432. Start PostgreSQL service and retry." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] PostgreSQL listening on localhost:5432" -ForegroundColor Green

# 3. Ensure AI Service (port 9000)
$trackedPids = @{}
$aiPort = 9000
$aiHealth = Get-HttpBody "http://127.0.0.1:$aiPort/health"
if ($aiHealth.Ok -and $aiHealth.Body -like "*finsight-ai*") {
    Write-Host "[OK] AI Service already running on http://localhost:$aiPort" -ForegroundColor Green
} else {
    $pyExe = Join-Path $RepoRoot "ai-service\.venv\Scripts\python.exe"
    if (-not (Test-Path $pyExe)) { throw "AI service virtualenv python not found at $pyExe" }
    $aiOut = Join-Path $LogsDir "ai-service.log"
    $aiErr = Join-Path $LogsDir "ai-service.err.log"
    $aiProc = Start-Process -FilePath $pyExe `
        -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "$aiPort" `
        -WorkingDirectory (Join-Path $RepoRoot "ai-service") `
        -RedirectStandardOutput $aiOut `
        -RedirectStandardError $aiErr `
        -WindowStyle Hidden `
        -PassThru
    $trackedPids["ai_service"] = $aiProc.Id
    if (-not $NoWait) {
        Wait-Http "AI Service" "http://127.0.0.1:$aiPort/health" "finsight-ai" 30 $aiProc $aiErr | Out-Null
    }
    Write-Host "[OK] AI Service started on http://localhost:$aiPort (PID $($aiProc.Id))" -ForegroundColor Green
}

# 4. Pick Backend Port (avoid colliding with non-FinSight apps like JavaLab on 8080)
$backendPort = if ($env:SERVER_PORT) { [int]$env:SERVER_PORT } else { 8081 }
$backendAlreadyUp = $false
$probe = Get-HttpBody "http://127.0.0.1:$backendPort/api/health"
if ($probe.Ok -and $probe.Body -like "*finsight-backend*") {
    $backendAlreadyUp = $true
} elseif (Test-PortOpen "127.0.0.1" $backendPort) {
    while (Test-PortOpen "127.0.0.1" $backendPort) {
        $check = Get-HttpBody "http://127.0.0.1:$backendPort/api/health"
        if ($check.Ok -and $check.Body -like "*finsight-backend*") {
            $backendAlreadyUp = $true
            break
        }
        $backendPort++
    }
}

if ($backendAlreadyUp) {
    Write-Host "[OK] Backend already running on http://localhost:$backendPort" -ForegroundColor Green
} else {
    $javaExe = Find-JavaExe
    $backendDir = Join-Path $RepoRoot "backend"
    $jarPath = Join-Path $backendDir "target\fintech-backend-1.0.0.jar"

    $needsBuild = $RebuildBackend -or (-not (Test-Path $jarPath))
    if (-not $needsBuild) {
        $jarTime = (Get-Item $jarPath).LastWriteTimeUtc
        $newerSrc = Get-ChildItem (Join-Path $backendDir "src"), (Join-Path $backendDir "pom.xml") -Recurse -File |
            Where-Object { $_.LastWriteTimeUtc -gt $jarTime } | Select-Object -First 1
        if ($newerSrc) { $needsBuild = $true }
    }

    if ($needsBuild) {
        Write-Host "[BUILD] Packaging Spring Boot backend JAR..." -ForegroundColor Yellow
        $mvnCmd = Find-MvnCmd
        Push-Location $backendDir
        try {
            & $mvnCmd -B package -DskipTests
            if ($LASTEXITCODE -ne 0) { throw "Maven package failed with exit code $LASTEXITCODE" }
        } finally {
            Pop-Location
        }
    }

    $beOut = Join-Path $LogsDir "backend.log"
    $beErr = Join-Path $LogsDir "backend.err.log"
    $beProc = Start-Process -FilePath $javaExe `
        -ArgumentList "-jar", $jarPath, "--server.port=$backendPort" `
        -WorkingDirectory $backendDir `
        -RedirectStandardOutput $beOut `
        -RedirectStandardError $beErr `
        -WindowStyle Hidden `
        -PassThru
    $trackedPids["backend"] = $beProc.Id
    if (-not $NoWait) {
        Wait-Http "Spring Boot Backend" "http://127.0.0.1:$backendPort/api/health" "finsight-backend" 60 $beProc $beErr | Out-Null
    }
    Write-Host "[OK] Backend started on http://localhost:$backendPort (PID $($beProc.Id))" -ForegroundColor Green
}

# 5. Sync frontend/.env with active backend port & ensure Vite Frontend (port 5173)
$frontendDir = Join-Path $RepoRoot "frontend"
$frontendEnv = Join-Path $frontendDir ".env"
$desiredApiLine = "VITE_API_URL=http://localhost:$backendPort/api"
$existingEnv = if (Test-Path $frontendEnv) { (Get-Content $frontendEnv -Raw).Trim() } else { "" }
if ($existingEnv -ne $desiredApiLine) {
    [System.IO.File]::WriteAllText($frontendEnv, "$desiredApiLine`n", $Utf8NoBom)
}

$fePort = 5173
$feProbe = Get-HttpBody "http://127.0.0.1:$fePort/"
if ($feProbe.Ok -and $feProbe.Body -like "*FinSight*") {
    Write-Host "[OK] Frontend already running on http://localhost:$fePort" -ForegroundColor Green
} else {
    $nodeCmd = Get-Command node -ErrorAction Stop
    $viteJs = Join-Path $frontendDir "node_modules\vite\bin\vite.js"
    if (-not (Test-Path $viteJs)) { throw "Vite entrypoint not found at $viteJs. Run 'npm.cmd install' in frontend first." }
    $feOut = Join-Path $LogsDir "frontend.log"
    $feErr = Join-Path $LogsDir "frontend.err.log"
    $feProc = Start-Process -FilePath $nodeCmd.Source `
        -ArgumentList $viteJs, "--port", "$fePort", "--host" `
        -WorkingDirectory $frontendDir `
        -RedirectStandardOutput $feOut `
        -RedirectStandardError $feErr `
        -WindowStyle Hidden `
        -PassThru
    $trackedPids["frontend"] = $feProc.Id
    if (-not $NoWait) {
        Wait-Http "React Frontend" "http://127.0.0.1:$fePort/" "" 30 $feProc $feErr | Out-Null
    }
    Write-Host "[OK] Frontend started on http://localhost:$fePort (PID $($feProc.Id))" -ForegroundColor Green
}

if ($trackedPids.Count -gt 0) {
    $merged = @{}
    if (Test-Path $PidsFile) {
        try {
            $old = Get-Content $PidsFile -Raw | ConvertFrom-Json
            foreach ($prop in $old.PSObject.Properties) { $merged[$prop.Name] = $prop.Value }
        } catch {}
    }
    foreach ($k in $trackedPids.Keys) { $merged[$k] = $trackedPids[$k] }
    [System.IO.File]::WriteAllText($PidsFile, ($merged | ConvertTo-Json), $Utf8NoBom)
}

Write-Host ""
Write-Host "FinSight AI is live for testing & demo:" -ForegroundColor Cyan
Write-Host "  Frontend UI : http://localhost:$fePort"
Write-Host "  Backend API : http://localhost:$backendPort/api/health"
Write-Host "  AI Service  : http://localhost:$aiPort/health"
Write-Host "  Demo Login  : demo-user / finsight2026"

if ($KeepAlive) {
    Write-Host "ALL_SERVICES_READY"
    try {
        while ($true) {
            Start-Sleep -Seconds 5
            foreach ($entry in $trackedPids.GetEnumerator()) {
                $p = Get-Process -Id $entry.Value -ErrorAction SilentlyContinue
                if (-not $p -or $p.HasExited) {
                    Write-Host "[WARN] Service $($entry.Key) (PID $($entry.Value)) exited." -ForegroundColor Yellow
                    exit 1
                }
            }
        }
    } finally {
        foreach ($entry in $trackedPids.GetEnumerator()) {
            Stop-Process -Id $entry.Value -Force -ErrorAction SilentlyContinue
        }
    }
}
