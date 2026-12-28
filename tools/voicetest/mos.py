"""Predicted naturalness (UTMOS22 strong, 1 to 5) and speaking rate of every take."""
import glob, sys, json, torch, librosa
p = torch.hub.load("/tmp/smos", "utmos22_strong", source="local", trust_repo=True)
from faster_whisper import WhisperModel; import jiwer, re
asr = WhisperModel("base.en", device="cpu", compute_type="int8")
norm = lambda s: re.sub(r"[^a-z ]", " ", s.lower())
ref = norm(open(sys.argv[1]).read())
words = len(open(sys.argv[1]).read().split())
for f in sorted(glob.glob("takes/*.wav")):
    if "ref-" in f: continue
    y, sr = librosa.load(f, sr=16000); scores = []
    for i in range(0, len(y), 16000 * 8):
        c = y[i:i + 16000 * 8]
        if len(c) > 16000 * 2: scores.append(p(torch.from_numpy(c)[None], 16000).item())
    hyp = norm(" ".join(x.text for x in asr.transcribe(y, beam_size=1, language="en")[0]))
    print(f"{f[6:-4]:24s} MOS {sum(scores)/len(scores):.2f}  {words/(len(y)/16000)*60:.0f} wpm  word errors {jiwer.wer(ref, hyp):.1%}")
