"""Chatterbox takes (Resemble AI, MIT). Reference clip: the built-in voice, or a Kokoro take (synthetic, nobody's real voice)."""
import sys, time, torch, torchaudio as ta
torch.set_num_threads(4)
text = open(sys.argv[1]).read().split("\n\n"); kind = sys.argv[2]
def run(model, name, **kw):
    t = time.time(); out = []
    for p in text:
        for s in [x.strip() + "." for x in p.replace("?", "?.").split(". ") if x.strip()]:
            s = s.replace("?.", "?").replace("..", ".")
            w = model.generate(s, **kw); out += [w, torch.zeros(1, int(0.18 * model.sr))]
        out.append(torch.zeros(1, int(0.45 * model.sr)))
    w = torch.cat(out, 1); ta.save(f"takes/{name}.wav", w, model.sr); print(name, f"{w.shape[1]/model.sr:.1f}s audio in {time.time()-t:.1f}s", flush=True)
if kind == "base":
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cpu")
    run(m, "chatterbox-default", exaggeration=0.4, cfg_weight=0.5)
    run(m, "chatterbox-as-michael", audio_prompt_path="takes/ref-michael.wav", exaggeration=0.4, cfg_weight=0.5)
else:
    from chatterbox.tts_turbo import ChatterboxTurboTTS
    m = ChatterboxTurboTTS.from_pretrained(device="cpu")
    run(m, "turbo-as-michael", audio_prompt_path="takes/ref-michael.wav")
    try: run(m, "turbo-default")
    except Exception as e: print("turbo default needs a prompt:", e)
