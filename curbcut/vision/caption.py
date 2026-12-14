import json
import os
import re
import sys
import time
import warnings

os.environ.setdefault("TRANSFORMERS_VERBOSITY", "error")
os.environ.setdefault("HF_HUB_DISABLE_PROGRESS_BARS", "1")
warnings.filterwarnings("ignore")

MODEL_ID = os.environ.get("CAPTION_MODEL", "florence-community/Florence-2-base")
TASK = "<DETAILED_CAPTION>"
MAX_WORDS = 15

PREFIXES = re.compile(
    r"^(in\s+)?(the|this)\s+(image|picture|photo|photograph|illustration)\s+"
    r"(shows|depicts|features|displays|is\s+of|contains|consists\s+of)\s+"
    r"|^(in\s+this\s+(image|picture|photo)\s+(we\s+can\s+see|there\s+is|there\s+are)\s+)"
    r"|^((an?|the)\s+)?(close[- ]up\s+)?(image|picture|photo|photograph|illustration)\s+of\s+"
    r"|^this\s+is\s+(an?\s+)?(image|picture|photo)\s+of\s+",
    re.I,
)
BACKGROUND = re.compile(
    r",?\s+(set\s+)?(on|against|in\s+front\s+of|with)\s+an?\s+(plain\s+|solid\s+|blank\s+)?(white|light|grey|gray)\s+background\b",
    re.I,
)
TAILS = re.compile(r",\s+(creating|giving|making|which|suggesting)\b.*$", re.I)
BOUNDARIES = re.compile(r",\s+|\s+(?=(and|with|while|against|on|in|that|who)\s)", re.I)


def tidy(text):
    text = re.sub(r"\s*-\s*", "-", text.strip())
    text = re.sub(r"\s+", " ", text)
    text = re.split(r"(?<=[.!?])\s+", text)[0].rstrip(" .")
    prev = None
    while prev != text:
        prev = text
        text = PREFIXES.sub("", text).strip()
    text = TAILS.sub("", text)
    stripped = BACKGROUND.sub("", text).strip()
    if len(stripped.split()) >= 3:
        text = stripped
    if len(text.split()) > MAX_WORDS:
        best = None
        for m in BOUNDARIES.finditer(text):
            if len(text[: m.start()].split()) <= MAX_WORDS:
                best = m.start()
        text = text[:best] if best and len(text[:best].split()) >= 4 else " ".join(text.split()[:MAX_WORDS])
    text = re.sub(r"\b(standing|sitting|posing)\s+(?=wearing\b)", "", text, flags=re.I)
    text = re.sub(r",\s*\w+$", "", text) if re.search(r",\s*\w+$", text) and len(text.split()) > 6 else text
    text = re.sub(r"\s+(written|printed|displayed)$", "", text)
    text = re.sub(r"\s+(and|with|of|the|a|an|in|on)$", "", text.rstrip(" ,;:.")).rstrip(" ,;:.")
    return text[:1].upper() + text[1:] if text else text


def main(paths):
    import torch
    from PIL import Image
    from transformers import AutoProcessor, Florence2ForConditionalGeneration

    torch.set_num_threads(os.cpu_count() or 1)
    t0 = time.time()
    model = Florence2ForConditionalGeneration.from_pretrained(MODEL_ID, dtype=torch.float32).eval()
    proc = AutoProcessor.from_pretrained(MODEL_ID)
    timings = {"load_s": round(time.time() - t0, 2)}

    results = {}
    for p in paths:
        t = time.time()
        try:
            img = Image.open(p)
            if img.mode in ("RGBA", "LA", "P"):
                img = img.convert("RGBA")
                fg = [px[:3] for px in img.getdata() if px[3] > 128]
                light = fg and sum(0.299 * r + 0.587 * g + 0.114 * b for r, g, b in fg) / len(fg) > 170
                bg = Image.new("RGBA", img.size, (40, 40, 40, 255) if light else (255, 255, 255, 255))
                img = Image.alpha_composite(bg, img)
            img = img.convert("RGB")
            inp = proc(text=TASK, images=img, return_tensors="pt")
            with torch.inference_mode():
                out = model.generate(**inp, max_new_tokens=60, num_beams=3)
            raw = proc.batch_decode(out, skip_special_tokens=True)[0]
            results[p] = tidy(raw)
            if os.environ.get("CAPTION_RAW"):
                print(f"raw: {p}: {raw}", file=sys.stderr)
        except Exception as e:
            results[p] = None
            print(f"error: {p}: {e}", file=sys.stderr)
        timings[p] = round(time.time() - t, 2)

    if os.environ.get("CAPTION_TIMINGS"):
        print(json.dumps(timings), file=sys.stderr)
    json.dump(results, sys.stdout, indent=2, ensure_ascii=False)
    sys.stdout.write("\n")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("usage: caption.py IMAGE [IMAGE ...]")
    main(sys.argv[1:])
