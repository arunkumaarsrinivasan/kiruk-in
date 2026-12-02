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
  .tts-venv/Scripts/python src/proto/read-rework/narrate.py
Needs: pip install ptts numpy, and ffmpeg on PATH.
"""

import json
import re
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
import ptts

HERE = Path(__file__).parent
OUT = HERE.parents[2] / "public" / "proto" / "read-voices"
# Round 2 of the takes (Arun, 2026-12-02: "mild and easy going … all feels so punchy").
# The catalogue leans to support-desk energy; these are its unhurried voices.
VOICES = sys.argv[1:] or ["Spencer", "Hadley", "Everly", "Bryony"]
# Phonon's one pace control: above 0 speaks slower (0.3 measured about 25% longer, and it tops out there).
SLOWER = 0.2
GAP = {"P": 0.5, "H2": 0.85, "H3": 0.7}  # silence after a sentence, by block: room to breathe
BLOCK_GAP = 0.7
# A soft master: no compressor, the consonant edge eased (high shelf down), level set by one linear gain.
SOFTEN = "highshelf=f=5200:g=-4,lowpass=f=10500"
PEAK = 0.6  # about -4.4 dBFS


def sentences(words):
    """Word indices grouped into sentences: a sentence ends on . ! or ?"""
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(i)
        if re.search(r"[.!?][\"')\]]*$", w):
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
    blocks = json.loads((HERE / "voices-sample.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    ptts.set_num_threads(4)
    tts = ptts.TTS(lang="en", quant="q8", conditions={"duration_delta": SLOWER})
    sr = tts.sample_rate
    index = []

    for voice in VOICES:
        pcm_all, timings, t = [], [], 0.0
        for b in blocks:
            words = b["words"]
            for group in sentences(words):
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
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", SOFTEN, "-ar", "44100", "-ac", "1", "-b:a", "96k", str(mp3)],
            check=True,
        )
        wav.unlink()
        (OUT / f"{slug}.json").write_text(
            json.dumps({"voice": voice, "engine": "Phonon 31m (Gradium, Apache 2.0)", "source": "estimated-per-sentence", "slower": SLOWER, "master": SOFTEN, "duration": round(t, 3), "words": timings}, indent=1),
            encoding="utf-8",
        )
        desc = next((v["description"] for v in ptts.catalog_voices() if v["name"] == voice), "")
        index.append({"voice": voice, "slug": slug, "seconds": round(t, 1), "description": desc})
        print(f"{voice}: {t:.1f}s, {len(timings)} words")

    keep = {f"{v['slug']}{ext}" for v in index for ext in (".mp3", ".json")} | {"index.json"}
    for f in OUT.iterdir():
        if f.name not in keep:
            f.unlink()  # takes from an earlier round
    (OUT / "index.json").write_text(json.dumps({"blocks": [b["i"] for b in blocks], "voices": index}, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
