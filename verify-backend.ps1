# RiskFlow AI - 后端接口验证
# 运行前请确保后端已启动 (uvicorn backend.main:app --reload --port 8000)
$base = "http://localhost:8000"
$ok = 0
$fail = 0

Write-Host "`n=== RiskFlow AI 后端验证 ===" -ForegroundColor Cyan

# 1. health
try {
    $r = Invoke-RestMethod -Uri "$base/api/health"
    Write-Host "[OK] /api/health" -ForegroundColor Green
    $ok++
} catch { Write-Host "[FAIL] /api/health" -ForegroundColor Red; $fail++ }

# 2. reports
try {
    $r = Invoke-RestMethod -Uri "$base/api/reports"
    Write-Host "[OK] /api/reports (months: $($r.months -join ','))" -ForegroundColor Green
    $ok++
} catch { Write-Host "[FAIL] /api/reports" -ForegroundColor Red; $fail++ }

# 3. feishu-bots (不应 404)
try {
    $r = Invoke-RestMethod -Uri "$base/api/feishu-bots"
    Write-Host "[OK] /api/feishu-bots (bots: $($r.bots.Count))" -ForegroundColor Green
    $ok++
} catch {
    if ($_.Exception.Response.StatusCode.value__ -eq 404) {
        Write-Host "[FAIL] /api/feishu-bots -> 404 请重启后端 (关闭后端窗口后重新运行 start-dev.bat)" -ForegroundColor Red
    } else {
        Write-Host "[FAIL] /api/feishu-bots" -ForegroundColor Red
    }
    $fail++
}

# 4. config (需要 ADMIN_SECRET，401 也算正常)
try {
    $h = @{'X-Admin-Token'='test'}
    $null = Invoke-WebRequest -Uri "$base/api/config" -Headers $h -UseBasicParsing
} catch {
    $code = $_.Exception.Response.StatusCode.value__
    if ($code -eq 401) {
        Write-Host "[OK] /api/config (401=需要正确Token，正常)" -ForegroundColor Green
        $ok++
    } elseif ($code -eq 503) {
        Write-Host "[OK] /api/config (503=未配置ADMIN_SECRET，需在.env中设置)" -ForegroundColor Yellow
        $ok++
    } elseif ($code -eq 404) {
        Write-Host "[FAIL] /api/config -> 404 请重启后端" -ForegroundColor Red
        $fail++
    } else {
        Write-Host "[?] /api/config (status $code)" -ForegroundColor Yellow
    }
}

Write-Host "`n---" -ForegroundColor Gray
if ($fail -gt 0) {
    Write-Host "存在 $fail 个失败项。若 /api/config 或 /api/feishu-bots 返回 404，请关闭后端窗口，重新运行 start-dev.bat" -ForegroundColor Yellow
} else {
    Write-Host "全部通过，可访问 http://localhost:3001" -ForegroundColor Green
}
