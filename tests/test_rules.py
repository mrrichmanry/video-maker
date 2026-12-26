"""Bad scripts must be refused, numbers must read well. python tests/test_rules.py   (a second, no network)"""
import copy, json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import episode, make

GOOD = json.loads((ROOT / "episodes/sears.json").read_text(encoding="utf-8"))
at = lambda e, t: next(s for s in e["scenes"] if s["type"] == t)
CASES = {
    "number written as digits": lambda e: e["scenes"][0].update(say="In 1940 two women sit down with a book."),
    "statistic without a source": lambda e: at(e, "stat").pop("source"),
    "photo from another site": lambda e: at(e, "photo").update(item="https://example.com/item/1/"),
    "same photo twice": lambda e: e["scenes"].append(copy.deepcopy(at(e, "photo"))),
    "text too long for the screen": lambda e: at(e, "card").update(lines=["x" * 31]),
    "chart point outside the axis": lambda e: at(e, "line")["points"].append([2003, 9]),
    "unknown state": lambda e: at(e, "map")["highlight"].update({"Floridaa": "red"}),
    "mark outside the photo": lambda e: at(e, "photo").update(mark=[90, 10, 20, 10]),
    "quotation not word for word": lambda e: at(e, "quote").update(say="Families could buy without asking."),
    "wrong number of cue marks": lambda e: at(e, "timeline").update(say="One |thing and |another and that was it."),
    "unknown mood": lambda e: e["scenes"][0].update(mood="epic"),
    "chatbot phrase": lambda e: e["scenes"][0].update(say="And that single decision changed everything for the company."),
    "stiff language": lambda e: [s.update(say="It is a store and it does not matter, because they did not know what it is.") for s in e["scenes"][:4]],
    "too short": lambda e: e.update(scenes=e["scenes"][:40]),
    "missing title": lambda e: e.pop("title"),
}
assert episode.check_episode(GOOD) == [], episode.check_episode(GOOD)
for name, spoil in CASES.items():
    e = copy.deepcopy(GOOD); spoil(e)
    errs = episode.check_episode(e)
    assert errs, name
    print("refused:", name, "->", errs[0][:90])
for text, ok in {"No known restrictions on publication.": True, "Publication may be restricted.": False, "": False, "Rights status not evaluated.": False}.items():
    assert bool(episode.FREE.search(text)) == ok, text
FIGURES = {
    "In nineteen ninety-three, it sold three point three billion dollars' worth.": "In 1993, it sold $3.3 billion worth.",
    "Between a hundred thirty-five and a hundred seventy-five million dollars.": "Between $135 and $175 million.",
    "It opened in July of ninety-five.": "It opened in July of ’95.",
    "Out of ninety, forty were left.": "Out of 90, 40 were left.",
    "January first, nineteen thirteen.": "January 1, 1913.",
    "Nobody asked. One person did.": "Nobody asked. One person did.",
}
for said, shown in FIGURES.items():
    assert make.figures(said) == shown, (make.figures(said), shown)
print("ALL PASSED")
