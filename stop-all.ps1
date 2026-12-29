# =============================================================================
# PulseCare Local Full-Stack Shutdown Script (PowerShell)
# Cleanly stops local Frontend (:5173), Backend (:8080), AI Service (:8001)
# process trees, plus Docker Compose services (Postgres, Redis, Kafka, etc.).
# Preserves all Docker volumes and database data.
# =============================================================================
param(
    [switch]$KeepInfra
)

$ErrorActionPreference = "Continue"
$rootDir     = $PSScriptRoot
$composeFile = Join-Path $rootDir "docker\docker-compose.yml"

Write-Host "=====================================================" -ForegroundColor Yellow
Write-Host " Stopping PulseCare Local Full-Stack System          " -ForegroundColor Yellow
Write-Host "=====================================================" -ForegroundColor Yellow

function Stop-ProcessTree([int]$TargetPid, [string]$Reason) {
    if ($TargetPid -le 0 -or $TargetPid -eq $PID) { return }
    $proc = Get-Process -Id $TargetPid -ErrorAction SilentlyContinue
    if (-not $proc) { return }
    cmd /c "taskkill /T /F /PID $TargetPid" *> $null
    Write-Host "  - Stopped PID $TargetPid ($($proc.ProcessName)) [$Reason]" -ForegroundColor Gray
}

# 1. Stop any PulseCare launcher PowerShell windows (including uvicorn reloaders / mvnw wrappers)
Write-Host "`n[1/3] Stopping PulseCare app launcher processes..." -ForegroundColor Yellow
$patterns = @(
    "PulseCare Backend (:8080)",
    "PulseCare AI Service (:8001)",
    "PulseCare Frontend (:5173)"
)
$procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue
foreach ($p in $procs) {
    if ($p.ProcessId -eq $PID -or -not $p.CommandLine) { continue }
    foreach ($pat in $patterns) {
        if ($p.CommandLine.Contains($pat)) {
            Stop-ProcessTree -TargetPid $p.ProcessId -Reason $pat
            break
        }
    }
    # Catch uvicorn reloader parent spawned directly in apps\ai-service
    if ($p.CommandLine -match 'apps[\\/]ai-service' -and $p.CommandLine -match 'uvicorn') {
        Stop-ProcessTree -TargetPid $p.ProcessId -Reason "uvicorn ai-service"
    }
}

# 2. Stop any remaining listeners on ports 5173, 8080, 8001
Write-Host "`n[2/3] Clearing local dev ports (5173, 8080, 8001)..." -ForegroundColor Yellow
foreach ($port in @(5173, 8080, 8001)) {
    $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($conns) {
        $pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
        foreach ($ownerPid in $pids) {
            Stop-ProcessTree -TargetPid $ownerPid -Reason "port $port"
        }
    } else {
        Write-Host "  - Port $port already free" -ForegroundColor DarkGray
    }
}

# 3. Stop Docker containers (preserves named volumes/data)
Write-Host "`n[3/3] Stopping Docker containers..." -ForegroundColor Yellow
if ($KeepInfra) {
    Write-Host "  - Keeping Docker infrastructure running (-KeepInfra specified)." -ForegroundColor Cyan
} else {
    docker info *> $null
    if ($LASTEXITCODE -eq 0) {
        if (Test-Path $composeFile) {
            docker compose -f "$composeFile" --profile full --profile storage stop
        } else {
            foreach ($c in @("healthcare-frontend", "healthcare-backend", "healthcare-ai-service", "healthcare-minio", "healthcare-kafka", "healthcare-redis", "healthcare-postgres")) {
                docker stop $c *> $null
            }
        }
    } else {
        Write-Host "  - Docker Desktop is not running; skipping container stop." -ForegroundColor DarkGray
    }
}

Start-Sleep -Seconds 2
Write-Host "`nVerification:" -ForegroundColor Cyan
$allClean = $true
$checkPorts = if ($KeepInfra) { @(5173, 8080, 8001) } else { @(5173, 8080, 8001, 5432, 6379, 9092) }
foreach ($port in $checkPorts) {
    $listening = (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Measure-Object).Count -gt 0
    if ($listening) {
        Write-Host "  [WARN] Port $port is still listening" -ForegroundColor Red
        $allClean = $false
    } else {
        Write-Host "  [OK]   Port $port stopped" -ForegroundColor Green
    }
}

if ($allClean) {
    Write-Host "`n=====================================================" -ForegroundColor Green
    Write-Host " All PulseCare services stopped cleanly!             " -ForegroundColor Green
    Write-Host "=====================================================" -ForegroundColor Green
    Write-Host "To start everything again, double-click: start-all.bat" -ForegroundColor Cyan
    exit 0
} else {
    Write-Host "`nWARNING: Some ports are still in use. Re-run stop-all.bat or close remaining terminals." -ForegroundColor Yellow
    exit 1
}
