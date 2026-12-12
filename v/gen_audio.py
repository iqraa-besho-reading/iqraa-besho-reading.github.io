# Generates per-lesson audio sprites (ogg/opus) + v/clips.json manifest.
import asyncio, json, os, subprocess, sys, hashlib
import edge_tts

VOICE = os.environ.get("VOICE", "ar-EG-SalmaNeural")
RATE = os.environ.get("RATE", "-20%")
SR = 24000
GAP = 0.28
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
texts = json.load(open(os.path.join(ROOT, "v", "texts.json"), encoding="utf-8"))
raw = os.path.join(ROOT, "v", "raw")
outd = os.path.join(ROOT, "v")
os.makedirs(raw, exist_ok=True)

def key(t): return hashlib.sha1(t.encode()).hexdigest()[:16]

all_texts = [(les, t) for les, ts in texts.items() for t in ts]
todo = [(l, t) for l, t in all_texts if not os.path.exists(os.path.join(raw, key(t) + ".mp3"))]

async def gen(les, t):
    p = os.path.join(raw, key(t) + ".mp3")
    for attempt in range(4):
        try:
            await edge_tts.Communicate(t, VOICE, rate=RATE).save(p)
            if os.path.getsize(p) > 800: return
        except Exception:
            await asyncio.sleep(1.5 * (attempt + 1))
    print("FAILED:", t[:50])

async def main():
    sem = asyncio.Semaphore(8)
    async def one(l, t):
        async with sem: await gen(l, t)
    await asyncio.gather(*[one(l, t) for l, t in todo])

asyncio.run(main())

manifest = {}
for les, ts in texts.items():
    chunks, total, offs = [], 0, {}
    gap = b"\x00\x00" * int(SR * GAP)
    for t in ts:
        p = os.path.join(raw, key(t) + ".mp3")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "s16le", "/tmp/a.raw"], check=True)
        d = open("/tmp/a.raw", "rb").read(); n = len(d) // 2
        if total: chunks.append(gap); total += len(gap) // 2
        offs[t] = (total / SR, n / SR); chunks.append(d); total += n
    with open("/tmp/all.raw", "wb") as f: f.write(b"".join(chunks))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "/tmp/all.raw",
                    "-c:a", "libopus", "-b:a", "32k", "-vbr", "on", os.path.join(outd, les + ".ogg")], check=True)
    for t, (s, d) in offs.items(): manifest[t] = [les, round(s, 3), round(d, 3)]
    print(les, "ok", round(total, 1), "s")
json.dump(manifest, open(os.path.join(outd, "clips.json"), "w"), ensure_ascii=False)
print("manifest", len(manifest))
