# =============================================================================
# PulseCare Local Full-Stack Startup Script (PowerShell)
# Starts: PostgreSQL (:5432), Redis (:6379), Local Apache Kafka (:9092),
#         Spring Boot Backend (:8080), FastAPI AI Service (:8001),
#         and Vite React Frontend (:5173).
# =============================================================================
param(
    [switch]$Hidden
)

$ErrorActionPreference = "Stop"
$rootDir      = $PSScriptRoot
$composeFile  = Join-Path $rootDir "docker\docker-compose.yml"
$backendDir   = Join-Path $rootDir "apps\backend"
$backendEnv   = Join-Path $backendDir ".env"
$backendExEnv = Join-Path $backendDir ".env.example"
$aiDir        = Join-Path $rootDir "apps\ai-service"
$aiVenvPy     = Join-Path $aiDir ".venv\Scripts\python.exe"
$frontendDir  = Join-Path $rootDir "apps\frontend"

function Test-PortListening([int]$Port) {
    return ((Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Measure-Object).Count -gt 0)
}

function Test-HttpOk([string]$Url, [int]$TimeoutSec = 2) {
    try {
        $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec $TimeoutSec -ErrorAction Stop
        return ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 300)
    } catch {
        return $false
    }
}

function Test-BackendUp {
    try {
        $res = Invoke-RestMethod -Uri "http://127.0.0.1:8080/actuator/health" -TimeoutSec 2 -ErrorAction Stop
        return ($res.status -eq "UP")
    } catch {
        return $false
    }
}

function Test-AiUp {
    try {
        $res = Invoke-RestMethod -Uri "http://127.0.0.1:8001/health" -TimeoutSec 2 -ErrorAction Stop
        return ($res.status -eq "healthy")
    } catch {
        return $false
    }
}

function Wait-ForService([string]$Name, [scriptblock]$Check, [int]$MaxSeconds = 90) {
    Write-Host "  Waiting for $Name" -NoNewline -ForegroundColor Gray
    for ($i = 0; $i -lt $MaxSeconds; $i++) {
        if (& $Check) {
            Write-Host " READY!" -ForegroundColor Green
            return $true
        }
        Write-Host "." -NoNewline -ForegroundColor Gray
        Start-Sleep -Seconds 1
    }
    Write-Host " TIMED OUT after ${MaxSeconds}s" -ForegroundColor Red
    return $false
}

function Escape-PsSingleQuote([string]$Value) {
    return $Value.Replace("'", "''")
}

$winStyle = if ($Hidden) { "Hidden" } else { "Normal" }

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host " Starting PulseCare Local Full-Stack System          " -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

# Ensure apps/backend/.env exists
if (-not (Test-Path $backendEnv) -and (Test-Path $backendExEnv)) {
    Copy-Item -Path $backendExEnv -Destination $backendEnv
    Write-Host "[INFO] Created apps\backend\.env from .env.example" -ForegroundColor Yellow
}

# 1. Start Docker Infrastructure (PostgreSQL, Redis, Local Apache Kafka)
Write-Host "`n[1/4] Starting Docker infrastructure (Postgres, Redis, Kafka)..." -ForegroundColor Yellow
docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Docker Desktop is not running. Start Docker Desktop and re-run start-all.bat." -ForegroundColor Red
    exit 1
}

docker compose -f "$composeFile" up -d postgres redis kafka
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Failed to start Docker Compose services." -ForegroundColor Red
    exit 1
}

# Stop stale Docker backend/frontend/ai containers if running so local source runs on 8080/8001/5173
foreach ($stale in @("healthcare-backend", "healthcare-ai-service", "healthcare-frontend")) {
    $running = docker ps -q -f "name=^/$stale$" 2>$null
    if ($running) {
        Write-Host "  Stopping stale container $stale to avoid port conflicts..." -ForegroundColor DarkYellow
        docker stop $stale *> $null
    }
}

$infraReady = Wait-ForService "PostgreSQL, Redis & Kafka healthchecks" {
    $pg = (docker inspect -f "{{.State.Health.Status}}" healthcare-postgres 2>$null) -eq "healthy"
    $rd = (docker inspect -f "{{.State.Health.Status}}" healthcare-redis 2>$null) -eq "healthy"
    $kf = (docker inspect -f "{{.State.Health.Status}}" healthcare-kafka 2>$null) -eq "healthy"
    return ($pg -and $rd -and $kf)
} 90

if (-not $infraReady) {
    Write-Host "ERROR: One or more Docker infrastructure containers failed healthchecks." -ForegroundColor Red
    exit 1
}

# 2. Start AI Service (:8001)
Write-Host "`n[2/4] Starting FastAPI AI Service (port 8001)..." -ForegroundColor Yellow
if (Test-AiUp) {
    Write-Host "  AI Service is already running and healthy on port 8001." -ForegroundColor Green
} else {
    if (-not (Test-Path $aiVenvPy)) {
        Write-Host "  Creating AI Service Python virtual environment..." -ForegroundColor Gray
        Push-Location $aiDir
        try {
            python -m venv .venv
            if ($LASTEXITCODE -ne 0) { throw "python -m venv .venv failed" }
            & $aiVenvPy -m pip install -r requirements.txt
            if ($LASTEXITCODE -ne 0) { throw "pip install -r requirements.txt failed" }
        } finally {
            Pop-Location
        }
    }
    $aiCmd = "`$Host.UI.RawUI.WindowTitle = 'PulseCare AI Service (:8001)'; " +
             "Set-Location '$(Escape-PsSingleQuote $aiDir)'; " +
             "Write-Host 'PulseCare AI Service (:8001)' -ForegroundColor Cyan; " +
             "& '$(Escape-PsSingleQuote $aiVenvPy)' -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload"
    $aiArgs = if ($Hidden) {
        @("-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $aiCmd)
    } else {
        @("-NoExit", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $aiCmd)
    }
    Start-Process powershell -WindowStyle $winStyle -ArgumentList $aiArgs | Out-Null
}

# 3. Start Spring Boot Backend (:8080, dev profile, loads apps/backend/.env)
Write-Host "`n[3/4] Starting Spring Boot Backend (port 8080, dev profile)..." -ForegroundColor Yellow
if (Test-BackendUp) {
    Write-Host "  Backend is already running and healthy on port 8080." -ForegroundColor Green
} else {
    $beDirEsc = Escape-PsSingleQuote $backendDir
    $beEnvEsc = Escape-PsSingleQuote $backendEnv
    $beCmd = "`$Host.UI.RawUI.WindowTitle = 'PulseCare Backend (:8080)'; " +
             "Set-Location '$beDirEsc'; " +
             "`$dq = [char]34; `$sq = [char]39; " +
             "if (Test-Path '$beEnvEsc') { " +
             "  Get-Content '$beEnvEsc' | ForEach-Object { " +
             "    `$line = `$_.Trim(); " +
             "    if (`$line -and -not `$line.StartsWith('#') -and `$line -match '^([^=]+)=(.*)$') { " +
             "      `$k = `$matches[1].Trim(); `$v = `$matches[2].Trim(); " +
             "      if ((`$v.StartsWith(`$dq) -and `$v.EndsWith(`$dq)) -or (`$v.StartsWith(`$sq) -and `$v.EndsWith(`$sq))) { `$v = `$v.Substring(1, `$v.Length - 2) }; " +
             "      [Environment]::SetEnvironmentVariable(`$k, `$v, 'Process') " +
             "    } " +
             "  } " +
             "}; " +
             "Write-Host 'PulseCare Backend (:8080) | KAFKA_ENABLED=' `$env:KAFKA_ENABLED ' | BROKER=' `$env:KAFKA_BOOTSTRAP_SERVERS -ForegroundColor Cyan; " +
             ".\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=dev'"
    $beArgs = if ($Hidden) {
        @("-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $beCmd)
    } else {
        @("-NoExit", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $beCmd)
    }
    Start-Process powershell -WindowStyle $winStyle -ArgumentList $beArgs | Out-Null
}

# 4. Start Vite Frontend (:5173)
Write-Host "`n[4/4] Starting Vite React Frontend (port 5173)..." -ForegroundColor Yellow
if ((Test-PortListening 5173) -and (Test-HttpOk "http://127.0.0.1:5173/")) {
    Write-Host "  Frontend is already running and reachable on port 5173." -ForegroundColor Green
} else {
    $feDirEsc = Escape-PsSingleQuote $frontendDir
    $feModules = Join-Path $frontendDir "node_modules"
    $installStep = if (-not (Test-Path $feModules)) { "npm install; " } else { "" }
    $feCmd = "`$Host.UI.RawUI.WindowTitle = 'PulseCare Frontend (:5173)'; " +
             "Set-Location '$feDirEsc'; " +
             "Write-Host 'PulseCare Frontend (:5173)' -ForegroundColor Cyan; " +
             $installStep +
             "npm run dev"
    $feArgs = if ($Hidden) {
        @("-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $feCmd)
    } else {
        @("-NoExit", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $feCmd)
    }
    Start-Process powershell -WindowStyle $winStyle -ArgumentList $feArgs | Out-Null
}

# Health checks
Write-Host "`nVerifying all services are ready..." -ForegroundColor Yellow
$aiOk = Wait-ForService "AI Service (http://localhost:8001/health)" { Test-AiUp } 45
$beOk = Wait-ForService "Backend API (http://localhost:8080/actuator/health)" { Test-BackendUp } 120
$feOk = Wait-ForService "Frontend SPA (http://localhost:5173)" { Test-HttpOk "http://127.0.0.1:5173/" } 45

if ($beOk -and $aiOk -and $feOk) {
    Write-Host "`n=====================================================" -ForegroundColor Green
    Write-Host " PulseCare Local Full-Stack System is LIVE!          " -ForegroundColor Green
    Write-Host "=====================================================" -ForegroundColor Green
    Write-Host "  Frontend:      http://localhost:5173" -ForegroundColor White
    Write-Host "  Backend API:   http://localhost:8080" -ForegroundColor White
    Write-Host "  Swagger UI:    http://localhost:8080/swagger-ui.html" -ForegroundColor White
    Write-Host "  AI Service:    http://localhost:8001/docs" -ForegroundColor White
    Write-Host "  PostgreSQL:    localhost:5432" -ForegroundColor White
    Write-Host "  Redis:         localhost:6379" -ForegroundColor White
    Write-Host "  Local Kafka:   localhost:9092 (KRaft)" -ForegroundColor White
    Write-Host "  Admin Login:   admin@pulsecare.local / admin#1234" -ForegroundColor Cyan
    Write-Host "`nTo stop everything cleanly, double-click: stop-all.bat" -ForegroundColor Yellow
    exit 0
} else {
    Write-Host "`nWARNING: One or more services did not pass health checks:" -ForegroundColor Red
    Write-Host "  AI Service : $(if ($aiOk) { 'UP' } else { 'FAILED' })"
    Write-Host "  Backend    : $(if ($beOk) { 'UP' } else { 'FAILED' })"
    Write-Host "  Frontend   : $(if ($feOk) { 'UP' } else { 'FAILED' })"
    Write-Host "Check the opened PulseCare terminal windows for details." -ForegroundColor Yellow
    exit 1
}
