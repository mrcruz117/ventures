import asyncio, os, ssl, sys, time
import certifi
import edge_tts
import edge_tts.network as net
import edge_tts.communicate as comm

ctx = ssl.create_default_context(cafile=certifi.where())
bundle = os.path.expanduser("~/.ccr/ca-bundle.crt")
if os.path.exists(bundle):
    ctx.load_verify_locations(cafile=bundle)
net.SSL_CTX = ctx
comm.SSL_CTX = ctx

text, out = sys.argv[1], sys.argv[2]
voice = os.environ.get("TTS_VOICE", "en-US-AndrewNeural")
rate = os.environ.get("TTS_RATE", "+0%")
proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
for attempt in range(5):
    try:
        asyncio.run(edge_tts.Communicate(text, voice, rate=rate, proxy=proxy).save(out))
        break
    except Exception as e:
        if attempt == 4:
            raise
        print(f"tts retry {attempt + 1}: {e.__class__.__name__}", file=sys.stderr)
        time.sleep(2 * (attempt + 1))
