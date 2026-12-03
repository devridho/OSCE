import zipfile
from pathlib import Path

# Ekstrak template ekspor web Godot ke folder export_templates
tpz = Path(r"C:/Users/HP/AppData/Local/hermes/cache/scratch/osce-4.7.2.tpz")
dest = Path.home() / "AppData/Roaming/Godot/export_templates/4.7.2.stable"
dest.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(tpz) as z:
    for name in z.namelist():
        if "/web_" in name and name.endswith(".zip"):
            out = dest / Path(name).name
            out.write_bytes(z.read(name))
            print(out, out.stat().st_size)
