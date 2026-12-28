"""Script -> voice -> pictures -> film. Used by episode.py; nothing here needs an account or a key."""
import hashlib, json, os, random, re, subprocess
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
SR, FPS, W, H = 48000, 24, 1920, 1080
PACE = {"slow": 0.88, None: 1.0, "fast": 1.12}
GAP, BEAT, BEFORE, AFTER = 0.34, 0.8, 1.15, 0.5  # silence in seconds: between paragraphs, after a beat, before and after a chapter title


def sh(*a, **k):
    return subprocess.run([str(x) for x in a], check=True, capture_output=True, **k).stdout


def bare(say):
    """'It |*wasn't* Amazon' -> the plain text and the letters at which something appears on screen"""
    text = say.replace("*", ""); cues, out = [], ""
    for c in text:
        if c == "|":
            cues.append(len(out))
        else:
            out += c
    return out, cues


# ---------- voice ----------
def breaths(scenes, size, best=230, most=390):
    """Groups scenes into paragraphs that are read in one go. Never across a chapter, a quotation or a beat."""
    runs = []
    for i, s in enumerate(scenes):
        p = scenes[i - 1] if i else None
        if not p or s["type"] in ("chapter", "quote") or p["type"] in ("chapter", "quote") or p.get("beat"):
            runs.append([])
        runs[-1].append(i)
    out = []
    for r in runs:  # the split with the most even paragraphs
        cost, cut = [0] + [1e18] * len(r), [0] * (len(r) + 1)
        for b in range(1, len(r) + 1):
            for a in range(b):
                n = sum(size[r[k]] for k in range(a, b))
                if n <= most or b - a == 1:
                    c = cost[a] + ((n - best) / 60) ** 2
                    if c < cost[b]:
                        cost[b], cut[b] = c, a
        b, parts = len(r), []
        while b:
            parts.append(r[cut[b]:b]); b = cut[b]
        out += parts[::-1]
    return out


def tidy(x):
    """one paragraph of narration, trimmed and at a common loudness"""
    a = np.abs(x); on = np.flatnonzero(a > 0.012 * a.max())
    s, e = max(0, on[0] - 480), min(len(x), on[-1] + 1700)
    y = x[s:e].copy(); y[:240] *= np.linspace(0, 1, 240); y[-1200:] *= np.linspace(1, 0, 1200)
    f = y[:len(y) // 1200 * 1200].reshape(-1, 1200); lv = np.sqrt((f ** 2).mean(1)); lv = lv[lv > 0.1 * lv.max()]
    return y * (0.09 / np.sqrt((lv ** 2).mean())), s / 24000


def voice(ep):
    """Reads the script. Every scene gets start, dur and cues in seconds. Returns the narration at 48 kHz and the subtitles."""
    import narrator as N
    N.NAMES_SAID.clear(); N.NAMES_SAID.update(ep.get("pronounce") or {})
    scenes, cache = ep["scenes"], ROOT / ".voice"; cache.mkdir(exist_ok=True)
    flat = [bare(s["say"]) for s in scenes]
    size = [len(N.sounds(s["say"].replace("|", ""))[1]) for s in scenes]
    at, sound, lines = 0.35, [], []
    groups = breaths(scenes, size)
    who_of = lambda g: scenes[g[0]].get("reader", "man") if scenes[g[0]]["type"] == "quote" else "narrator"
    if N.ENGINE != "kokoro":  # Chatterbox reads every sentence in one batch first
        N.prepare([([(scenes[i]["say"].replace("|", ""), 1.0) for i in g], who_of(g)) for g in groups])
    for g in groups:
        first, last = scenes[g[0]], scenes[g[-1]]
        who = first.get("reader", "man") if first["type"] == "quote" else "narrator"
        parts = [(scenes[i]["say"].replace("|", ""), ep["speed"] * PACE[scenes[i].get("pace")] * (0.94 if who != "narrator" else 1)) for i in g]
        key = cache / (hashlib.sha1(json.dumps([parts, who, N.VOICES[who], N.NAMES_SAID] + ([N.ENGINE, N.CB_REF.get(who), N.CB_TEMPO] if N.ENGINE != "kokoro" else [])).encode()).hexdigest() + ".npz")
        if key.exists():
            z = np.load(key, allow_pickle=True); x, clocks = z["x"], z["c"].tolist()
        else:
            x, clocks = N.read(parts, who)
            words = sum(len(p[0].split()) for p in parts)
            if not 1.0 < words / (len(x) / N.SR) < 6 or np.abs(x).max() < 0.05:
                raise RuntimeError(f"the voice failed in scene {g[0]}")
            np.savez(key, x=x, c=np.array([tuple(c) for c in clocks], dtype=object))
        y, cut = tidy(x)
        if first["type"] == "chapter":
            at += BEFORE - GAP
        t = at - cut
        for i, c in zip(g, clocks):
            s, (text, cues) = scenes[i], flat[i]
            s["start"] = t + N.when(c, 0) - (0.62 if s["type"] == "chapter" else 0.1)
            s["_cues"] = [t + N.when(c, k) for k in cues]
            spans = [m.span() for m in re.finditer(r"\S.*?(?:(?:(?<!\b[A-Z])(?<!\b[A-Z]\.[A-Z])[.?!]+|(?<=\bU\.S)\.(?= [A-Z]))[\"”]?(?=\s|$)|$)", text)]  # not after initials
            for a, b in spans:
                while b - a > 84:  # long sentences are split at a comma near the middle, or at a space
                    mid = [m.end() for m in re.finditer(r"[,;:] ", text[a:b]) if 24 < m.end() < min(84, b - a - 14)] or [m.end() for m in re.finditer(" ", text[a:b]) if m.end() < 84]
                    q = a + min(mid, key=lambda v: abs(v - min(66, (b - a) / 2))); lines.append((t + N.when(c, a), text[a:q].strip())); a = q
                lines.append((t + N.when(c, a), text[a:b].strip()))
        sound.append((at, y * 10 ** (1.2 * np.sin(2.1 * len(sound)) / 20))); at += len(y) / 24000  # nobody keeps exactly the same distance to the microphone
        at += AFTER if first["type"] == "chapter" else BEAT if last.get("beat") else GAP + (0.15 if who != "narrator" else 0)
    end = at + 1.6; N.session.cache_clear()
    scenes[0]["start"] = 0.0
    parts = {"stat": 1, "share": 1, "chapter": 1, "card": "lines", "bars": "items", "blocks": "items", "squares": "items", "list": "points", "timeline": "events"}
    for s in scenes[1:]:  # when the first thing to see is named late, the picture before stays a little longer
        k = parts.get(s["type"]); k = len(s[k]) if isinstance(k, str) else k
        if k and len(s["_cues"]) >= k and s["_cues"][0] - s["start"] > 1.6:
            s["start"] += min(2.4, 0.62 * (s["_cues"][0] - s["start"] - 1.0))
    for s, n in zip(scenes, scenes[1:] + [{"start": end}]):
        s["dur"] = n["start"] - s["start"]
        s["cues"] = [round(max(0.0, c - s["start"] - 0.05), 3) for c in s.pop("_cues")]
        s["start"] = round(s["start"], 3)
    x = np.zeros(int(end * 24000) + 24000, np.float32)
    for t, y in sound:
        a = int(t * 24000); x[a:a + len(y)] += y
    return x, end, lines


# numbers are spoken as words but read better as figures in the subtitles
ONES = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split())}
TENS = {w: 10 * i for i, w in enumerate("twenty thirty forty fifty sixty seventy eighty ninety".split(), 2)}
BIGS = {"thousand": 10 ** 3, "million": 10 ** 6, "billion": 10 ** 9, "trillion": 10 ** 12}
MONTHS = "January February March April May June July August September October November December".split()
ORD = {w: i for i, w in enumerate("first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth".split(), 1)}
ORD |= {f"twenty-{w}": 20 + i for w, i in list(ORD.items())[:9]} | {"thirtieth": 30, "thirty-first": 31}


def small(w):
    """value of one word below a hundred, or None"""
    a, _, b = w.partition("-")
    if not b:
        return ONES.get(a, TENS.get(a))
    return TENS[a] + ONES[b] if a in TENS and 0 < ONES.get(b, 0) < 10 else None


def figures(text):
    tok = re.findall(r"[A-Za-z]+(?:-[A-Za-z]+)*(?:['’][a-z]+)?|\s+|[^A-Za-z\s]", text); out, i = [], 0
    word = lambda k: tok[k].lower() if k < len(tok) else ""
    nxt = lambda k: k + 2 if k + 1 < len(tok) and tok[k + 1] == " " else len(tok)
    while i < len(tok):
        w, j = word(i), nxt(i)
        a, b = small(w), small(word(j))
        prev = next((t for t in reversed(out) if t.strip()), "")
        if w in ORD and prev in MONTHS:
            out.append(str(ORD[w])); i += 1; continue
        if a is not None and 13 <= a <= 20 and ((b is not None and b >= 10) or (word(j) == "oh" and 0 < ONES.get(word(nxt(j)), 0) < 10) or word(j).rstrip("s").replace("ie", "y") in TENS):  # nineteen ninety-three, nineteen oh five, eighteen nineties
            if word(j) == "oh":
                out.append(f"{a}0{ONES[word(nxt(j))]}"); i = nxt(j) + 1
            elif b is None:
                out.append(f"{a}{TENS[word(j).rstrip('s').replace('ie', 'y')]}s"); i = j + 1
            else:
                out.append(f"{a}{b}"); i = j + 1
            continue
        if a is None and w not in ("a",) or w == "a" and word(j) not in ("hundred", "thousand", "million", "billion"):
            out.append(tok[i]); i += 1; continue
        total, cur, k, end, unit, used = 0, 1 if w == "a" else a, j, i + 1, "", 1  # an ordinary number
        while k < len(tok):
            v = word(k); s = small(v)
            if v == "hundred":
                cur *= 100
            elif v in ("thousand",):
                total += cur * 1000; cur = 0
            elif v in ("million", "billion", "trillion"):
                unit = v; end = k + 1; k = nxt(k); break
            elif v == "and" and small(word(nxt(k))) is not None and (total + cur) % 100 == 0 and total + cur >= 100:
                k = nxt(k); continue
            elif v == "point" and small(word(nxt(k))) is not None:
                cur = f"{total + cur}." ; k = nxt(k)
                while small(word(k)) is not None and small(word(k)) < 100:
                    cur += str(small(word(k))); end = k + 1; k = nxt(k)
                if word(k) in ("million", "billion", "trillion"):
                    unit = word(k); end = k + 1; k = nxt(k)
                total = None; break
            elif s is not None and (cur == 0 or cur % 100 == 0 or (cur % 10 == 0 and 20 <= cur % 100 and s < 10)):
                cur += s
            else:
                break
            end = k + 1; used += 1; k = nxt(k)
        num = cur if total is None else total + cur
        after = word(nxt(end - 1)); money, pct = after in ("dollars", "dollar", "dollars'"), after == "percent"
        if isinstance(num, int) and num <= 10 and not unit and not money and not pct or w == "a" and num in (1, 1000) and not money:
            out.append(tok[i]); i += 1; continue
        shown = num if isinstance(num, str) else str(num) if 1900 <= num < 2100 and not (money or pct or unit) else f"{num:,}"
        out.append(("$" if money else "") + shown + (f" {unit}" if unit else "") + ("%" if pct else ""))
        i = nxt(end - 1) + 1 if money or pct else end
    text = re.sub(r"(\b\d{1,3}) (to|and|or) (\d{1,3}),000\b", r"\1,000 \2 \3,000", "".join(out))
    text = re.sub(r"(?<![$\d,.])(\d[\d,.]*) (and|to|or) \$", r"$\1 \2 $", text)
    text = re.sub(r"(\$[\d.,]*\d(?: [mbt]r?illion)?)'(?= )", r"\1", text)  # dollars' worth
    text = re.sub(r"\b(\d+) (page|year|story|foot|mile|person|month|day|hour)(?= [a-z])", lambda m: f"{m[1]}-{m[2]}" if re.search(r"\b(a|an|the|this|that|its|their) $", text[:m.start()]) else m[0], text)
    return re.sub(r"(^|(?<![Oo]ut )\b(?:in|of|since|by|until) )([2-9]\d)(?=[,.]|$)", r"\1’\2", text)  # ninety-one -> ’91


def subtitles(lines, end, dest):
    stamp = lambda s: f"{int(s // 3600):02}:{int(s // 60 % 60):02}:{int(s % 60):02},{int(s * 1000 % 1000):03}"
    out = []
    for k, (t, text) in enumerate(lines):
        stop = min(lines[k + 1][0] - 0.07 if k + 1 < len(lines) else end, t + max(1.4, len(text) / 11))
        out.append(f"{k + 1}\n{stamp(max(0, t - 0.05))} --> {stamp(stop)}\n{figures(text)}\n")
    dest.write_text("\n".join(out), encoding="utf-8")


# ---------- sound ----------
@lru_cache(None)
def clip(path):
    return np.frombuffer(sh("ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", SR, "-"), np.float32).reshape(-1, 2)


def lay(bus, x, t, gain=1.0):
    a = int(t * SR); s = max(0, -a); n = min(len(x) - s, len(bus) - max(a, 0))
    if n > 0:
        bus[max(a, 0):max(a, 0) + n] += x[s:s + n] * gain


def mix(x, end, scenes, notes, name, dest):
    """narration, effects and music on one track"""
    raw, wav = OUT / f"{name}.v.wav", OUT / f"{name}.m.f32"
    n = int(end * SR)
    voice = np.frombuffer(sh("ffmpeg", "-v", "error", "-f", "f32le", "-ar", 24000, "-ac", 1, "-i", "-", "-af",
        "highpass=f=70,equalizer=f=260:t=q:w=1.1:g=-2,equalizer=f=3400:t=q:w=1.2:g=1.8,highshelf=f=8000:g=2,acompressor=threshold=-20dB:ratio=1.8:attack=12:release=160:makeup=3dB",
        "-ar", SR, "-f", "f32le", "-", input=x.astype(np.float32).tobytes()), np.float32)[:n]
    voice = np.pad(voice, (0, n - len(voice)))
    rng = np.random.default_rng(4); k = int(0.16 * SR); tail = rng.normal(0, 1, (k, 2)) * np.exp(-np.arange(k) / (0.026 * SR))[:, None]; tail[:int(0.004 * SR)] = 0
    size = n + k; spec = np.fft.rfft(voice, size); room = np.stack([np.fft.irfft(spec * np.fft.rfft(np.convolve(tail[:, c], np.ones(5) / 5, "same"), size), size)[:n] for c in (0, 1)], 1)
    level = np.sqrt((voice ** 2).mean()); room *= level * 0.055 / np.sqrt((room ** 2).mean())
    bus = np.repeat(voice[:, None], 2, 1) + room.astype(np.float32)
    talk = np.abs(voice[:n // 480 * 480]).reshape(-1, 480).max(1) > 0.02  # is somebody speaking? every 10 ms
    talk = np.convolve(talk, np.ones(45), "same") > 0; duck = np.convolve(np.where(talk, 0.0, 1.0), np.hanning(61) / np.hanning(61).sum(), "same")
    env = np.interp(np.arange(n), np.arange(len(duck)) * 480 + 240, duck).astype(np.float32)[:, None]
    fx = np.zeros((n, 2), np.float32); sync = json.loads((ROOT / "src/sfx.json").read_text())
    spans = {2 * round(s["start"] * FPS / 2): s["dur"] for s in scenes}
    for q in notes:
        if q["kind"] == "sfx" and q["at"] < spans.get(q["start"], 9) - 0.1:
            lay(fx, clip(ROOT / f"public/sfx/{q['id']}.mp3"), q["start"] / FPS + q["at"] - sync[q["id"]], q["vol"])
    bus += fx * 0.42
    songs = sorted((ROOT / "music").glob("*.mp3")); random.Random(name).shuffle(songs)
    if songs:  # another piece for every chapter and every change of mood, quiet under the voice, up in the pauses
        turns = [i for i, q in enumerate(scenes) if not i or q["type"] == "chapter" or q.get("mood")]; band, used, mood = np.zeros((n, 2), np.float32), [], "light"
        for i, j in zip(turns, turns[1:] + [None]):
            a, b, mood = scenes[i]["start"], scenes[j]["start"] if j else end, scenes[i].get("mood", mood)
            song = min([f for f in songs if f.name.startswith(mood)] or songs, key=used.count); used.append(song)
            y = clip(song); m = int((b - a + 0.5) * SR); y = np.concatenate([y] * (m // len(y) + 1))[:m].copy(); f = min(int(0.7 * SR), m // 3)
            y[-f:] *= np.linspace(1, 0, f)[:, None]; y[:int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))[:, None]; lay(band, y, a)
        bus += band * (0.085 + 0.20 * env)
    bus.astype(np.float32).tofile(wav); src = ("-f", "f32le", "-ar", SR, "-ac", 2, "-i", wav)
    log = subprocess.run([str(v) for v in ("ffmpeg", "-hide_banner", *src, "-af", "loudnorm=I=-14:TP=-1.5:print_format=json", "-f", "null", "-")], capture_output=True, text=True).stderr
    gain = -14 - float(json.loads(log[log.rindex("{"):log.rindex("}") + 1])["input_i"])
    sh("ffmpeg", "-y", "-v", "error", *src, "-af", f"volume={gain:.2f}dB,alimiter=limit=0.84:attack=3:release=60:level=0", "-c:a", "pcm_s16le", dest); wav.unlink()


# ---------- pictures ----------
def node(*a):
    subprocess.run(["node", *map(str, a)], check=True, cwd=ROOT)


def camera(scenes, notes, total):
    """For every frame: zoom, the point that stays still, shift and tilt. Slow push, hand-held drift, a knock when something heavy lands."""
    cam = {q["start"]: q for q in notes if q["kind"] == "cam"}; t = np.arange(total) / FPS; out = np.zeros((total, 6))
    if scenes and scenes[0].get("clean"):  # the clean look moves its own camera inside the picture
        out[:, 0], out[:, 1], out[:, 2] = 1, W / 2, H / 2
        return out
    starts = [2 * round(s["start"] * FPS / 2) for s in scenes] + [total]
    for i, (a, b) in enumerate(zip(starts, starts[1:])):
        q, u, p = cam.get(a, {"x": 960, "y": 540, "push": 0.03}), np.linspace(0, 1, max(1, b - a), endpoint=False), i * 3.7
        push = min(q["push"], 0.012 * (b - a) / FPS); f = np.arange(b - a); back = i % 3 == 2  # every third page the camera pulls out instead
        out[a:b, 0] = 1.02 + push * (1 - u if back else u); out[a:b, 1], out[a:b, 2] = min(max(q["x"], 0.3 * W), 0.7 * W), min(max(q["y"], 0.3 * H), 0.7 * H)  # keeps the edges of the page out of sight
        out[a:b, 3] = np.sin(f * 0.031 + p) * 4.5 + np.sin(f * 0.073 + 2 * p) * 1.8; out[a:b, 4] = np.cos(f * 0.027 + p) * 3.6 + np.sin(f * 0.061 + p) * 1.6; out[a:b, 5] = np.sin(f * 0.019 + p) * 0.14
        if i and scenes[i].get("enter", "cut") != "cut":  # no jump while the next sheet slides in
            k = min(8, b - a); w = (np.arange(k) / 8)[:, None]; out[a:a + k] = out[a - 1] * (1 - w) + out[a:a + k] * w
    for q in notes:
        hard = {"impact-medium-soft": 9, "impact-light-firm": 6, "foley-card-touch": 3}.get(q.get("id"), 0)
        if hard:
            t0 = q["start"] / FPS + q["at"]; k = (t >= t0) & (t < t0 + 0.4); d = t[k] - t0
            out[k, 4] += hard * np.exp(-11 * d) * np.cos(52 * d); out[k, 3] += 0.5 * hard * np.exp(-11 * d) * np.sin(44 * d); out[k, 0] += 0.0011 * hard * np.exp(-9 * d)
    return out


def shoot(scenes, name):
    """one picture for every look the film has"""
    d = OUT / f"{name}.frames"; d.mkdir(parents=True, exist_ok=True)
    for f in d.iterdir():
        f.unlink()
    (d.parent / f"{name}.props.json").write_text(json.dumps({"scenes": scenes}))
    node("frames.mjs", d.parent / f"{name}.props.json", d)
    return d, json.loads((d / "film.json").read_text())


def develop(d, film, scenes, sound, dest):
    """pictures + camera + sound -> mp4"""
    import cv2
    show, cam = film["show"], camera(scenes, film["notes"], film["total"])
    files = {int(f.stem): f for f in d.glob("*.jpeg")}
    get = lru_cache(24)(lambda k: cv2.imread(str(files[k])))

    still = bool(np.all(cam[:, 0] == 1) and not cam[:, 3:].any())  # the clean look moves its own camera, so the pictures go out as they are

    def frame(f):
        if still:
            return get(show[f // film.get("step", 2)]).data
        z, x, y, dx, dy, deg = cam[f]; a = np.deg2rad(deg); c, s = z * np.cos(a), z * np.sin(a)
        tx, ty = x - c * x + s * y + dx, y - s * x - c * y + dy
        return cv2.warpAffine(get(show[f // film.get("step", 2)]), np.array([[c, -s, tx], [s, c, ty]]), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).data
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", str(sound), "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-g", "48", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(dest)], stdin=subprocess.PIPE)
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        ahead, f = deque(), 0
        while ahead or f < film["total"]:
            while f < film["total"] and len(ahead) < 12:
                ahead.append(pool.submit(frame, f)); f += 1
            p.stdin.write(ahead.popleft().result())
    p.stdin.close()
    if p.wait():
        raise RuntimeError("ffmpeg failed")


def thumbnail(ep, dest):
    p = ep["thumb_photo"]; keep = ("img", "iw", "ih", "cut", "cw", "ch", "touch")
    props = OUT / "thumb.json"; OUT.mkdir(exist_ok=True); props.write_text(json.dumps({"thumb": ep["thumb"], "bg": ep["scenes"][0]["main"], "clean": ep.get("style") == "clean"} | {k: p[k] for k in keep + ("blur",) if k in p}))
    node("stills.mjs", props, dest.parent, 1, "thumb"); (dest.parent / "thumb.png").replace(dest); props.unlink()
