"""Re-encodes the episodes of one bundle to a smaller size and lays each out in its own folder for its own artifact.

python download/slim.py BUNDLE_RUN N  -> slim/1..4/ folders, names written to GITHUB_OUTPUT as name1..name4
Each episode is numbered by its place among all bundled episodes (sorted by file name), so the artifacts sort in order.
"""
import json, os, re, shutil, subprocess, sys

REPO = os.environ["GITHUB_REPOSITORY"]
run, n = sys.argv[1], int(sys.argv[2])
gh = lambda *a: subprocess.run(["gh", *a, "-R", REPO], check=True)
gh("run", "download", run, "-n", "bundle-plan", "-D", "plan")
plan = json.load(open("plan/bundle-plan.json"))
order = sorted(x["episode"] for b in plan for x in b)
gh("run", "download", run, "-n", f"bundle-{n}", "-D", "in")
out = open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a")
for slot, x in enumerate(plan[n - 1], 1):
    ep = x["episode"]; src = os.path.join("in", ep)
    if not os.path.isdir(src):
        print(f"missing {ep}"); continue
    title = ""
    if os.path.exists(os.path.join(src, "upload.txt")):
        title = open(os.path.join(src, "upload.txt"), encoding="utf-8").readline().strip()
    safe = re.sub(r"\s+", " ", re.sub(r'[:"<>|*?\\/\r\n]', "", title.replace(":", " -"))).strip()[:90]
    name = f"{order.index(ep) + 1:02d} {safe or ep}"
    dst = os.path.join("slim", str(slot)); os.makedirs(dst, exist_ok=True)
    for f in os.listdir(src):
        p = os.path.join(src, f)
        if f.endswith(".mp4"):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-maxrate", "8M", "-bufsize", "16M",
                            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", os.path.join(dst, f)], check=True)
            print(f"{ep}: {os.path.getsize(p)/1e6:.0f} MB -> {os.path.getsize(os.path.join(dst, f))/1e6:.0f} MB")
        elif os.path.isfile(p):
            shutil.copy(p, dst)
    shutil.rmtree(src)
    out.write(f"name{slot}={name}\n")
