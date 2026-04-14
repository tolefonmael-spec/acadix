# ═══════════════════════════════════════════════════════
# Acadix — Script de démarrage Windows PowerShell
# Exécuter depuis le dossier acadix/
# ═══════════════════════════════════════════════════════

Write-Host "🚀 Démarrage Acadix..." -ForegroundColor Cyan

# 1. Tuer ce qui occupe les ports utilisés
Write-Host "⚡ Libération des ports..." -ForegroundColor Yellow
$ports = @(3001, 3002, 3003, 3004, 3005, 3006, 3007)
foreach ($port in $ports) {
    $pid = (netstat -ano | findstr ":$port " | Select-Object -First 1) -replace '.*\s+(\d+)$','$1'
    if ($pid -and $pid -match '^\d+$') {
        taskkill /PID $pid /F 2>$null | Out-Null
    }
}

# 2. Démarrer l'infra Docker
Write-Host "🐳 Démarrage Docker (PostgreSQL, Redis, MinIO)..." -ForegroundColor Yellow
docker-compose -f infrastructure/docker/docker-compose.yml up -d

# 3. Attendre que PostgreSQL soit prêt
Write-Host "⏳ Attente PostgreSQL (20 secondes)..." -ForegroundColor Yellow
Start-Sleep -Seconds 20

# Vérifier que Postgres tourne
$pgStatus = docker ps --filter "name=acadix-postgres" --filter "status=running" -q
if (-not $pgStatus) {
    Write-Host "❌ PostgreSQL ne démarre pas. Lance: docker logs acadix-postgres" -ForegroundColor Red
    exit 1
}
Write-Host "✅ PostgreSQL prêt" -ForegroundColor Green

# 4. Migration Prisma
Write-Host "🗄️  Migration base de données..." -ForegroundColor Yellow
$env:DATABASE_URL = "postgresql://acadix:acadix_dev_password@localhost:5432/acadix_dev"
npm run db:migrate
if ($LASTEXITCODE -ne 0) {
    Write-Host "⚠️  Migration échouée ou déjà appliquée — on continue" -ForegroundColor Yellow
}

# 5. Démarrer tous les services
Write-Host "✅ Démarrage des services..." -ForegroundColor Green
Write-Host "🌐 Frontend: http://localhost:3001" -ForegroundColor Cyan
Write-Host ""
npm run dev
