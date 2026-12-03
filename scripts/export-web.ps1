param([string]$Godot = $env:GODOT_EXE)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$project = Join-Path $root 'godot'
$out = Join-Path $root 'public/godot'
if (!(Test-Path -LiteralPath "$project/project.godot" -PathType Leaf)) { throw "Missing $project/project.godot; finish scene project first." }
if (!$Godot -or !(Test-Path -LiteralPath $Godot -PathType Leaf)) { throw 'Pass -Godot with full path to extracted Godot console executable.' }
$Godot = (Resolve-Path -LiteralPath $Godot).Path
$version = (& $Godot --version | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $version -notmatch '^4\.7\.2\.stable(\.|$)') { throw "Expected 4.7.2.stable; got $version" }
Write-Host "Godot $version : $Godot"
& $Godot --headless --path $project --rendering-method gl_compatibility --import
if ($LASTEXITCODE -ne 0) { throw "Import failed: $LASTEXITCODE" }
# Stage separately so old output cannot mask an incomplete export.
$stage = Join-Path ([IO.Path]::GetTempPath()) ('osce-web-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $stage | Out-Null
try {
    & $Godot --headless --path $project --rendering-method gl_compatibility --export-release Web "$stage/index.html"
    if ($LASTEXITCODE -ne 0) { throw "Export failed: $LASTEXITCODE" }
    foreach ($name in 'index.html','index.js','index.wasm','index.pck') {
        if (!(Test-Path "$stage/$name" -PathType Leaf) -or (Get-Item "$stage/$name").Length -eq 0) { throw "Missing or empty export: $name" }
    }
    New-Item -ItemType Directory -Force -Path $out | Out-Null
    Copy-Item "$stage/*" -Destination $out -Recurse -Force
    Write-Host "Exported $out/index.html"
} finally { Remove-Item -LiteralPath $stage -Recurse -Force }
