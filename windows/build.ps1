$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
cargo build --locked --release
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
$target = (cargo metadata --no-deps --format-version 1 | ConvertFrom-Json).target_directory
$release = Join-Path $target 'release'
$bundle = Join-Path $PSScriptRoot 'dist'
New-Item -Force -ItemType Directory (Join-Path $bundle 'ui') | Out-Null
Copy-Item (Join-Path $release 'FeatherTube.exe') $bundle
Copy-Item '../ui/index.html' (Join-Path $bundle 'ui')
$loader = Get-ChildItem (Join-Path $release 'build') -Recurse -Filter WebView2Loader.dll | Where-Object { $_.Directory.Name -eq 'x64' } | Select-Object -First 1
if ($loader) { Copy-Item $loader.FullName $bundle }
New-Item -Force -ItemType Directory (Join-Path $bundle 'bench') | Out-Null
Copy-Item '../bench/windows.py','../bench/report.py','../bench/live.py','../bench/endurance.html','../bench/endurance_windows.py','../bench/endurance_report.py','../bench/retained_report.py','../bench/web_windows.py','../bench/ultra_report.py','../bench/tabs_report.py','../bench/switch.py' (Join-Path $bundle 'bench')
Copy-Item 'Benchmark-1080p.cmd','Benchmark-16-tabs.cmd','Benchmark-HD-Facebook.cmd' $bundle
Write-Output $bundle
