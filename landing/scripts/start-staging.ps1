<#
.SYNOPSIS
  Safely launches the SORA Next.js development server against the sora-staging Supabase project.
.DESCRIPTION
  - Parses landing/.env.staging.local (comments, blank lines, single/double quotes).
  - Never prints secret values.
  - Prevents inheriting production Supabase, live Razorpay, SMTP, or tracking keys from .env.local.
  - Validates exact staging Supabase URL and Razorpay test-mode (rzp_test_) keys.
#>

[CmdletBinding()]
param(
  [int]$Port = 3000
)

$ErrorActionPreference = "Stop"

$LandingDir = Split-Path -Parent $PSScriptRoot
$StagingEnvPath = Join-Path $LandingDir ".env.staging.local"
$ExpectedStagingUrl = "https://ivkxtuoaxbcerrckbwwt.supabase.co"

if (-not (Test-Path -LiteralPath $StagingEnvPath)) {
  Write-Error "Staging environment file not found: $StagingEnvPath`nCopy landing/.env.staging.local.example to landing/.env.staging.local and fill in staging credentials."
  exit 1
}

# 1. Clear sensitive keys in the current process so .env.local values are never inherited
$IsolatedKeys = @(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
  "NEXT_PUBLIC_GTM_ID",
  "NEXT_PUBLIC_META_PIXEL_ID"
)

foreach ($k in $IsolatedKeys) {
  [Environment]::SetEnvironmentVariable($k, "", "Process")
}

# 2. Robust .env parser (handles comments, blank lines, export prefix, and quoted values)
$LoadedKeys = New-Object System.Collections.Generic.HashSet[string]
Get-Content -LiteralPath $StagingEnvPath -Encoding UTF8 | ForEach-Object {
  $line = $_.Trim()
  if ([string]::IsNullOrWhiteSpace($line) -or $line.StartsWith("#")) {
    return
  }
  if ($line.StartsWith("export ")) {
    $line = $line.Substring(7).Trim()
  }
  $eqIdx = $line.IndexOf("=")
  if ($eqIdx -lt 1) {
    return
  }

  $key = $line.Substring(0, $eqIdx).Trim()
  $rawVal = $line.Substring($eqIdx + 1).Trim()

  if (
    ($rawVal.StartsWith('"') -and $rawVal.EndsWith('"') -and $rawVal.Length -ge 2) -or
    ($rawVal.StartsWith("'") -and $rawVal.EndsWith("'") -and $rawVal.Length -ge 2)
  ) {
    $val = $rawVal.Substring(1, $rawVal.Length - 2)
  } else {
    # Strip inline comments for unquoted values
    $commentIdx = $rawVal.IndexOf(" #")
    if ($commentIdx -ge 0) {
      $rawVal = $rawVal.Substring(0, $commentIdx).Trim()
    }
    $val = $rawVal
  }

  [Environment]::SetEnvironmentVariable($key, $val, "Process")
  [void]$LoadedKeys.Add($key)
}

Write-Host "Loaded $($LoadedKeys.Count) keys from landing/.env.staging.local (values hidden)." -ForegroundColor Cyan

# 3. Validate required Supabase staging variables
$RequiredVars = @(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY"
)

foreach ($reqVar in $RequiredVars) {
  $v = [Environment]::GetEnvironmentVariable($reqVar, "Process")
  if ([string]::IsNullOrWhiteSpace($v) -or $v -like "*replace-with*") {
    Write-Error "Missing or placeholder value for required staging variable: $reqVar"
    exit 1
  }
}

$pubSupaUrl = [Environment]::GetEnvironmentVariable("NEXT_PUBLIC_SUPABASE_URL", "Process").TrimEnd("/")
$srvSupaUrl = [Environment]::GetEnvironmentVariable("SUPABASE_URL", "Process").TrimEnd("/")

if ($pubSupaUrl -ne $ExpectedStagingUrl -or $srvSupaUrl -ne $ExpectedStagingUrl) {
  Write-Error "Safety check failed: Supabase URLs must match the approved staging project ($ExpectedStagingUrl). Aborting to protect production."
  exit 1
}

# 4. Validate Razorpay test-mode safeguard (must be rzp_test_ if checkout keys are provided)
$rzpPub = [Environment]::GetEnvironmentVariable("NEXT_PUBLIC_RAZORPAY_KEY_ID", "Process")
$rzpSrv = [Environment]::GetEnvironmentVariable("RAZORPAY_KEY_ID", "Process")
$rzpSec = [Environment]::GetEnvironmentVariable("RAZORPAY_KEY_SECRET", "Process")
$rzpWhk = [Environment]::GetEnvironmentVariable("RAZORPAY_WEBHOOK_SECRET", "Process")

if (-not [string]::IsNullOrWhiteSpace($rzpPub) -or -not [string]::IsNullOrWhiteSpace($rzpSrv)) {
  if ($rzpPub -like "rzp_live_*" -or $rzpSrv -like "rzp_live_*") {
    Write-Error "Safety check failed: Live Razorpay keys (rzp_live_*) are strictly forbidden in staging."
    exit 1
  }
  if (-not ($rzpPub -like "rzp_test_*") -or -not ($rzpSrv -like "rzp_test_*")) {
    Write-Error "Safety check failed: NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_ID must start with 'rzp_test_' for staging checkout."
    exit 1
  }
  if ($rzpPub -like "*replace*" -or $rzpSrv -like "*replace*" -or [string]::IsNullOrWhiteSpace($rzpSec) -or $rzpSec -like "*replace*" -or [string]::IsNullOrWhiteSpace($rzpWhk) -or $rzpWhk -like "*replace*") {
    Write-Warning "Razorpay test keys contain placeholders; payment order creation will fail closed until real rzp_test_ credentials are provided."
  } else {
    Write-Host "Razorpay test-mode safeguard passed (rzp_test_*)." -ForegroundColor Green
  }
} else {
  Write-Host "Razorpay keys not set; checkout will fail closed." -ForegroundColor Yellow
}

# 5. Email safeguard status
$smtpUser = [Environment]::GetEnvironmentVariable("SMTP_USER", "Process")
if ([string]::IsNullOrWhiteSpace($smtpUser)) {
  Write-Host "Outgoing email disabled for staging (SMTP_USER empty; .env.local inheritance blocked)." -ForegroundColor Green
} else {
  Write-Host "Staging SMTP configured (SMTP_USER set)." -ForegroundColor Cyan
}

Write-Host "All staging safety checks passed. Starting Next.js dev server on port $Port..." -ForegroundColor Green

Push-Location $LandingDir
try {
  npx next dev -p $Port
} finally {
  Pop-Location
}
