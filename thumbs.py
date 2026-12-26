"""python thumbs.py thumbs/spec.json [first last]   three thumbnail choices per episode, for YouTube's Test & Compare.
Photos come only from the Library of Congress or free-licensed Commons files, fetched and checked the same way as for the videos."""
import json, os, re, subprocess, sys, time
from pathlib import Path
from PIL import Image, ImageFilter
import episode as E
import pictures

ROOT = Path(__file__).parent
spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
lo, hi = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (0, 10 ** 6)
spec = [e for e in spec if lo <= e["n"] <= hi]
only = set(os.environ.get("ONLY", "").split(",")) - {""}  # like 37A,46A: remake just these choices
out, pub = ROOT / "out/thumbs", ROOT / "public/thumbs"
out.mkdir(parents=True, exist_ok=True); pub.mkdir(parents=True, exist_ok=True)
known, jobs, made = E.index(), [], {}
safe = lambda t: re.sub(r'[\\/:*?"<>|]', "", t).strip()


def photo(item, want_cut):
    key = E.keyof(item)
    if (key, want_cut) in made:
        return made[(key, want_cut)]
    im = pictures.clean(E.fetch(item, known))
    im.convert("RGB").save(pub / f"{key}.jpg", quality=90)
    p = {"img": f"thumbs/{key}.jpg", "iw": im.width, "ih": im.height}
    b = im.convert("RGB"); b.thumbnail((640, 640)); b.filter(ImageFilter.GaussianBlur(14)).save(pub / f"{key}.b.jpg", quality=85); p["blur"] = f"thumbs/{key}.b.jpg"
    if want_cut:
        got = E.scissors(key, im)
        if got:
            Image.open(got[0]).save(pub / f"{key}.png"); w, h = Image.open(got[0]).size; p |= {"cut": f"thumbs/{key}.png", "cw": w, "ch": h}
    made[(key, want_cut)] = p
    return p


for e in spec:
    for v in e["variants"]:
        if only and f"{e['n']}{v['tag']}" not in only:
            continue
        for tries in range(4):  # Commons and LOC often answer 503 for a minute
            try:
                p = photo(v["item"], v.get("cut", False)); x = None; break
            except BaseException as err:
                x = err; time.sleep(30 * (tries + 1))
        if x:  # a photo that cannot be used skips that one choice, not the batch
            print(f"skip {e['n']} {v['tag']}: {x}"); continue
        jobs.append({"out": f"{e['n']:02d} - {safe(e['title'])} - {v['tag']}.png", "props": {"thumb": v["lines"], "clean": True} | p})
(out / "jobs.json").write_text(json.dumps(jobs))
subprocess.run(["node", "thumbs.mjs", str(out / "jobs.json"), str(out)], check=True)
(out / "jobs.json").unlink()
for f in sorted(out.glob("*.png")):  # YouTube wants JPG or PNG under 2 MB; JPG keeps them small
    Image.open(f).convert("RGB").save(f.with_suffix(".jpg"), quality=92); f.unlink()
files = sorted(out.glob("*.jpg"))
sheet = Image.new("RGB", (3 * 430, 250 * ((len(files) + 2) // 3)), "white")
for i, f in enumerate(files):
    im = Image.open(f); im.thumbnail((426, 240)); sheet.paste(im, (430 * (i % 3), 250 * (i // 3)))
sheet.save(out / "_contact_sheet.jpg", quality=80)
print(f"{len(files)} thumbnails in {out}")
