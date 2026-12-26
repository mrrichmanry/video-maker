"""The narrator. Whole paragraphs are read in one breath, and every word comes back with its exact time.
Voice: Kokoro 82M (Apache 2.0), blended from several of its voices so that the channel has one of its own."""
import os, re
from functools import lru_cache
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent
MODEL = Path(os.environ.get("TTS_MODEL", ROOT / "model"))
SR, FRAME = 24000, 600  # one timing unit of the model is 600 samples
NAMES = ("af_alloy af_aoede af_bella af_heart af_jessica af_kore af_nicole af_nova af_river af_sarah af_sky am_adam am_echo am_eric "
         "am_fenrir am_liam am_michael am_onyx am_puck am_santa bf_alice bf_emma bf_isabella bf_lily bm_daniel bm_fable bm_george bm_lewis").split()
# "sound" is the timbre, "tune" the melody of speech; the model keeps the two in separate halves of a voice
VOICES = {
    "narrator": {"sound": {"am_liam": 4, "am_eric": 3, "am_fenrir": 3}, "tune": {"am_liam": 6, "am_fenrir": 4}},
    "woman": {"sound": {"af_heart": 1}, "tune": {"af_heart": 1}},  # these two read quotations
    "man": {"sound": {"bm_george": 5, "am_onyx": 5}, "tune": {"am_puck": 6, "bm_george": 4}},
}


@lru_cache(None)
def session():
    import onnx, onnxruntime as ort
    f = MODEL / "kokoro-timed.onnx"
    if not f.exists():  # publish the timing tensor and allow a different speed for every sound
        m = onnx.load(str(MODEL / "model.onnx"))
        m.graph.output.append(onnx.helper.make_tensor_value_info("/Round_output_0", onnx.TensorProto.FLOAT, None))
        speed = next(i for i in m.graph.input if i.name == "speed")
        speed.type.tensor_type.shape.dim.add().dim_param = "sequence_length"
        onnx.save(m, str(f))
    o = ort.SessionOptions(); o.intra_op_num_threads = int(os.environ.get("TTS_THREADS", os.cpu_count() or 2)); o.log_severity_level = 3
    return ort.InferenceSession(str(f), o, providers=["CPUExecutionProvider"])


@lru_cache(None)
def alphabet():
    out = {}
    for line in (MODEL / "tokens.txt").read_text(encoding="utf-8").splitlines():
        sym, i = line.rsplit(" ", 1); out[sym if sym else " "] = int(i)
    return out


@lru_cache(None)
def style(name):
    v = np.fromfile(MODEL / "voices.bin", np.float32).reshape(-1, 510, 256)
    mix = lambda d: sum(v[NAMES.index(k)] * w for k, w in d.items()) / sum(d.values())
    s = mix(VOICES[name]["sound"]).copy(); s[:, 128:] = mix(VOICES[name]["tune"])[:, 128:]
    return s


@lru_cache(None)
def speller():
    from misaki import en, espeak
    return en.G2P(trf=False, british=False, fallback=espeak.EspeakFallback(british=False))


NAMES_SAID = {}  # word -> sounds, for names the dictionary gets wrong


def sounds(text):
    """text -> [(sound, index of the letter in text it belongs to)]; *word* is stressed"""
    plain, marks, k = "", [], 0
    for part in re.split(r"(\*[^*]+\*)", text):
        if part.startswith("*") and len(part) > 2:
            marks.append((len(plain), len(plain) + len(part) - 2, "+1")); plain += part[1:-1]
        else:
            plain += part
    for w, ipa in NAMES_SAID.items():
        spots = [(m.start(), m.end(), f"/{ipa}/") for m in re.finditer(rf"\b{re.escape(w)}\b", plain)]
        marks = [x for x in marks if not any(x[0] < b and a < x[1] for a, b, _ in spots)] + spots
    marked = ""
    for a, b, how in sorted(marks):
        marked += plain[k:a] + f"[{plain[a:b]}]({how})"; k = b
    _, toks = speller()(marked + plain[k:])
    out, at = [], 0
    for t in toks:
        j = plain.find(t.text, at)
        at = (j if j >= 0 else at)
        known = alphabet()
        out += [(c, at) for c in (t.phonemes or "") if c in known]
        if t.whitespace:
            out.append((" ", at))
        at += len(t.text) if j >= 0 else 0
    return plain, out


def read(parts, voice="narrator"):
    """parts: [(text, speed)]. Reads them as one paragraph.
    Returns the sound and, for every part, a function letter index -> seconds."""
    seq, spans, texts = [], [], []
    for text, speed in parts:
        plain, s = sounds(text)
        if seq and seq[-1][0] != " ":
            seq.append((" ", 0, speed))
        spans.append((len(seq), len(seq) + len(s))); texts.append(plain)
        seq += [(c, at, speed) for c, at in s]
    if len(seq) > 505:
        raise ValueError(f"paragraph has {len(seq)} sounds, the voice takes 505")
    ids = np.array([[0] + [alphabet()[c] for c, *_ in seq] + [0]], np.int64)
    pace = np.array([[1.0] + [v for *_, v in seq] + [1.0]], np.float32)
    audio, dur = session().run(["audio", "/Round_output_0"], {"tokens": ids, "style": style(voice)[len(seq) - 1][None], "speed": pace})
    x, d = np.asarray(audio, np.float32).reshape(-1), np.maximum(1, np.asarray(dur).reshape(-1))
    start = np.concatenate([[0], np.cumsum(d)])[:-1] * FRAME / SR
    clocks = []
    for (a, b), t in zip(spans, texts):
        at = np.array([seq[i][1] for i in range(a, b)]); when = start[a + 1:b + 1]
        clocks.append((t, at, when, float(start[b + 1])))
    return x, clocks


def when(clock, letter):
    """seconds at which the word that starts at this letter is spoken"""
    _, at, times, end = clock
    i = np.flatnonzero(at >= letter)
    return float(times[i[0]]) if len(i) else end
