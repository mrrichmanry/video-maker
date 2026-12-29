"""Free video maker. No API keys, no accounts.

python episode.py rules                       scene types and limits for the script
python episode.py find "sears store" "farm"   free historical photos, contact sheet in out/find.jpg
python episode.py look 2017787115 il0737      photos with a grid (for "mark") and their cut-outs, out/look.jpg
python episode.py check   episodes/x.json     is the script valid, does it sound like a person?
python episode.py preview episodes/x.json     one small picture of every scene in out/check/
python episode.py build   episodes/x.json     finished video, thumbnail, subtitles and upload text in out/x/
python episode.py extras  episodes/x.json     the source links and disclosure lines for a description
"""
import http.client, io, json, random, re, shutil, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw
import make

ROOT = Path(__file__).resolve().parent
CFG = json.loads((ROOT / "channel.json").read_text(encoding="utf-8"))
MUSIC = (ROOT / "music/CREDITS.txt").read_text(encoding="utf-8").strip() if (ROOT / "music/CREDITS.txt").exists() else ""
FREE = re.compile(r"no known (copyright )?restrictions|public domain", re.I)
# Wikimedia Commons: only public domain, CC0 and plain CC BY (credited in the description), never share-alike, non-commercial or no-derivatives
OPEN = re.compile(r"^(public domain|pd\b.*|cc0( 1\.0)?|cc[ -]by[ -](1\.0|2\.0|2\.5|3\.0|4\.0)( [a-z]{2,3})?)$", re.I)
COMMONS = re.compile(r"https://commons\.wikimedia\.org/wiki/(File:[^\s?#]{3,200})")
UA = {"User-Agent": "video-maker-bot/1.0 (educational history videos; low volume)", "Api-User-Agent": "video-maker-bot/1.0"}


def keyof(item):
    """the short name a photo goes by on disk: the library's number, or wc- and a hash of the Commons file name"""
    m = COMMONS.match(item or "")
    if m:
        import hashlib
        return "wc-" + hashlib.sha1(urllib.parse.unquote(m[1]).replace(" ", "_").encode()).hexdigest()[:14]
    return (item or "").rstrip("/").split("/")[-1]


def commons_info(titles):
    """license, author and a large image address for Commons files, straight from Commons"""
    out = {}
    for k in range(0, len(titles), 40):
        q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 1280, "titles": "|".join(titles[k:k + 40])})
        d = json.loads(get("https://commons.wikimedia.org/w/api.php?" + q, wait=1.5))
        for pg in d.get("query", {}).get("pages", {}).values():
            ii = (pg.get("imageinfo") or [{}])[0]; md = ii.get("extmetadata", {}); val = lambda f: re.sub(r"<[^>]+>", "", str(md.get(f, {}).get("value", ""))).strip()
            lic, restr = val("LicenseShortName"), val("Restrictions")
            ok = bool(OPEN.match(lic)) and not re.search(r"trademark|insignia", restr, re.I) and ii.get("mime") in ("image/jpeg", "image/png", "image/tiff")
            out[pg["title"].replace(" ", "_")] = {"title": (val("ObjectName") or pg["title"][5:])[:120], "rights": f"Commons: {lic}" + (" (ok)" if ok else " (not usable)"),
                "url": ii.get("thumburl") or ii.get("url"), "page": ii.get("descriptionurl", ""), "credit": f"{val('Artist')[:80] or 'unknown author'}, {lic}", "ok": ok}
    return out


# ---------- scene rules: read by the writer (python episode.py rules) and enforced here ----------
# s40 = text up to 40 chars, n = number, i = integer, "?" = optional, [spec, min, max] = list
SPEC = {
    "photo": {"item": "s250", "look": "look?", "caption": "s46?", "note": "s26?", "mark": ["n", 4, 4]},
    "card": {"lines": ["s26", 1, 2], "over": "b?"},
    "title": {"text": "s90", "line": "s30?"},
    "chapter": {"number": "i?", "title": "s18", "line": "s26"},
    "quote": {"text": "s180", "by": "s60", "reader": "reader"},
    "stat": {"kicker": "s24", "value": "n", "prefix": "s3?", "suffix": "s10?", "decimals": "i?", "label": "s40", "tone": "tone"},
    "bars": {"title": "s44", "prefix": "s3?", "suffix": "s10?", "decimals": "i?", "items": [{"label": "s40", "value": "n", "tone": "tone"}, 2, 5]},
    "blocks": {"title": "s44", "unit": "s60", "icon": "pile?", "items": [{"label": "s18", "value": "n", "show": "s12", "tone": "tone"}, 2, 3]},
    "squares": {"title": "s44", "unit": "s60", "items": [{"label": "s20", "value": "n", "show": "s14", "tone": "tone"}, 2, 2]},
    "line": {"title": "s44", "points": [["n", 2, 2], 3, 8], "min": "n", "max": "n", "decimals": "i?", "suffix": "s4?"},
    "share": {"title": "s44", "value": "n", "label": "s40", "tone": "tone"},
    "picto": {"title": "s44", "count": "i", "total": "i", "label": "s34", "icon": "icon", "tone": "tone"},
    "timeline": {"title": "s44", "events": [{"year": "s8", "text": "s40"}, 3, 6]},
    "shelf": {"title": "s50", "sub": "s44?", "layout": "s4", "items": [{"item": "s250", "label": "s28", "tag": "s14?", "scale": "n?", "gold": "b?", "flat": "b?"}, 1, 6]},
    "list": {"title": "s44", "points": ["s44", 2, 5]},
    "map": {"title": "s44", "highlight": "states"},
    "front": {"title": "s40", "bbox": ["n", 4, 4], "countries": "countries", "points": [{"lon": "n", "lat": "n", "label": "s18"}, 0, 7],
              "arrows": [{"from": ["n", 2, 2], "to": ["n", 2, 2], "tone": "tone"}, 0, 6]},
}
HOOKS = {"number": "a shocking figure, said plainly, in the first sentence", "scene": "drops the viewer into one moment, in medias res, before saying why it matters",
         "question": "an open question the episode promises to answer", "myth": "what most people believe, then that it's wrong", "stakes": "why this matters to the viewer's money or life today",
         "flashforward": "shows the most dramatic moment first, then rewinds to how it began"}
CAT_TYPES = {"title", "chapter", "card", "stat", "quote", "photo", "list", "timeline", "bars", "shelf"}  # the catalogue look draws these
CLEAN_TYPES = {"photo", "card", "title", "chapter", "quote", "stat", "bars", "share", "line", "list", "timeline", "atlas", "shelf"}
SPEC["atlas"] = "atlas"  # checked by check_atlas
CLEAN_TYPES.add("three"); SPEC["three"] = "three"  # real 3D shots, checked by THREE_SHOTS
THREE_BASE = {"shot": "s12", "kicker": "s30?", "line": "s60?", "tone": "tone?"}
THREE_SHOTS = {"countdown": {"from": "i", "to": "i", "word": "s12?"}, "dial": {"labels": ["s5", 4, 16], "first": "i", "then": "i?"},
               "pile": {"from": "i?", "value": "i", "label": "s28?"}, "calendar": {"month": "s20?", "days": "i", "weekday": "i?", "gone": ["i", 0, 31]}, "ball": {"word": "s12?"},
               "number": {"from": "i?", "value": "i", "prefix": "s4?", "suffix": "s10?", "label": "s30?"}, "words": {"top": "s22?", "big": "s22"}}
ATLAS_MAIN = ("fill", "area", "arrow", "line", "unit", "battle", "pin", "text", "view", "date")
ATLAS_KEYS = set(ATLAS_MAIN) | {"tone", "from", "label", "sub", "kind", "count", "dash", "size", "trail", "fade"}
ATLAS_TONES = ["red", "gold", "teal", "ink", "blue", "gray", "green", "white"]
VALUES = {"hook": list(HOOKS), "tone": ["red", "gold", "teal", "ink"], "icon": ["person", "house", "store", "factory", "truck"], "look": ["print", "cut", "full"], "reader": ["man", "woman"], "pile": ["bill", "box"], "mood": ["light", "tense", "slow"]}
COMMON = ("type", "say", "source", "beat", "pace", "mood")
NOTES = """Hard rules for YouTube: pictures are only real photos: the Library of Congress, or Wikimedia Commons files that are public domain (U.S. government works such as NASA, NOAA, USGS, NIH, FBI, DOJ), CC0 or plain CC BY, checked against Commons at build time and credited in the description; maps come from Natural Earth; science can be explained with drawn diagrams. Never an AI-generated picture of a real place, event or person. For living people: only well-documented facts with a source, no guessing at motives or crimes that a court or official record does not state, no made-up likeness. Commons searches: "commons:words" in find. Every fact is checked against a page listed in "links" ({name, url}, at least 3 for a clean episode), and anything that can't be checked is cut. Each clean episode changes its hook, its opening and its shape from the ones before (python episode.py check tells you). The description ends with the sources, the photo credits and "Narration: synthetic voice." on its own.
Every scene has "type" and "say". Optional: "source" (needed for figures and quotations), "beat": true (a pause after this line, for a joke or a hard fact), "pace": "slow" or "fast", "mood": "light", "tense" or "slow" (the music from this scene on, set it on the first scene and wherever the story turns, usually on a chapter).
In say: *word* is stressed. | marks the moment something appears, right before the word that names it: one per bar, event, point, stack or second card line, in the same order.
In lines, title and points: *word* gets a highlighter, ~word~ is crossed out with a marker.
photo: item is an address found with "episode.py find". look: cut = scissored figure on coloured paper (one clear person, building or thing), print = taped photo (default), full = two-colour poster that fills the screen (rare).
  mark = [left, top, width, height] in percent draws a red circle, read the numbers off the grid of "episode.py look". note = a few handwritten words with an arrow, a side remark, never about a real person's looks or feelings.
card: over = true lays the words over the photo of the scene before. chapter: a title page, 3 to 6 per episode, number is optional.
quote: say is the quotation itself, word for word, read by another voice. Introduce the person in the scene before.
front: bbox is [west, south, east, north] in degrees, borders are today's, so say so in source when it matters. Arrows show movement.
map: US states, highlight is {"Ohio": "red"}. line: points are [year, value] in ascending order, min < every value < max.
blocks: one bill or box is one unit, at most 8. squares: areas to scale, show is the text for the value. picto: count out of total, total at most 100.
title: the episode's title on screen, right after the hook (clean style only).
atlas (clean style): an animated map on a table, the camera glides between views. base "us" (US states) or "world" (countries, today's borders, so say so in source). view [west, south, east, north].
  steps (1 to 8) appear at the | marks: {"view": bbox} moves the camera, {"fill": [names], "tone", "from": [lon, lat]} colours regions spreading from a point,
  {"area": [[lon, lat], ...], "tone"} a drawn territory, {"arrow": [[lon, lat], ...], "tone"} an advance, {"line": [...], "tone", "dash": true} a front or route,
  {"unit": [[lon, lat], ...], "kind": soldier/ship/cannon, "tone", "count", "label"} figures marching, {"battle": [lon, lat], "label", "sub"}, {"pin": [lon, lat], "label"},
  {"text": [lon, lat], "label"} a big name on the map, {"date": "July 1863"}. A step can combine view or date with one other thing. held: steps already on the map at the start.
  Optional: title (kicker), date, legend [{"tone", "label"}], rivers ["Mississippi"] to light up. say may run to 80 words. tones: red gold teal ink blue gray green white.
Episode level: "style": "clean" (dark studio, 3D camera; only photo, card, title, chapter, quote, stat, bars, share, line, list, timeline) and "hook": one of number, scene, question, myth, stakes, flashforward. title, description, tags, thumb (up to 3 short lines), thumb_item (photo with one clear figure), pronounce (optional, {"Spiegel": "spˈiɡᵊl"} in IPA)."""
# phrases that make people think of a chatbot, and stiff forms nobody says out loud
STALE = r"here'?s the (thing|kicker|twist)|let that sink in|game.?changer|the rest is history|little did (they|he|she|anyone) know|in a world|delve|testament to|(it'?s|was|is) not just|more than just|changed everything|buckle up|dive in|at the end of the day|tapestry|landscape of|navigat(e|ing) the|unprecedented|pivotal|crucial|moreover|furthermore|additionally|in conclusion"
STIFF = r"\b(it is|that is|there is|he is|she is|they are|we are|you are|do not|does not|did not|is not|was not|were not|are not|cannot|could not|would not|will not|had not|has not|have not|what is|who is|let us|i am|you will|they will|it will)\b"


def names(kind):
    f, key = (("us-atlas/states-10m.json", "states") if kind == "states" else ("world-atlas/countries-50m.json", "countries"))
    g = json.loads((ROOT / "node_modules" / f).read_text())["objects"][key]["geometries"]
    return {x["properties"]["name"] for x in g}


def bad(v, spec, at):
    num = isinstance(v, (int, float)) and not isinstance(v, bool)
    if isinstance(spec, list):
        inner, lo, hi = spec
        if not isinstance(v, list) or not lo <= len(v) <= hi:
            return [f"{at}: needs a list of {lo} to {hi}"]
        return [e for k, x in enumerate(v) for e in bad(x, inner, f"{at}[{k}]")]
    if isinstance(spec, dict):
        if not isinstance(v, dict):
            return [f"{at}: needs an object"]
        out = [f"{at}: unknown field {k}" for k in v if k not in spec]
        for k, s in spec.items():
            opt = isinstance(s, str) and s.endswith("?") or k == "mark"
            if v.get(k) is None:
                out += [] if opt else [f"{at}.{k}: missing"]
            else:
                out += bad(v[k], s.rstrip("?") if isinstance(s, str) else s, f"{at}.{k}")
        return out
    if spec == "n":
        return [] if num else [f"{at}: needs a number"]
    if spec == "i":
        return [] if isinstance(v, int) and num else [f"{at}: needs an integer"]
    if spec == "b":
        return [] if isinstance(v, bool) else [f"{at}: needs true or false"]
    if spec in VALUES:
        return [] if v in VALUES[spec] else [f"{at}: must be one of {VALUES[spec]}"]
    if spec in ("states", "countries"):
        if not isinstance(v, dict):
            return [f"{at}: needs an object"]
        known = names(spec)
        return [f"{at}: {k!r} is not a known name or tone" for k, t in v.items() if k not in known or t not in VALUES["tone"]]
    n = int(spec[1:])
    return [] if isinstance(v, str) and 0 < len(re.sub(r"[*~]", "", v)) <= n else [f"{at}: text of 1 to {n} characters"]


def slots(s):
    """how many things appear one by one in a scene"""
    many = {"bars": "items", "blocks": "items", "squares": "items", "timeline": "events", "list": "points", "card": "lines", "front": "arrows"}.get(s["type"])
    return len(s[many]) if many else len(s["highlight"]) if s["type"] == "map" else len(s.get("steps") or [1]) if s["type"] == "atlas" else 2 if s["type"] == "chapter" else 1


def lonlat(v):
    return isinstance(v, list) and len(v) == 2 and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in v) and -180 <= v[0] <= 180 and -85 <= v[1] <= 85


def bbox_ok(v):
    return isinstance(v, list) and len(v) == 4 and all(isinstance(x, (int, float)) for x in v) and -180 <= v[0] < v[2] <= 180 and -85 <= v[1] < v[3] <= 85


def check_atlas(s, at):
    out, base = [], s.get("base", "us")
    if base not in ("us", "world"):
        return [f"{at}: base is us or world"]
    known = names("states") | names("countries")
    extra = set(s) - set(COMMON) - {"base", "view", "extent", "held", "steps", "title", "date", "legend", "rivers"}
    out += [f"{at}: unknown field {k}" for k in extra]
    if not bbox_ok(s.get("view")) or (s.get("extent") is not None and not bbox_ok(s["extent"])):
        out.append(f"{at}: view (and extent) are [west, south, east, north]")
    if s.get("title") is not None and not (isinstance(s["title"], str) and 0 < len(s["title"]) <= 40):
        out.append(f"{at}: title of 1 to 40 characters")
    if s.get("date") is not None and not (isinstance(s["date"], str) and 0 < len(s["date"]) <= 20):
        out.append(f"{at}: date of 1 to 20 characters")
    lg = s.get("legend", [])
    if not isinstance(lg, list) or len(lg) > 4 or any(not isinstance(x, dict) or x.get("tone") not in ATLAS_TONES or not isinstance(x.get("label"), str) or not 0 < len(x["label"]) <= 20 for x in lg):
        out.append(f"{at}: legend is up to 4 of {{tone, label up to 20 characters}}")
    steps, held = s.get("steps"), s.get("held", [])
    if not isinstance(steps, list) or not 1 <= len(steps) <= 8 or not isinstance(held, list) or len(held) > 12:
        return out + [f"{at}: steps is a list of 1 to 8, held up to 12"]
    for k, st in [(f"step {j}", x) for j, x in enumerate(steps)] + [(f"held {j}", x) for j, x in enumerate(held)]:
        w = f"{at} {k}"
        if not isinstance(st, dict):
            out.append(f"{w}: needs an object"); continue
        main = [x for x in ATLAS_MAIN if x in st]
        if not main or len([x for x in main if x not in ("view", "date")]) > 1:
            out.append(f"{w}: needs one of {ATLAS_MAIN}, view or date may come with one other")
        out += [f"{w}: unknown field {x}" for x in st if x not in ATLAS_KEYS]
        if st.get("tone") is not None and st["tone"] not in ATLAS_TONES:
            out.append(f"{w}: tone is one of {ATLAS_TONES}")
        if "fill" in st and (not isinstance(st["fill"], list) or not st["fill"] or any(x not in known for x in st["fill"])):
            out.append(f"{w}: fill names must be known states or countries: {[x for x in st.get('fill') or [] if x not in known]}")
        for key in ("area", "arrow", "line", "unit"):
            if key in st and (not isinstance(st[key], list) or not (1 if key == "unit" else 2) <= len(st[key]) <= 40 or not all(lonlat(p) for p in st[key])):
                out.append(f"{w}: {key} is a list of [lon, lat]")
        for key in ("battle", "pin", "text", "from"):
            if key in st and not lonlat(st[key]):
                out.append(f"{w}: {key} is [lon, lat]")
        if "view" in st and not bbox_ok(st["view"]):
            out.append(f"{w}: view is [west, south, east, north]")
        if any(x in st for x in ("pin", "text")) and not st.get("label"):
            out.append(f"{w}: needs a label")
        if st.get("label") is not None and not (isinstance(st["label"], str) and 0 < len(st["label"]) <= 24) or st.get("sub") is not None and not (isinstance(st["sub"], str) and len(st["sub"]) <= 30):
            out.append(f"{w}: label up to 24 characters, sub up to 30")
        if st.get("date") is not None and not (isinstance(st["date"], str) and 0 < len(st["date"]) <= 20):
            out.append(f"{w}: date of 1 to 20 characters")
        if st.get("kind") not in (None, "soldier", "ship", "cannon") or st.get("count") not in (None, 1, 2, 3, 4):
            out.append(f"{w}: kind is soldier, ship or cannon, count 1 to 4")
    return out


def check_scene(s, i):
    at = f"scene {i}"
    if not isinstance(s, dict) or s.get("type") not in SPEC:
        return [f"{at}: unknown type"]
    t, body = s["type"], {k: v for k, v in s.items() if k not in COMMON}
    if t == "three":
        out = [f"{at}: shot must be one of {list(THREE_SHOTS)}"] if body.get("shot") not in THREE_SHOTS else bad(body, THREE_BASE | THREE_SHOTS[body["shot"]], f"{at} (three {body['shot']})")
    else:
        out = check_atlas(s, f"{at} (atlas)") if t == "atlas" else bad(body, SPEC[t], f"{at} ({t})")
    say, most = s.get("say"), 80 if t == "atlas" else 46
    if not isinstance(say, str) or not 2 <= len(say.split()) <= most:
        return out + [f"{at}: say needs 2 to {most} words"]
    if re.search(r"\d", say):
        out.append(f"{at}: write numbers in say as words, exactly as they should be spoken")
    if re.search(r"[—–;:()\[\]]", say):
        out.append(f"{at}: no dashes, semicolons, colons or brackets in say, a voice cannot read them")
    if say.count("*") % 2:
        out.append(f"{at}: a * is not closed")
    if s.get("pace") not in (None, "slow", "fast") or s.get("beat") not in (None, True, False) or s.get("mood") not in (None, *VALUES["mood"]):
        out.append(f"{at}: pace is slow or fast, beat is true or false, mood is one of {VALUES['mood']}")
    if t in ("stat", "blocks", "line", "bars", "squares", "picto", "share", "quote", "atlas") and not s.get("source"):
        out.append(f"{at}: needs a source")
    if len(str(s.get("source") or "")) > 90:
        out.append(f"{at}: source over 90 characters")
    if t == "photo" and not (re.fullmatch(r"https://www\.loc\.gov/item/[\w.-]+/?", str(s.get("item"))) or COMMONS.fullmatch(str(s.get("item")))):
        out.append(f"{at}: item must look like https://www.loc.gov/item/2017745678/ or https://commons.wikimedia.org/wiki/File:Name.jpg")
    if out:
        return out
    if t != "quote":
        for m in re.finditer(STALE, say, re.I):
            out.append(f"{at}: {m[0]!r} sounds like a chatbot, say it your own way")
    if say.count("|") not in (0, 1, slots(s), slots(s) - 1):
        out.append(f"{at}: say has {say.count('|')} marks | but {slots(s)} things appear")
    if t == "quote" and [re.sub(r"\W", "", w).lower() for w in say.split()] != [re.sub(r"\W", "", w).lower() for w in s["text"].split()] and not re.search(r"\d", s["text"]):
        out.append(f"{at}: say must be the quotation in text, word for word")
    if t == "line":
        xs, ys = [p[0] for p in s["points"]], [p[1] for p in s["points"]]
        if xs != sorted(set(xs)) or not s["min"] < s["max"] or min(ys) < s["min"] or max(ys) > s["max"]:
            out.append(f"{at}: points must ascend and fit inside min and max")
    if t == "bars":
        units = {x["label"].rsplit(",", 1)[1].strip().lower() for x in s["items"] if "," in x["label"] and x["label"].rsplit(",", 1)[1].strip().lower() in ("mph", "ft", "feet", "miles", "mi", "lb", "pounds", "tons", "years", "days", "hours", "people", "%", "percent", "dollars", "acres")}
        if len(units) > 1:
            out.append(f"{at}: bars mix units ({', '.join(sorted(units))}); every bar is drawn on one scale with one prefix and suffix, so use one unit or split the scene")
    if t in ("blocks", "bars", "squares") and any(x["value"] <= 0 for x in s["items"]):
        out.append(f"{at}: values must be above zero")
    if t == "blocks" and max(x["value"] for x in s["items"]) > 8:
        out.append(f"{at}: blocks go up to 8")
    if t == "picto" and not 0 < s["count"] <= s["total"] <= 100:
        out.append(f"{at}: needs 0 < count <= total <= 100")
    if t == "share" and not 0 < s["value"] <= 100:
        out.append(f"{at}: value is a percentage")
    if s.get("mark") and not (all(0 <= v <= 100 for v in s["mark"]) and s["mark"][0] + s["mark"][2] <= 100 and s["mark"][1] + s["mark"][3] <= 100 and min(s["mark"][2:]) >= 3):
        out.append(f"{at}: mark is [left, top, width, height] in percent and must lie inside the photo")
    if t == "front":
        w, so, e, n = s["bbox"]
        if not (-180 <= w < e <= 180 and -60 <= so < n <= 80):
            out.append(f"{at}: bad bbox")
        spots = [(p["lon"], p["lat"]) for p in s["points"]] + [tuple(a[k]) for a in s["arrows"] for k in ("from", "to")]
        if any(not (w <= x <= e and so <= y <= n) for x, y in spots):
            out.append(f"{at}: every point and arrow must lie inside bbox")
    return out


def check_episode(ep):
    if not isinstance(ep, dict) or not isinstance(ep.get("scenes"), list):
        return ["needs an object with a scenes list"]
    out = bad({k: ep.get(k) for k in ("title", "description", "tags", "thumb", "thumb_item")},
              {"title": "s90", "description": "s3500", "tags": ["s40", 3, 15], "thumb": ["s16", 1, 3], "thumb_item": "s250"}, "episode")
    sc = ep["scenes"]
    out += [e for i, s in enumerate(sc) for e in check_scene(s, i)]
    links = ep.get("links", [])  # the pages the facts were checked against, listed in the description
    if not isinstance(links, list) or len(links) > 30 or any(not isinstance(x, dict) or not isinstance(x.get("name"), str) or not 0 < len(x["name"]) <= 90 or not re.fullmatch(r"https://[^\s<>\"]{4,300}", str(x.get("url"))) for x in links):
        out.append("links is up to 30 of {name, url}, each url https")
    if ep.get("style") == "clean" and len(links) < 3:
        out.append("a clean episode lists at least 3 source links, the pages its facts were checked against")
    if ep.get("style") not in (None, "collage", "clean"):
        out.append("style is collage or clean")
    if ep.get("style") == "clean":
        out += [f"scene {i}: the clean style has no {s.get('type')} scenes" for i, s in enumerate(sc) if s.get("type") not in CLEAN_TYPES]
        if ep.get("paper") == "catalogue":
            out += [f"scene {i}: the catalogue look has no {s.get('type')} scenes" for i, s in enumerate(sc) if s.get("type") not in CAT_TYPES]
        if ep.get("hook") not in HOOKS:
            out.append(f"a clean episode names its hook, one of {list(HOOKS)}")
        firsts = [s.get("type") for s in sc[:8]]
        if "title" not in firsts:
            out.append("the title scene comes after the hook, within the first 8 scenes")
        if sum(len(s.get("say", "").split()) for s in sc[:firsts.index("title")] if "title" in firsts) > 95:
            out.append("the hook before the title is over 95 words, keep it under about 30 seconds")
    elif any(s.get("type") == "title" for s in sc):
        out.append("title scenes are for the clean style")
    if not out:
        try:
            n = len(upload_text(ep)) - len(ep["title"])
            if n > 4800:  # chapter times grow by a few characters once real, so keep room under YouTube's 5,000
                out.append(f"description and credits come to about {n} characters, keep them under 4,800: use fewer photos or a shorter description")
        except Exception as e:
            out.append(f"description could not be built: {e}")
    if out:
        return out
    text = " ".join(make.bare(s["say"])[0] for s in sc if s["type"] != "quote")
    words, kinds = sum(len(s["say"].split()) for s in sc), [s["type"] for s in sc]
    if not CFG["words"][0] <= words <= CFG["words"][1]:
        out.append(f"narration is {words} words, needs {CFG['words'][0]} to {CFG['words'][1]}")
    if len(set(kinds)) < 8:
        out.append("use at least 8 different scene types")
    looks = [s["type"] + ":" + s.get("shot", s.get("layout", "")) if s["type"] in ("three", "shelf") else s["type"] for s in sc]  # different 3D shots look different
    if any(looks[i] == looks[i + 1] == looks[i + 2] for i in range(len(looks) - 2)):
        out.append("never use the same type three times in a row")
    if kinds[-1] == "chapter" or not 3 <= kinds.count("chapter") <= 6:
        out.append("needs 3 to 6 chapter scenes, not at the end")
    if any(s.get("over") and (not i or kinds[i - 1] != "photo") for i, s in enumerate(sc)):
        out.append("a card with over needs a photo in the scene before")
    seen = [s["item"] for s in sc if s["type"] == "photo"]
    if len(seen) != len(set(seen)):
        out.append("use each photo once")
    # does it sound like somebody talking?
    stiff = re.findall(STIFF, text, re.I); short = len(re.findall(r"\b\w+['’](s|t|re|ve|ll|d|m)\b", text))
    if len(stiff) > 6:
        out.append(f"{len(stiff)} stiff forms, write it's, don't, wasn't as people say them: {', '.join(sorted({x.lower() for x in stiff})[:8])}")
    if short < words / 45:
        out.append(f"only {short} contractions in {words} words, people use more when they talk")
    n = [len(x.split()) for x in re.split(r"[.?!]+", text) if x.strip()]
    if sum(k <= 5 for k in n) < len(n) * 0.18 or sum(k >= 14 for k in n) < len(n) * 0.1:
        out.append("sentences are too even, mix very short ones with long ones")
    return out


# ---------- photos ----------
def get(url, tries=7, wait=1.5):
    for k in range(tries):
        try:
            time.sleep(wait)  # stay well under the library's limits
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA if "wikimedia.org" in url else {"User-Agent": "econ-video-builder/1.0"}), timeout=60).read()
        except urllib.error.HTTPError as e:
            if (e.code != 429 and e.code < 500) or k == tries - 1:
                raise
            time.sleep(max(min(int(e.headers.get("retry-after") or 0), 120), 30 * (k + 1)))  # Commons asks for long pauses when busy
        except (http.client.IncompleteRead, urllib.error.URLError, TimeoutError, ConnectionError):
            if k == tries - 1:
                raise
            time.sleep(15 * (k + 1))


def rights(item):
    return " ".join(str(item.get(k) or "") for k in ("rights_advisory", "rights_information"))


INDEX = ROOT / "photos.json"  # what find() saw, so that building needs no second lookup


def index():
    return json.loads(INDEX.read_text(encoding="utf-8")) if INDEX.exists() else {}


def find(words):
    cells, known = [], index()
    for w in words:
        if w.startswith("commons:"):  # Wikimedia Commons, for recent and science topics the library doesn't cover
            print(f"\n{w}")
            try:
                q = urllib.parse.urlencode({"action": "query", "format": "json", "list": "search", "srnamespace": 6, "srlimit": 20, "srsearch": w[8:].strip() + " filetype:bitmap"})
                for k in range(4):  # Commons search is often "too busy" for a moment
                    ans = json.loads(get("https://commons.wikimedia.org/w/api.php?" + q, wait=1.5 + 15 * k))
                    if "too-busy" not in str(ans.get("error", {}).get("code", "")):
                        break
                if "query" not in ans:
                    print(f"  Commons said: {str(ans)[:300]}")
                titles = [x["title"].replace(" ", "_") for x in ans.get("query", {}).get("search", [])]
                info = commons_info(titles)
            except (urllib.error.HTTPError, urllib.error.URLError) as e:
                print(f"  skipped, Commons answered {e}"); continue
            for t in titles:
                h = info.get(t)
                if not h or not h["ok"] or not h["url"]:
                    continue
                item = "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(t, safe=":/()_,'"); key = keyof(item)
                known[key] = {k: h[k] for k in ("title", "rights", "url", "page", "credit")} | {"file": t}
                cells.append((len(cells), h["url"].replace("/1280px-", "/330px-"))); print(f"  [{cells[-1][0]}] {item}  {h['credit'][:60]}  {h['title'][:60]}")
            continue
        url = "https://www.loc.gov/photos/?" + urllib.parse.urlencode({"q": w, "fo": "json", "c": 15, "at": "results"})
        print(f"\n{w}")
        try:
            results = json.loads(get(url))["results"]
        except urllib.error.HTTPError as e:
            print(f"  skipped, the library answered {e.code}")
            continue
        for x in results:
            pics = [u for u in x.get("image_url") or [] if "tile.loc.gov" in u]
            m = re.search(r"/item/([\w.-]+)", x.get("id", ""))
            if x.get("access_restricted") or not pics or not m or not FREE.search(rights(x.get("item") or {})):
                continue
            cells.append((len(cells), pics[0].split("#")[0]))
            size = lambda u: int((re.search(r"[#&]w=(\d+)", u) or [0, 0])[1])
            known[m[1]] = {"title": x.get("title", "")[:120], "rights": rights(x["item"])[:200], "url": max(pics, key=size).split("#")[0]}
            print(f"  [{cells[-1][0]}] https://www.loc.gov/item/{m[1]}/  {str(x.get('date'))[:4]}  {x.get('title', '')[:90]}")
    sheet = Image.new("RGB", (6 * 260, max(1, -(-len(cells) // 6)) * 220), "white")
    def thumb(c):
        try:
            return get(c[1], tries=1 if "wikimedia" in c[1] else 4, wait=1.5 if "wikimedia" in c[1] else 0.5)
        except Exception as e:  # a missing thumbnail leaves a grey cell, not a lost search
            print(f"  [{c[0]}] no thumbnail: {e}"); return None
    with ThreadPoolExecutor(2) as pool:
        thumbs = list(pool.map(thumb, cells))
    for (n, _), raw in zip(cells, thumbs):
        im = Image.open(io.BytesIO(raw)).convert("RGB") if raw else Image.new("RGB", (250, 190), "#999"); im.thumbnail((250, 190))
        x, y = n % 6 * 260, n // 6 * 220
        sheet.paste(im, (x + 5, y + 25)); ImageDraw.Draw(sheet).text((x + 5, y + 5), str(n), fill="black", font_size=16)
    (ROOT / "out").mkdir(exist_ok=True); sheet.save(ROOT / "out/find.jpg")
    INDEX.write_text(json.dumps(known, indent=0, ensure_ascii=False), encoding="utf-8")


def fetch(item, known, i="?"):
    """the photo itself, from the cache, the library or Commons, and only if it is free to use"""
    key = keyof(item); f = ROOT / f".photos/{key}.jpg"; f.parent.mkdir(exist_ok=True)
    m = COMMONS.match(item)
    if m and not f.exists():  # Commons licenses are read again at build time, never trusted from the index alone
        t = urllib.parse.unquote(m[1]).replace(" ", "_"); h = commons_info([t]).get(t)
        if not h or not h["ok"] or not h["url"]:
            raise SystemExit(f"scene {i}: {item} is not free to use here: {h and h['rights']}")
        known[key] = {k: h[k] for k in ("title", "rights", "url", "page", "credit")} | {"file": t}; INDEX.write_text(json.dumps(known, indent=0, ensure_ascii=False), encoding="utf-8")
        f.write_bytes(get(h["url"], wait=0.5)); return f
    if not f.exists():
        hit = known.get(key)
        if not hit:
            d = json.loads(get(f"https://www.loc.gov/item/{key}/?fo=json&at=item,resources"))
            files = [x for r in d["resources"] for group in r.get("files", []) for x in group if x.get("mimetype") == "image/jpeg" and x.get("width")]
            hit = {"title": d["item"].get("title", "")[:120], "rights": rights(d["item"])[:200], "url": max(files, key=lambda x: min(x["width"], 2200))["url"]}
            known[key] = hit
            INDEX.write_text(json.dumps(known, indent=0, ensure_ascii=False), encoding="utf-8")
        if not FREE.search(hit["rights"]):
            raise SystemExit(f"scene {i}: photo {key} is not free to use: {hit['rights']}")
        f.write_bytes(get(hit["url"], wait=0.5))
    return f


def scissors(key, im):
    """cut-out of a photo, kept because it takes ten seconds to make"""
    import pictures
    f, j = ROOT / f".photos/{key}.cut.png", ROOT / f".photos/{key}.cut.json"
    if not j.exists():
        got = pictures.cut(im, sum(map(ord, key)))
        if got:
            got[0].save(f)
        j.write_text(json.dumps(got and got[1]))
    facts = json.loads(j.read_text())
    return (f, facts) if facts else None


def look(keys):
    """What the marker coordinates refer to: the photo as it will be shown, with a line every ten percent, and its cut-out"""
    import pictures
    known, sheet = index(), Image.new("RGB", (1240, 470 * len(keys)), "#FFC72C")
    for n, key in enumerate(keys):
        item = key if key.startswith("https://") else f"https://www.loc.gov/item/{key.rstrip('/').split('/')[-1]}/"; key = keyof(item); im = pictures.clean(fetch(item, known)); cut = scissors(key, im)
        im = im.convert("RGB"); d = ImageDraw.Draw(im)
        for k in range(1, 10):
            c = "#FF3C28" if k == 5 else "#FFC828"
            d.line([(im.width * k / 10, 0), (im.width * k / 10, im.height)], fill=c, width=3); d.line([(0, im.height * k / 10), (im.width, im.height * k / 10)], fill=c, width=3)
        im.thumbnail((610, 440)); sheet.paste(im, (5, 470 * n + 25)); ImageDraw.Draw(sheet).text((8, 470 * n + 3), f"{key}  {known.get(key, {}).get('title', '')}  " + ("" if cut else "(no clear figure, look: cut will not work)"), fill="black", font_size=16)
        if cut:
            q = Image.open(cut[0]); q.thumbnail((600, 440)); sheet.paste(q, (630, 470 * n + 25), q)
    (ROOT / "out").mkdir(exist_ok=True); sheet.save(ROOT / "out/look.jpg", quality=88); print("out/look.jpg")


# ---------- art direction ----------
MAIN = ["sun", "sky", "tomato", "mint", "pink", "cobalt"]
PLAIN = ["white", "graph", "news", "kraft", "mat"]
INKS = {"sun": ("#7A1420", "#FFC72C"), "sky": ("#1B2F8F", "#BFE6F7"), "tomato": ("#3A0F2B", "#FF8A5C"), "mint": ("#12324A", "#8FDDB8"), "pink": ("#1B2F8F", "#FF9DB8"), "cobalt": ("#17205C", "#FFD45E")}


def design(ep, name):
    """Colours, papers, page changes and layouts. Drawn by lot from the name of the episode, so no two episodes look alike but each looks the same every time."""
    r = random.Random(name); hues = MAIN[:]; r.shuffle(hues); main, k, last, piles, since = hues[0], 0, "", [], 0
    for i, s in enumerate(ep["scenes"]):
        t = s["type"]
        if t == "chapter":
            k += 1; main = hues[k % len(hues)]; piles = []
        others = [h for h in hues if h != main]
        pool = [main] * 5 + others * 1 + PLAIN * 1
        if t in ("bars", "line", "map", "blocks", "squares"):
            pool = [main] * 2 + PLAIN[:3] + ["cobalt", "mat"] + others[:2]
        if t == "quote":
            pool = ["kraft", "mat", main, main]
        pool = [p for p in pool if p != last and not (t == "timeline" and p == "news")]
        s["main"], s["bg"] = main, r.choice(pool); last = s["bg"] if t != "chapter" else main
        since += 1
        s["enter"] = "up" if t == "chapter" and i else r.choice(["left", "right", "left", "right", "up"]) if i and not s.get("over") and since > 3 and r.random() < 0.45 else "cut"
        since = 0 if s["enter"] != "cut" else since
        if t == "photo" and s["look"] == "print":
            if not s.get("note") and r.random() < 0.6:
                s["pile"] = piles[-2:][::-1]
            piles.append({q: s[q] for q in ("img", "iw", "ih")})
        if s.get("over"):
            p = ep["scenes"][i - 1]; s["under"] = {q: v for q, v in p.items() if q not in ("say", "source", "enter")} | {"n": i - 1}


def clean_design(ep):
    """The clean look: no colours drawn by lot, mostly cuts, a dissolve into chapters, photos lie behind photos."""
    piles = []
    for i, s in enumerate(ep["scenes"]):
        s["clean"], s["main"], s["bg"] = True, "ink", "ink"
        s["enter"] = "fade" if i and (s["type"] in ("chapter", "title") or i % 5 == 0) else "cut"
        if s["type"] == "photo":
            s["pile"] = piles[-2:][::-1]; piles.append({q: s[q] for q in ("img", "iw", "ih")})
        if s.get("over"):
            p = ep["scenes"][i - 1]; s["under"] = {q: v for q, v in p.items() if q not in ("say", "source", "enter", "pile")} | {"n": i - 1}
    last = None
    for s in ep["scenes"]:  # shelves flow into each other: the next one starts from where the last one ended
        if s["type"] == "shelf":
            s["enter"], s["inkdark"] = "cut", True
            if last:
                s["prev"] = {q: last[q] for q in ("title", "sub", "layout", "items") if q in last} | {"items": [{q: v for q, v in it.items() if q != "item"} for it in last["items"]]}
            last = s
        else:
            last = None
    if ep.get("paper") == "catalogue":  # one soft ground per chapter, a dark one for quotations, everything melts into the next
        cycle, k, was = ["cream", "sage", "sky", "blush", "sand"], 0, None
        for i, s in enumerate(ep["scenes"]):
            if s["type"] == "chapter":
                k += 1
            nxt = ep["scenes"][i + 1] if i + 1 < len(ep["scenes"]) else {}
            s["cat"], s["enter"], s["tone"], s["was"] = True, "cut", "slate" if s["type"] == "quote" else cycle[k % len(cycle)], was
            s["inkdark"], s["keep"] = s["tone"] != "slate", nxt.get("type") == s["type"] and s["type"] in ("shelf", "photo")
            if s["type"] == "shelf" and s.get("prev"):
                s["prev"]["tone"] = was
            if s["type"] == "photo" and i and ep["scenes"][i - 1]["type"] == "photo":
                p = ep["scenes"][i - 1]; s["after"] = {"img": p["img"], "iw": p["iw"], "ih": p["ih"], "n": i - 1, "caption": bool(p.get("caption"))}
            was = s["tone"]
    if ep.get("paper") == "ink":  # the ink look: photos alternate cream and night, words sit over the last engraving
        back, k = None, 0
        for s in ep["scenes"]:
            s["inked"], s["enter"] = True, "fade" if s["type"] in ("chapter", "title") else "cut"
            if s["type"] == "photo" and s.get("ink"):
                s["paper"] = "cream" if k % 2 == 0 else "night"; k += 1; back = s["inkn"]
            elif back:
                s["back"] = back
            s["inkdark"] = s.get("paper") == "cream" or s["type"] in ("title", "chapter")


def photos(ep, name):
    """Fetches and prepares every photo: print, cut-out or poster."""
    import pictures
    pub, known = ROOT / "public" / name, index()
    pub.mkdir(parents=True, exist_ok=True)
    jobs = [(i, s) for i, s in enumerate(ep["scenes"]) if s["type"] == "photo"]
    ep["thumb_photo"] = {"type": "photo", "item": ep["thumb_item"], "look": "cut"}
    for i, s in jobs + [("thumbnail", ep["thumb_photo"])]:
        key = keyof(s["item"]); im = pictures.clean(fetch(s["item"], known, i)); s["look"] = s.get("look", "print")
        im.save(pub / f"{key}.jpg", quality=90); s |= {"img": f"{name}/{key}.jpg", "iw": im.width, "ih": im.height}
        if ep.get("style") == "clean":  # the soft background of the clean look, blurred once here and not on every frame
            from PIL import ImageFilter
            b = im.convert("RGB"); b.thumbnail((640, 640)); b.filter(ImageFilter.GaussianBlur(14)).save(pub / f"{key}.b.jpg", quality=85); s["blur"] = f"{name}/{key}.b.jpg"
        if ep.get("paper") == "ink" and s is not ep["thumb_photo"]:  # the engraved versions, on cream and on night
            pictures.inkify(im).save(pub / f"{key}.k.jpg", quality=88); pictures.inkify(im, True).save(pub / f"{key}.n.jpg", quality=88)
            s |= {"ink": f"{name}/{key}.k.jpg", "inkn": f"{name}/{key}.n.jpg"}
        if s["look"] == "cut":
            got = scissors(key, im)
            if got:
                shutil.copy(got[0], pub / f"{key}.png"); w, h = Image.open(got[0]).size; s |= {"cut": f"{name}/{key}.png", "cw": w, "ch": h} | got[1]
            else:
                print(f"scene {i}: no clear figure in {key}, shown as a print"); s["look"] = "print"
    for i, s in enumerate(ep["scenes"]):  # catalogue shelves: each object lifted off its background, in colour
        for it in s.get("items", []) if s["type"] == "shelf" else []:
            key = keyof(it["item"]); got = pictures.lift(Image.open(fetch(it["item"], known, i)), it.get("flat", False))
            if not got:
                raise SystemExit(f"scene {i}: no clear object in {key}")
            tag = ".flat" if it.get("flat") else ".lift"
            got.save(pub / f"{key}{tag}.png"); it |= {"cut": f"{name}/{key}{tag}.png", "cw": got.width, "ch": got.height}
    pictures.cutter.cache_clear()  # gives the memory back before the browser starts
    if ep.get("style") == "clean":
        return clean_design(ep)
    design(ep, name)
    for i, s in jobs:
        if s["look"] == "full":
            key = keyof(s["item"]); pictures.poster(Image.open(pub / f"{key}.jpg"), *INKS[s["main"]]).save(pub / f"{key}.p.jpg", quality=88); s["poster"] = f"{name}/{key}.p.jpg"
    for i, s in enumerate(ep["scenes"]):
        if s.get("over"):
            s["under"] |= {q: v for q, v in ep["scenes"][i - 1].items() if q in ("poster",)}


# ---------- video ----------
def load(path):
    ep = json.loads(Path(path).read_text(encoding="utf-8"))
    errs = check_episode(ep)
    if errs:
        raise SystemExit("NOT VALID\n- " + "\n- ".join(errs))
    lilt = 1 - (sum(map(ord, Path(path).stem)) % 4) / 100 if ep.get("style") == "clean" else 1  # each clean episode reads up to 3% slower, never faster, so no two sound timed alike
    return ep | {"speed": CFG["speed"] * lilt, "pronounce": CFG.get("pronounce", {}) | ep.get("pronounce", {})}, Path(path).stem


def variety(path):
    """A new clean episode must not look like the ones just before it: another hook, another opening, another shape."""
    me, here = json.loads(Path(path).read_text(encoding="utf-8")), Path(path).resolve()
    if me.get("style") != "clean":
        return []
    shape = lambda e: [s["type"] for s in e["scenes"][:6]]
    before = [json.loads(q.read_text(encoding="utf-8")) for q in sorted((ROOT / "episodes").glob("*.json")) if q.resolve() != here and q.name < here.name]
    before = [e for e in before if e.get("style") == "clean"][-3:]
    out = []
    if before and before[-1].get("hook") == me.get("hook"):
        out.append(f"the episode before also used the {me['hook']} hook, pick another")
    if any(shape(e) == shape(me) for e in before):
        out.append("the first six scenes repeat the shape of a recent episode, open differently")
    if before and abs(len(me["scenes"]) - len(before[-1]["scenes"])) < 2 and [s["type"] for s in me["scenes"]].count("chapter") == [s["type"] for s in before[-1]["scenes"]].count("chapter"):
        out.append("same number of scenes and chapters as the episode before, change the structure")
    return out


def for_film(scenes):
    return [{k: v for k, v in s.items() if k not in ("say", "item", "beat", "pace", "mood", "reader")} for s in scenes]


def preview(ep, name):
    photos(ep, name)
    t = 0.0
    for s in ep["scenes"]:  # times are estimates here, the real ones come from the voice
        text, marks = make.bare(s["say"]); s["start"], s["dur"] = t, max(1.6, len(text.split()) / CFG["wpm"] * 60 + (0.8 if s.get("beat") or s["type"] == "chapter" else 0))
        s["cues"] = [m / max(1, len(text)) * (s["dur"] - 0.6) for m in marks]; t += s["dur"]
    d = ROOT / "out/check"
    d.mkdir(parents=True, exist_ok=True)
    for f in d.glob("*.jpg"):
        f.unlink()
    (d / "props.json").write_text(json.dumps({"scenes": for_film(ep["scenes"])}))
    make.node("stills.mjs", d / "props.json", d)
    make.thumbnail(ep, d / "thumb.png")
    make.sh("ffmpeg", "-y", "-v", "error", "-framerate", "1", "-i", d / "f%03d.jpg", "-vf", "tile=3x4:padding=6", d / "sheet%02d.jpg")
    print(f"{len(ep['scenes'])} scenes, about {t / 60:.1f} minutes")
    print("\n".join(str(x) for x in sorted(d.glob("sheet*.jpg")) + [d / "thumb.png"]))


def measure(f):
    secs = float(make.sh("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f))
    lo, hi = CFG["minutes"]
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(f), "-vf", "fps=2,scale=320:-1,blackdetect=d=1:pix_th=0.02", "-af", "silencedetect=n=-45dB:d=4", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    if not lo * 60 <= secs <= hi * 60:
        raise SystemExit(f"video is {secs/60:.1f} minutes, outside {lo} to {hi}")
    if "black_start" in log or "silence_start" in log:
        where = [l.split("]", 1)[-1].strip() for l in log.splitlines() if "black_start" in l or "silence_end" in l]
        raise SystemExit("video has a black or silent stretch: " + "; ".join(where[:8]))
    return secs


def papers(ep, name, d):
    """thumbnail and upload text"""
    make.thumbnail(ep, d / "t.png"); Image.open(d / "t.png").convert("RGB").save(d / f"{name}.jpg", quality=92); (d / "t.png").unlink()  # YouTube takes thumbnails up to 2 MB
    text = upload_text(ep)
    if len(text) - len(ep["title"]) > 5000:
        raise SystemExit("description and credits are over the 5,000 characters YouTube allows")
    (d / "upload.txt").write_text(f"{text}\n\n----- tags -----\n{', '.join(ep['tags'])}\n", encoding="utf-8")


def upload_text(ep):
    """the YouTube description; check_episode calls it before rendering, when scene start times are still unknown"""
    times = "\n".join(["0:00 Intro"] + [f"{int(s.get('start', 0) // 60)}:{int(s.get('start', 0) % 60):02} {s['title']}" for s in ep["scenes"] if s["type"] == "chapter"])
    known = index(); items = list(dict.fromkeys([s["item"] for s in ep["scenes"] if s["type"] == "photo"] + [ep["thumb_item"]]))
    credits = "\n".join(sorted(i for i in items if not COMMONS.match(i))) + "".join(f"\n{known.get(keyof(i), {}).get('credit', '')}, {i}" for i in items if COMMONS.match(i))
    where = "Library of Congress" + (" and Wikimedia Commons (public domain, CC0 or CC BY, each credited below with its Commons page)" if any(COMMONS.match(i) for i in items) else "")
    shown = list(dict.fromkeys(p.strip(" .") for s in ep["scenes"] for p in re.split(r";|\. (?=Our |Not |Area )", s.get("source") or "")))
    shown = list(dict.fromkeys(re.sub(r"^Estimate: ", "", p) for p in shown if p and not re.match(r"Our calc|Not adj|Area shows", p)))
    shown = "; ".join(p for p in shown if not any(q != p and q.startswith(p) for q in shown))  # "Time" adds nothing next to "Time, August 1984"
    links = "\n".join(f"{x['name']}: {x['url']}" for x in ep.get("links", []))
    maps = "Maps: Natural Earth, public domain (naturalearthdata.com). Borders are today's unless the video says otherwise.\n" if any(s["type"] in ("atlas", "front", "map") for s in ep["scenes"]) else ""
    text = (f"{ep['title']}\n\n{ep['description']}\n\n{times}\n\nSources shown in the video: {shown}\n" + (f"\nSources:\n{links}\n" if links else "")
            + f"\nPhotos: {where}, real images free to use. No AI-generated pictures are used.\n{credits.strip()}\n\n{maps}{MUSIC}\nNarration: synthetic voice.")
    return text


def build(ep, name):
    d = ROOT / "out" / name; d.mkdir(parents=True, exist_ok=True); t0 = time.time(); say = lambda what: print(f"{what} ({time.time() - t0:.0f}s)", flush=True)
    photos(ep, name); say("photos ready")
    x, end, lines = make.voice(ep); make.subtitles(lines, end, d / f"{name}.srt"); say(f"voice ready, {end / 60:.2f} minutes")
    frames, film = make.shoot(for_film(ep["scenes"]), name); say("pictures ready")
    make.mix(x, end, ep["scenes"], film["notes"], name, d / "sound.wav"); say("sound ready")
    make.develop(frames, film, ep["scenes"], d / "sound.wav", d / f"{name}.mp4"); (d / "sound.wav").unlink(); shutil.rmtree(frames)
    papers(ep, name, d); secs = measure(d / f"{name}.mp4"); say(f"done: out/{name}/ ({secs/60:.2f} minutes)")


def sample(path):
    """a short test film: every scene is checked, the length rules of a whole episode are not"""
    ep, name = json.loads(Path(path).read_text(encoding="utf-8")), Path(path).stem
    errs = [e for i, s in enumerate(ep["scenes"]) for e in check_scene(s, i)]
    if errs:
        raise SystemExit("NOT VALID\n- " + "\n- ".join(errs))
    ep |= {"speed": CFG["speed"], "pronounce": CFG.get("pronounce", {}) | ep.get("pronounce", {})}
    d = ROOT / "out" / name; d.mkdir(parents=True, exist_ok=True); t0 = time.time(); say = lambda what: print(f"{what} ({time.time() - t0:.0f}s)", flush=True)
    photos(ep, name) if any(s["type"] in ("photo", "shelf") for s in ep["scenes"]) else clean_design(ep)
    x, end, lines = make.voice(ep); make.subtitles(lines, end, d / f"{name}.srt"); say(f"voice ready, {end:.1f} seconds")
    frames, film = make.shoot(for_film(ep["scenes"]), name); say("pictures ready")
    make.mix(x, end, ep["scenes"], film["notes"], name, d / "sound.wav"); make.develop(frames, film, ep["scenes"], d / "sound.wav", d / f"{name}.mp4"); (d / "sound.wav").unlink(); shutil.rmtree(frames); say("done")


if __name__ == "__main__":
    cmd, args = (sys.argv + ["", ""])[1], sys.argv[2:]
    if cmd == "rules":
        print(f"{json.dumps(SPEC, indent=1)}\n\ns40 = text up to 40 characters, n = number, i = integer, b = true or false, ? = optional, [x, 2, 5] = list of 2 to 5 x\n{NOTES}\n{VALUES}")
    elif cmd in ("find", "look") and args:
        {"find": find, "look": look}[cmd](args)
    elif cmd == "extras" and args:  # the sources and the disclosure line, to paste under a description already uploaded
        ep = json.loads(Path(args[0]).read_text(encoding="utf-8")); links = "\n".join(f"{x['name']}: {x['url']}" for x in ep.get("links", []))
        print(f"Sources:\n{links}\n\nPhotos: Library of Congress, real archive images with no known restrictions. No AI-generated pictures are used.\nNarration: synthetic voice.")
    elif cmd == "check" and args:
        load(args[0]); errs = variety(args[0])
        if errs:
            raise SystemExit("NOT VALID\n- " + "\n- ".join(errs))
        print("valid")
    elif cmd == "sample" and args:
        sample(args[0])
    elif cmd in ("preview", "build") and args:
        {"preview": preview, "build": build}[cmd](*load(args[0]))
    else:
        raise SystemExit(__doc__)
