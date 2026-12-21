param([string]$ServerUrl,[string]$EnrollToken,[string]$OutFile)
$ErrorActionPreference='Stop'
if(-not $ServerUrl -or -not $EnrollToken -or -not $OutFile){ throw "ServerUrl, EnrollToken, OutFile required" }
$wix = (Get-Command wix -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
if(-not $wix){ $wix = Join-Path $env:USERPROFILE '.dotnet\tools\wix.exe' }
if(-not (Test-Path $wix)){ throw "WiX not installed. Install: dotnet tool install --global wix" }
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$outDir = Split-Path -Parent $OutFile
if($outDir -and -not (Test-Path $outDir)){ New-Item -ItemType Directory -Force -Path $outDir | Out-Null }
& $wix build (Join-Path $here 'Product.wxs') -d ServerUrl="$ServerUrl" -d EnrollToken="$EnrollToken" -o $OutFile
if($LASTEXITCODE -ne 0){ throw "wix build failed ($LASTEXITCODE)" }
Write-Host "Built $OutFile"
