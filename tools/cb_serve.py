"""Reads a list of sentences with Chatterbox (Resemble AI, MIT) in one go, so the model loads once.
Runs in its own Python (torch), called by narrator.py. Every sentence is checked by ear: Whisper writes down what it
hears, and a sentence that drops or repeats words is read again, up to four times; the best take is kept.
usage: python cb_serve.py jobs.json   jobs = {"kind": "turbo"|"base", "out": dir, "items": [{"text", "file", "ref"}]}"""
import json, re, subprocess, sys, time
import torch, torchaudio as ta

torch.set_num_threads(4)
job = json.load(open(sys.argv[1]))
if job["kind"] == "turbo":
    from chatterbox.tts_turbo import ChatterboxTurboTTS as M
else:
    from chatterbox.tts import ChatterboxTTS as M
model = M.from_pretrained(device="cpu")
from faster_whisper import WhisperModel
ear = WhisperModel("base.en", device="cpu", compute_type="int8")
norm = lambda s: re.sub(r"\s+", " ", re.sub(r"[^a-z' ]", " ", s.lower())).strip().split()


def errors(a, b):  # word edit distance / words
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))


t0, done = time.time(), 0
for it in job["items"]:
    best = None
    for k in range(4):
        torch.manual_seed(1234 + k * 7919)
        kw = {"audio_prompt_path": it["ref"]} if it.get("ref") else {}
        if job["kind"] != "turbo":
            kw |= {"exaggeration": job.get("exaggeration", 0.45), "cfg_weight": job.get("cfg", 0.5)}
        w = model.generate(it["text"], **kw)
        y16 = ta.functional.resample(w, model.sr, 16000)[0].numpy().astype("float32")
        heard = " ".join(s.text for s in ear.transcribe(y16, beam_size=1, language="en")[0])
        e, secs = errors(norm(it["text"]), norm(heard)), w.shape[1] / model.sr
        wps = len(it["text"].split()) / max(0.1, secs)
        score = e + (0.5 if not 1.4 < wps < 4.6 else 0)
        if best is None or score < best[0]:
            best = (score, w)
        if score <= 0.08:
            break
    w = best[1].clamp(-1, 1)
    if abs(job.get("tempo", 1.0) - 1) > 0.01:  # a touch slower, the pitch kept
        ta.save("/tmp/cb_raw.wav", w, model.sr, encoding="PCM_S", bits_per_sample=16)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/cb_raw.wav", "-filter:a", f"atempo={job['tempo']}", "-ar", str(model.sr), "-ac", "1", "-c:a", "pcm_s16le", it["file"]], check=True)
    else:
        ta.save(it["file"], w, model.sr, encoding="PCM_S", bits_per_sample=16)
    done += 1
    if done % 20 == 0:
        print(f"voice: {done}/{len(job['items'])} sentences, {time.time() - t0:.0f}s", flush=True)
print(f"voice: all {done} sentences in {time.time() - t0:.0f}s", flush=True)
