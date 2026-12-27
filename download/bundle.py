"""Packs every unexpired episodes-* artifact into a few big bundle folders for one-click browser downloads.

plan:   python download/bundle.py plan          -> writes bundle-plan.json, prints the plan
fill N: python download/bundle.py fill N        -> puts bundle N's episode folders into bundle/
Each episode appears once: when an episode was rendered more than once, the newest render wins.
"""
import json, os, re, shutil, subprocess, sys

REPO = os.environ["GITHUB_REPOSITORY"]
LIMIT = int(float(os.environ.get("BUNDLE_GB", "4.2")) * 1e9)


def gh(*args):
    return subprocess.run(["gh", *args], check=True, capture_output=True, text=True).stdout


def plan():
    arts, page = [], 1
    while True:
        got = json.loads(gh("api", f"repos/{REPO}/actions/artifacts?per_page=100&page={page}"))["artifacts"]
        arts += [a for a in got if not a["expired"] and a["name"].startswith("episodes-")]
        if len(got) < 100:
            break
        page += 1
    arts.sort(key=lambda a: a["workflow_run"]["id"])
    owner = {}  # episode name -> (run id, artifact size share, expires)
    for a in arts:
        run = a["workflow_run"]["id"]
        log = subprocess.run(["gh", "run", "view", str(run), "-R", REPO, "--log"], capture_output=True, text=True).stdout
        m = re.findall(r"building: (.*)", log)
        names = m[-1].split() if m else []
        if not names:
            print(f"run {run}: no episode names found in log, skipped")
            continue
        for n in names:  # later runs overwrite earlier renders of the same episode
            owner[n] = (run, a["size_in_bytes"] // len(names), a["expires_at"])
    items = sorted(owner.items(), key=lambda kv: kv[1][0])
    bundles, cur, size = [], [], 0
    for name, (run, sz, exp) in items:
        if cur and size + sz > LIMIT:
            bundles.append(cur); cur, size = [], 0
        cur.append({"episode": name, "run": run, "bytes": sz, "expires": exp}); size += sz
    if cur:
        bundles.append(cur)
    json.dump(bundles, open("bundle-plan.json", "w"), indent=1)
    for i, b in enumerate(bundles, 1):
        print(f"bundle-{i}: {len(b)} episodes, {sum(x['bytes'] for x in b)/1e9:.1f} GB")
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a") as f:
        f.write(f"count={len(bundles)}\n"); f.write(f"list={json.dumps(list(range(1, len(bundles) + 1)))}\n")


def fill(n):
    bundles = json.load(open("bundle-plan.json"))
    if n > len(bundles):
        return
    shutil.rmtree("bundle", ignore_errors=True); os.makedirs("bundle")
    want = bundles[n - 1]
    lines = []
    for run in sorted({x["run"] for x in want}):
        shutil.rmtree("tmp", ignore_errors=True)
        subprocess.run(["gh", "run", "download", str(run), "-R", REPO, "-n", f"episodes-{run}", "-D", "tmp"], check=True)
        for x in want:
            if x["run"] != run:
                continue
            src = os.path.join("tmp", x["episode"])
            if not os.path.isdir(src):
                print(f"missing {x['episode']} in run {run}"); continue
            shutil.move(src, os.path.join("bundle", x["episode"]))
            title, length = "", ""
            up = os.path.join("bundle", x["episode"], "upload.txt")
            if os.path.exists(up):
                title = open(up, encoding="utf-8").readline().strip()
            mp4 = [f for f in os.listdir(os.path.join("bundle", x["episode"])) if f.endswith(".mp4")]
            if mp4:
                r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", os.path.join("bundle", x["episode"], mp4[0])], capture_output=True, text=True)
                try:
                    secs = round(float(r.stdout.strip())); length = f"{secs // 60}:{secs % 60:02d}"
                except ValueError:
                    pass
            lines.append(f"{x['episode']}  {length:>6}  {title}")
        shutil.rmtree("tmp", ignore_errors=True)
    open("bundle/CONTENTS.txt", "w", encoding="utf-8").write("\n".join(lines) + "\n")
    with open(os.environ.get("GITHUB_STEP_SUMMARY", os.devnull), "a", encoding="utf-8") as f:
        f.write(f"### bundle-{n}\n\n" + "\n".join(f"- {l}" for l in lines) + "\n\n")
    subprocess.run(["du", "-sh", "bundle"]); subprocess.run(["df", "-h", "."])


if __name__ == "__main__":
    plan() if sys.argv[1] == "plan" else fill(int(sys.argv[2]))
