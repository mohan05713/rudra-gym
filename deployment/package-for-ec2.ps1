# Creates a Linux-friendly EC2 deployment ZIP (forward-slash paths, excludes node_modules, .env, .git, dist)
# Includes all setup guides attached directly to the project!
# Run in PowerShell from c:\Users\mohan\Downloads\Rudra Gym:
#   .\deployment\package-for-ec2.ps1

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$TempStage = Join-Path $env:TEMP "rudra-gym-ec2-stage"
$OutputZip = Join-Path $ProjectRoot "rudra-gym-ec2.zip"

if (Test-Path $TempStage) { Remove-Item $TempStage -Recurse -Force }
if (Test-Path $OutputZip) { Remove-Item $OutputZip -Force }

New-Item -ItemType Directory -Path $TempStage | Out-Null

# Copy backend, frontend, deployment cleanly excluding heavy/secret folders
robocopy (Join-Path $ProjectRoot "backend") (Join-Path $TempStage "backend") /E /XD node_modules dist uploads .git /XF .env .env.local *.log | Out-Null
robocopy (Join-Path $ProjectRoot "frontend") (Join-Path $TempStage "frontend") /E /XD node_modules dist .git /XF .env .env.local *.log | Out-Null
robocopy (Join-Path $ProjectRoot "deployment") (Join-Path $TempStage "deployment") /E /XF rudra-gym-ec2.zip | Out-Null

# Attach root guides & .gitignore directly inside the bundle
$rootFiles = @(
  ".gitignore",
  "README.md",
  "DEPLOYMENT.md",
  "FULL-USER-AND-EC2-GUIDE.md",
  "INTERNSHIP-COMPLETE-AWS-AND-SETUP-GUIDE.md"
)
foreach ($f in $rootFiles) {
  $src = Join-Path $ProjectRoot $f
  if (Test-Path $src) { Copy-Item $src $TempStage -Force }
}

# Build ZIP using forward-slash POSIX paths so Ubuntu `unzip` extracts cleanly
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zipStream = [System.IO.File]::Open($OutputZip, [System.IO.FileMode]::Create)
$archive = New-Object System.IO.Compression.ZipArchive($zipStream, [System.IO.Compression.ZipArchiveMode]::Create)
try {
  $files = Get-ChildItem -Path $TempStage -Recurse -File
  foreach ($file in $files) {
    $relative = $file.FullName.Substring($TempStage.Length + 1).Replace('\', '/')
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $relative, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
} finally {
  $archive.Dispose()
  $zipStream.Dispose()
}

Remove-Item $TempStage -Recurse -Force

$SizeMb = [Math]::Round((Get-Item $OutputZip).Length / 1MB, 2)
Write-Host "Created Linux-friendly EC2 bundle with attached guides: $OutputZip ($SizeMb MB)" -ForegroundColor Green
Write-Host ""
Write-Host "Next step — upload to your EC2 Ubuntu instance from PowerShell:" -ForegroundColor Cyan
Write-Host '  scp -i "C:\path\to\your-key.pem" "rudra-gym-ec2.zip" ubuntu@<EC2_PUBLIC_IP>:~/'
