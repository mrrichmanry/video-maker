"""Plays public-domain scores on sampled instruments and writes music/*.mp3. Only needed to make new pieces.
python tools/music.py <folder with .midi files made by LilyPond from the Mutopia scores> <checkout of sgossner/VSCO-2-CE> [piece ...]
Scores: Scott Joplin, typeset by Mutopia (CC0). Instruments: upright piano and double bass of VSCO 2 Community Edition (CC0)."""
import subprocess, sys, zlib
from functools import lru_cache
from pathlib import Path
import mido, numpy as np, soundfile as sf
from scipy.signal import resample_poly

SR, ROOT = 48000, Path(__file__).resolve().parents[1]
# file -> (name in music/, beats per minute, mood: "rag" crisp, "slow" sung with pedal, length in seconds to keep)
PIECES = {"winners": ("light-the-easy-winners", 80, "rag"), "PineappleRag": ("light-pine-apple-rag", 84, "rag"), "EliteSyncopations": ("light-elite-syncopations", 80, "rag"),
          "SomethingDoing": ("light-something-doing", 78, "rag"), "peacherine": ("light-peacherine-rag", 80, "rag"), "WallStreetRag": ("tense-wall-street-rag", 74, "rag"),
          "sun-flower-slow-drag": ("light-sun-flower-slow-drag", 74, "rag"), "eugenia": ("tense-eugenia", 72, "rag"), "magnetic": ("tense-magnetic-rag", 76, "rag"),
          "joplin_solace": ("slow-solace", 62, "slow"), "joplin_bethena": ("slow-bethena", 112, "slow")}
KEEP = 165  # seconds
NAMES = {n: i for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(x, sr, guess):
    """frequency of a note near the guess, from the first partials"""
    a = x[int(0.08 * sr):int(1.6 * sr)]; a = a * np.hanning(len(a)); n = 2 ** 19; F = np.abs(np.fft.rfft(a, n)); best = (0, guess)
    for c in np.arange(-130, 131, 2.0):
        f = guess * 2 ** (c / 1200); s = sum(F[int(round(f * k * n / sr))] / k ** 0.3 for k in range(1, 7) if f * k < sr / 2)
        best = max(best, (s, f))
    return best[1]


@lru_cache(None)
def bank(vsco, kind):
    """{layer: {midi key: [samples]}} tuned to within a few cents, all starting at the attack"""
    out = {}
    if kind == "piano":
        files = [(f, *f.stem.split("_")[1:]) for f in (vsco / "Keys/Upright Nr1").glob("*.wav")]
    else:
        files = [(f, f.stem.split("_")[2], f.stem.split("_")[3], "") for f in (vsco / "Strings/Solo Contrabass/Pizz").glob("*_v1_*.wav")]
    for f, note, layer, _ in files:
        x, sr = sf.read(f, dtype="float32", always_2d=True); m = np.abs(x).max(1); a = max(0, int(np.argmax(m > 0.06 * m.max())) - int(0.002 * sr)); x = x[a:a + int((4.5 if kind == "piano" else 2.5) * sr)]
        key = NAMES[note[:-1]] + 12 * int(note[-1]) + (12 if kind == "piano" else 24); mono = x.mean(1)
        f0 = hz(mono, sr, 440 * 2 ** ((key - 69) / 12)); cents = 1200 * np.log2(f0 / (440 * 2 ** ((key - 69) / 12)))
        out.setdefault(layer, {}).setdefault(key, []).append((x / np.sqrt((mono[:int(0.5 * sr)] ** 2).mean()) * 0.1, sr, cents))
    return out


@lru_cache(260)
def tone(vsco, kind, layer, key, turn):
    b = bank(vsco, kind)[layer]; near = min(b, key=lambda k: (abs(k - key), k)); x, sr, cents = b[near][turn % len(b[near])]
    ratio = 2 ** ((key - near - cents * 0.85 / 100) / 12) * sr / SR; n = int(len(x) / ratio); t = np.arange(n) * ratio
    return np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in range(x.shape[1])], 1).astype(np.float32)


def notes(midi):
    """[(start in beats, length, key, hand)]"""
    m, out = mido.MidiFile(midi), []
    hands = [t for t in m.tracks if any(e.type == "note_on" for e in t)]
    for h, t in enumerate(hands[:2]):
        now, on = 0, {}
        for e in t:
            now += e.time
            if e.type == "note_on" and e.velocity:
                on.setdefault(e.note, []).append(now)
            elif e.type in ("note_on", "note_off") and on.get(e.note):
                s = on[e.note].pop(0); out.append((s / m.ticks_per_beat, (now - s) / m.ticks_per_beat, e.note, h))
    bar = next((e.numerator * 4 / e.denominator for t in m.tracks for e in t if e.type == "time_signature"), 2)
    return sorted(set(out)), bar


def play(midi, vsco, bpm, mood):
    N, bar = notes(midi); r = np.random.default_rng(zlib.crc32(midi.stem.encode())); last = max(s + d for s, d, *_ in N)
    # the beat breathes: a slow drift, a little time taken at the end of every eight bars
    grid = np.arange(0, last + 8, 0.25); phrase = 8 * bar; pos = (grid % phrase) / phrase
    speed = 1 + 0.012 * np.sin(grid * 0.21 + 1) + 0.008 * np.sin(grid * 0.047) - (0.10 if mood == "slow" else 0.045) * np.clip((pos - 0.9) / 0.1, 0, 1) - (0.03 if mood == "slow" else 0.0) * (pos < 0.03)
    secs = np.concatenate([[0], np.cumsum(0.25 * 60 / bpm / speed)])[:-1]; when = lambda b: np.interp(b, grid, secs)
    cut = [b for b in np.arange(phrase, last, phrase) if when(b) < KEEP]; stop = last if when(last) < KEEP else cut[-1] if cut else last
    bus = np.zeros((int((when(stop) + 6) * SR), 2), np.float32); chords, turn = {}, 0
    for n in N:
        if n[0] < stop - 1e-6:
            chords.setdefault((round(n[0], 3), n[3]), []).append(n)
    strong = sorted({s for (s, h) in chords if h == 1 and (s % 1 < 0.01)})
    for (s, h), c in sorted(chords.items()):
        c.sort(key=lambda n: n[2]); off = s % 1 > 0.01; swell = 7 * np.sin(np.pi * ((s % (4 * bar)) / (4 * bar))) + 3 * np.sin(s * 0.11)
        late = r.normal(0, 0.006) + (0.010 if s * 4 % 2 == 1 and mood == "rag" else 0) + (0.008 if h == 0 and mood == "slow" else 0)
        for i, (_, d, key, _) in enumerate(c):
            top = h == 0 and i == len(c) - 1
            v = (80 if top else 60 if h == 0 else 66 if not off else 48) + swell + r.normal(0, 3.5) + (6 if h == 0 and off and d > 0.4 else 0) - (12 if mood == "slow" else 0)
            t = when(s) + late + i * (0.004 if mood == "rag" else 0.011) + r.normal(0, 0.0015)
            end = when(s + d) + (0.05 if mood == "rag" else 0)
            if mood == "slow":  # pedal held until the bass moves on
                nxt = next((b for b in strong if b > s + 0.01), s + d); end = max(end, when(min(nxt, s + bar)) + 0.06)
            layer = "f" if v > 84 else "mf" if v > 52 else "pp"; turn += 1
            x = tone(vsco, "piano", layer, key, turn); k = min(len(x), int((end - t + 0.5) * SR)); y = x[:k] * (10 ** ((v - 70) / 26) * 0.55 * (1.12 if key < 48 else 1))
            rel = np.ones(k, np.float32); a = max(1, int((end - t) * SR)); rel[a:] = np.exp(-np.arange(k - a) / (0.085 * SR)) if a < k else 1
            lay(bus, y * rel[:, None], t)
            if h == 1 and not off and i == 0 and key < 56:  # the double bass plucks along with the left hand
                kb = key + (12 if key < 28 else 0) - (12 if key > 50 else 0); z = tone(vsco, "bass", "v1", kb, turn); m = min(len(z), int((max(end - t, 0.35) + 0.4) * SR)); f = np.ones(m, np.float32); q = min(m, int(0.25 * SR)); f[-q:] = np.linspace(1, 0, q)
                lay(bus, z[:m] * f[:, None] * 0.34 * 10 ** ((v - 66) / 40), t + 0.004)
    return bus


def lay(bus, x, t):
    a = max(0, int(t * SR)); n = min(len(x), len(bus) - a)
    if n > 0:
        bus[a:a + n] += x[:n] if x.shape[1] == 2 else np.repeat(x[:n], 2, 1)


def main(midi, vsco, *only):
    (ROOT / "music").mkdir(exist_ok=True)
    for f in sorted(Path(midi).glob("*.midi")):
        if f.stem not in PIECES or (only and f.stem not in only):
            continue
        name, bpm, mood = PIECES[f.stem]; x = play(f, Path(vsco), bpm, mood); wav = ROOT / "music" / f"{name}.wav"; sf.write(wav, x / max(1, np.abs(x).max()), SR, subtype="FLOAT")
        # an old upright in a small room: slightly doubled, soft on top, gentle echo off the walls
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-af", "highpass=f=42,chorus=0.86:0.4:23:0.22:0.35:1.6,equalizer=f=300:t=q:w=1:g=-2.5,highshelf=f=6500:g=-2,aecho=0.9:0.5:21|34|47:0.12|0.09|0.06,acompressor=threshold=-20dB:ratio=2.2:attack=15:release=180,silenceremove=stop_periods=-1:stop_duration=1.5:stop_threshold=-62dB,loudnorm=I=-18:TP=-2:LRA=9",
                        "-ar", str(SR), "-b:a", "144k", "-map_metadata", "-1", wav.with_suffix(".mp3")], check=True); wav.unlink(); print(name, round(len(x) / SR), "s", flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
