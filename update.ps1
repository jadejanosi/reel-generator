# Keeps this folder up to date with https://github.com/jadejanosi/reel-generator.
# Run by make-reel-windows.bat before every video. If there is no internet, it does nothing.
# Your own story files and config.json are never overwritten; new example stories are added.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$repo = 'jadejanosi/reel-generator'
$stateFile = Join-Path $root '.installed-version'
try {
  $headers = @{ 'User-Agent' = 'reel-generator-updater' }
  $latest = (Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/commits/main" -Headers $headers -TimeoutSec 15).sha
  $current = if (Test-Path $stateFile) { (Get-Content $stateFile -Raw).Trim() } else { '' }
  if ($latest -eq $current) { Write-Host 'Generator is up to date.'; exit 0 }

  Write-Host 'Downloading the latest version of the generator...'
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ("reelgen-" + [guid]::NewGuid())
  New-Item -ItemType Directory -Path $tmp | Out-Null
  $zip = Join-Path $tmp 'latest.zip'
  Invoke-WebRequest -Uri "https://codeload.github.com/$repo/zip/refs/heads/main" -OutFile $zip -Headers $headers -UseBasicParsing -TimeoutSec 120
  Expand-Archive -Path $zip -DestinationPath $tmp -Force
  $src = Get-ChildItem -Path $tmp -Directory | Select-Object -First 1

  Get-ChildItem -Path $src.FullName -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($src.FullName.Length + 1)
    $dest = Join-Path $root $rel
    # Never overwrite your stories, presets (stories\presets) or settings, and never a launcher that may be running right now.
    if ($rel -like 'node_modules*' -or $rel -like 'out\*') { return }
    $keepYours = (($rel -like 'stories\*' -or $rel -eq 'config.json') -and (Test-Path $dest)) -or $rel -eq 'make-reel-windows.bat' -or $rel -eq 'open-background-studio.bat'
    if (-not $keepYours) {
      New-Item -ItemType Directory -Path (Split-Path -Parent $dest) -Force | Out-Null
      Copy-Item -Path $_.FullName -Destination $dest -Force
    }
  }
  Remove-Item -Path $tmp -Recurse -Force
  Set-Content -Path $stateFile -Value $latest
  Write-Host 'Generator updated.'
} catch {
  Write-Host "Could not check for updates ($($_.Exception.Message)). Using the version you have."
}
exit 0
