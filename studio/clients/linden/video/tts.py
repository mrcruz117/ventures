import json, sys, soundfile as sf, numpy as np
from kokoro_onnx import Kokoro
D = sys.argv[1]
k = Kokoro('/tmp/tts/kokoro.onnx', '/tmp/tts/voices.bin')
S = json.load(open(D + '/script.json')); out = []
for s in S:
    a, sr = k.create(s['text'], voice='af_heart', speed=1.05, lang='en-us')
    a = np.concatenate([a, np.zeros(int(sr * 0.45), dtype=a.dtype)])
    sf.write(f"{D}/{s['id']}.wav", a, sr); s['dur'] = round(len(a) / sr, 3); out.append(s)
json.dump(out, open(D + '/timing.json', 'w'), indent=1)
print('total', round(sum(x['dur'] for x in out), 1))
