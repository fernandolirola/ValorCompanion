"""Junta dist em release/ValorCompanion-<versão>.zip. Rode depois de npm run build."""
import json
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
dist = root / "dist"
name = f"ValorCompanion-{json.loads((dist / 'manifest.json').read_text('utf8'))['version']}"
out = root / "release" / f"{name}.zip"
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(p for p in dist.rglob("*") if p.is_file()):
        z.write(f, f"{name}/{f.relative_to(dist).as_posix()}")
print(out.name, out.stat().st_size)
