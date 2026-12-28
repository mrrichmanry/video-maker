"""Predicted naturalness (UTMOS22 strong, 1 to 5) and speaking rate of every take."""
import glob, sys, json, torch, librosa
p = torch.hub.load("tarepan/SpeechMOS:v1.2.0", "utmos22_strong", trust_repo=True)
words = len(open(sys.argv[1]).read().split())
for f in sorted(glob.glob("takes/*.wav")):
    if "ref-" in f: continue
    y, sr = librosa.load(f, sr=16000); scores = []
    for i in range(0, len(y), 16000 * 8):
        c = y[i:i + 16000 * 8]
        if len(c) > 16000 * 2: scores.append(p(torch.from_numpy(c)[None], 16000).item())
    print(f"{f[6:-4]:24s} MOS {sum(scores)/len(scores):.2f}  {words/(len(y)/16000)*60:.0f} wpm")
