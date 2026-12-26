"""Copies the sound effects the scenes use into public/sfx, all equally loud.  python tools/sounds.py <unpacked npm package sfx-brain-kit>
Source: npm sfx-brain-kit 1.0.1, CC0 (public domain). Only needed when a scene starts using a new sound."""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
kit, out = Path(sys.argv[1]), ROOT / "public/sfx"
code = "".join(p.read_text() for p in (ROOT / "src").glob("*.jsx"))
have = {p.stem: p for p in (kit / "audio").rglob("*.*") if p.suffix in (".wav", ".mp3", ".ogg")}
known = json.loads((kit / "manifest.json").read_text())["sounds"]
want = sorted(set(re.findall(r'"([a-z0-9]+(?:-[a-z0-9]+)+)"', code)) & set(known)) + [k for k in known if re.fullmatch(r"tone-step-\d", k)]
out.mkdir(parents=True, exist_ok=True); sync = {}
for k in want:
    peak = subprocess.run(["ffmpeg", "-hide_banner", "-i", have[k], "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    gain = -3 - float(re.search(r"max_volume: (-?[\d.]+)", peak)[1])
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", have[k], "-af", f"volume={gain}dB", "-ac", "2", "-ar", "48000", "-b:a", "128k", out / f"{k}.mp3"], check=True)
    sync[k] = round(float(known[k].get("s") or 0), 3)
(ROOT / "src/sfx.json").write_text(json.dumps(sync, indent=0) + "\n")
print(len(want), "sounds;", {k: v for k, v in sync.items() if v > 0.03})
for w in sorted(set(re.findall(r'<Sfx id="([^"]+)"', code)) - set(want)): print("MISSING", w)
