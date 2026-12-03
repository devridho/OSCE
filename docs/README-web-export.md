# Godot Web release (Windows PowerShell)

1. Extract **both** executables from `~/Downloads/Godot_v4.7.2-stable_win64.exe.zip` into a persistent folder. Do not launch from inside Explorer's ZIP view. Set `$env:GODOT_EXE` to the full path of `Godot_v4.7.2-stable_win64_console.exe`. Check `& $env:GODOT_EXE --version` before proceeding.
2. Get standard (not .NET) export templates for **4.7.2-stable** from the [official release](https://github.com/godotengine/godot-builds/releases/tag/4.7.2-stable). Verify the downloaded `.tpz` against the official release checksum (use `Get-FileHash -Algorithm SHA512` for a SHA-512 checksum). If no matching verified release is available, stop; do not substitute another patch version. In Godot, use **Editor > Manage Export Templates > Install from File**. Standard Windows template location: `%APPDATA%\Godot\export_templates\4.7.2.stable\`.
3. Wait for `godot/project.godot`, its main scene and assets. Project must use Compatibility (`rendering/renderer/rendering_method="gl_compatibility"`); do not override the Web renderer to Forward+ or Mobile. From repo root, run `./scripts/export-web.ps1`. The script runs headless import followed by `--export-release Web`, checks nonempty HTML/JS/WASM/PCK, and copies the whole export into `public/godot/`. Single-thread WASM needs WebGL 2, not cross-origin isolation headers.
If PowerShell policy prevents running the script, leave policy unchanged. After setting `$env:GODOT_EXE` and changing to the repo root, run the commands directly:

```powershell
& $env:GODOT_EXE --headless --path godot --rendering-method gl_compatibility --import
if ($LASTEXITCODE -ne 0) { throw 'Import failed' }
$out = Join-Path $PWD 'public/godot/index.html'
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
& $env:GODOT_EXE --headless --path godot --rendering-method gl_compatibility --export-release Web $out
if ($LASTEXITCODE -ne 0) { throw 'Export failed' }
```

4. Serve the frontend over HTTP on localhost (HTTPS in production). Open `/godot/index.html`, not a `file:` URL. Deploy all companion files together; serve `.wasm` as `application/wasm`. Re-export before building the frontend when project or assets change. Generated files are ignored by Git.
