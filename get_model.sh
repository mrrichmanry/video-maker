#!/usr/bin/env bash
# Free models into model/: Kokoro 82M reads the script (Apache 2.0), BiRefNet tiny cuts figures out of photos (MIT).
# bash get_model.sh cutout   fetches only the second one, enough for writing and previewing
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p model
if [ ! -f model/cutout.onnx ]; then
  curl -fsSL --retry 3 -o model/cutout.part https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx
  mv model/cutout.part model/cutout.onnx
fi
if [ "${1:-}" != cutout ] && [ ! -f model/voices.bin ]; then
  t=$(mktemp -d -p model)
  curl -fsSL --retry 3 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2 | tar xj -C "$t" --strip-components=1
  mv "$t/model.onnx" "$t/tokens.txt" model/; mv "$t/voices.bin" model/; rm -r "$t"
fi
