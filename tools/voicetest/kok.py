"""Kokoro takes: the current channel blend, and plain single voices at a natural speed."""
import sys, time, json, numpy as np, soundfile as sf
sys.path.insert(0, "."); import narrator as N
text = open(sys.argv[1]).read().split("\n\n")
takes = {"kokoro-now": ("narrator", 0.78), "kokoro-michael": ({"sound": {"am_michael": 1}, "tune": {"am_michael": 1}}, 0.92),
         "kokoro-fenrir": ({"sound": {"am_fenrir": 1}, "tune": {"am_fenrir": 1}}, 0.92), "kokoro-george": ({"sound": {"bm_george": 1}, "tune": {"bm_george": 1}}, 0.92)}
for name, (v, sp) in takes.items():
    if isinstance(v, dict): N.VOICES[name] = v; v = name
    t = time.time(); out = []
    for p in text:
        x, _ = N.read([(p, sp)], v); out += [x, np.zeros(int(0.45 * N.SR), np.float32)]
    x = np.concatenate(out); sf.write(f"takes/{name}.wav", x, N.SR); print(name, f"{len(x)/N.SR:.1f}s audio in {time.time()-t:.1f}s", flush=True)
