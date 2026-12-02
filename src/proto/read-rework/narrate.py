"""
PROTO read-rework: voice takes for the narrated read (docs/READ_EYE_PLAN.md).

Speaks a few blocks of a page with Phonon 31m (Gradium, Apache 2.0), on this
machine, in several voices, and writes for each voice one audio file and one
timings file under public/proto/read-voices/.

Phonon returns no word times. Each sentence is synthesised on its own, so a
sentence's start and end are exact; the words inside it are spread across the
part of the sentence that has sound, by word length with a pause after
punctuation (the same placeholder method the reference calls "estimated").

Run from the worktree root:
  .tts-venv/Scripts/python src/proto/read-rework/narrate.py                      # the short sample, four voices
  .tts-venv/Scripts/python src/proto/read-rework/narrate.py --page eye Spencer   # a whole page, one voice
                                                                                 # (dev server on 3066 must be up)
Needs: pip install ptts numpy beautifulsoup4, and ffmpeg on PATH.
"""

import argparse
import json
import re
import subprocess
import urllib.request
import wave
from pathlib import Path

import numpy as np
import ptts

HERE = Path(__file__).parent
OUT = HERE.parents[2] / "public" / "proto" / "read-voices"
# Round 2 of the takes (Arun, 2026-12-02: "mild and easy going … all feels so punchy").
# The catalogue leans to support-desk energy; these are its unhurried voices.
VOICES = ["Spencer", "Hadley", "Everly", "Bryony"]
SPOKEN = {"p", "ul", "ol", "h2", "h3", "h4", "blockquote"}
PROTO = "http://localhost:3066/proto/read-rework?v=4&p="
# Phonon's one pace control: above 0 speaks slower (0.3 measured about 25% longer, and it tops out there).
SLOWER = 0.2
GAP = {"P": 0.5, "H2": 0.85, "H3": 0.7}  # silence after a sentence, by block: room to breathe
BLOCK_GAP = 0.7
# A soft master: no compressor, the consonant edge eased (high shelf down), level set by one linear gain.
SOFTEN = "highshelf=f=5200:g=-4,lowpass=f=10500"
PEAK = 0.6  # about -4.4 dBFS


def page_blocks(key):
    """
    The page's blocks exactly as the lesson counts them in the browser: the
    children of the body that hold words or a picture, numbered in order; the
    spoken ones with their words, one text node at a time (so "word" here and
    "word" there are the same thing). A list item ends a sentence.
    """
    from bs4 import BeautifulSoup, Comment

    def texts(el):
        # the words a reader sees: a link's hover card (aria-hidden) is in the page but is not read
        for node in el.find_all(string=True):
            if isinstance(node, Comment) or node.find_parent(attrs={"aria-hidden": "true"}):
                continue
            yield node

    html = urllib.request.urlopen(PROTO + key, timeout=120).read().decode("utf-8")
    body = BeautifulSoup(html, "html.parser").select_one("[data-rr-body] > div")
    kids = [c for c in body.find_all(recursive=False) if c.get_text().strip() or c.find(["img", "svg"])]
    out = []
    for i, el in enumerate(kids):
        if el.name not in SPOKEN:
            continue
        words, breaks = [], []
        for node in texts(el):
            words += re.findall(r"\S+", str(node))
        if el.name in ("ul", "ol"):
            n = 0
            for li in el.find_all("li", recursive=False):
                n += sum(len(re.findall(r"\S+", str(t))) for t in texts(li))
                breaks.append(n - 1)
        if words:
            out.append({"i": i, "tag": el.name.upper(), "words": words, "breaks": breaks})
    return out


def sentences(words, breaks=()):
    """Word indices grouped into sentences: a sentence ends on . ! or ?, or where a list item does."""
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(i)
        if re.search(r"[.!?][\"')\]”’]*$", w) or i in breaks:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def sounding(pcm, sr):
    """Where the take has sound: first and last moment above a low floor."""
    win = max(1, sr // 100)
    n = len(pcm) // win
    if n == 0:
        return 0.0, len(pcm) / sr
    rms = np.sqrt((pcm[: n * win].reshape(n, win) ** 2).mean(axis=1))
    on = np.nonzero(rms > max(0.012, rms.max() * 0.06))[0]
    if len(on) == 0:
        return 0.0, len(pcm) / sr
    return on[0] * win / sr, (on[-1] + 1) * win / sr


def spread(words, start, end):
    weights = []
    for w in words:
        pause = 0.9 if re.search(r"[.!?:]$", w) else 0.45 if re.search(r"[,;]$", w) else 0
        weights.append(0.55 + len(re.sub(r"\W", "", w)) / 5.5 + pause)
    total = sum(weights) or 1
    out, t = [], start
    for w, g in zip(words, weights):
        d = (end - start) * g / total
        out.append((t, t + d))
        t += d
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("voices", nargs="*", default=None)
    ap.add_argument("--page", help="narrate a whole prototype page (its ?p= key) instead of the short sample")
    args = ap.parse_args()
    voices = args.voices or VOICES
    blocks = page_blocks(args.page) if args.page else json.loads((HERE / "voices-sample.json").read_text(encoding="utf-8"))
    print(f"{len(blocks)} spoken blocks, {sum(len(b['words']) for b in blocks)} words")
    OUT.mkdir(parents=True, exist_ok=True)
    ptts.set_num_threads(4)
    tts = ptts.TTS(lang="en", quant="q8", conditions={"duration_delta": SLOWER})
    sr = tts.sample_rate
    index = []

    for voice in voices:
        pcm_all, timings, t = [], [], 0.0
        for b in blocks:
            words = b["words"]
            for group in sentences(words, b.get("breaks", ())):
                text = " ".join(words[i] for i in group)
                pcm = np.asarray(tts.synth(text, voice=voice, seed=11), dtype=np.float32)
                a, z = sounding(pcm, sr)
                for i, (s, e) in zip(group, spread([words[i] for i in group], t + a, t + z)):
                    timings.append({"block": b["i"], "word": i, "text": words[i], "start": round(s, 3), "end": round(e, 3)})
                pcm_all.append(pcm)
                t += len(pcm) / sr
                gap = GAP.get(b["tag"], 0.34)
                pcm_all.append(np.zeros(int(gap * sr), dtype=np.float32))
                t += gap
            pcm_all.append(np.zeros(int(BLOCK_GAP * sr), dtype=np.float32))
            t += BLOCK_GAP

        pcm = np.concatenate(pcm_all)
        pcm = pcm * (PEAK / max(float(np.abs(pcm).max()), 1e-6))
        slug = voice.lower().replace(" ", "-")
        wav = OUT / f"{slug}.wav"
        with wave.open(str(wav), "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(sr)
            f.writeframes((np.clip(pcm, -1, 1) * 32767).astype("<i2").tobytes())
        mp3 = OUT / f"{slug}.mp3"
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", SOFTEN, "-ar", "44100", "-ac", "1", "-b:a", "56k" if args.page else "96k", str(mp3)],
            check=True,
        )
        wav.unlink()
        (OUT / f"{slug}.json").write_text(
            json.dumps({"voice": voice, "engine": "Phonon 31m (Gradium, Apache 2.0)", "source": "estimated-per-sentence", "slower": SLOWER, "master": SOFTEN, "duration": round(t, 3), "words": timings}, indent=1),
            encoding="utf-8",
        )
        desc = next((v["description"] for v in ptts.catalog_voices() if v["name"] == voice), "")
        index.append({"voice": voice, "slug": slug, "seconds": round(t, 1), "description": desc, "whole": bool(args.page)})
        print(f"{voice}: {t:.1f}s, {len(timings)} words")

    # voices not made in this run keep their takes; the ones made now replace their own
    old = json.loads((OUT / "index.json").read_text(encoding="utf-8"))["voices"] if (OUT / "index.json").exists() else []
    made = {v["slug"] for v in index}
    merged = [next(n for n in index if n["slug"] == v["slug"]) if v["slug"] in made else v for v in old]
    merged += [n for n in index if n["slug"] not in {v["slug"] for v in old}]
    (OUT / "index.json").write_text(json.dumps({"voices": merged}, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
