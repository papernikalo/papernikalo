"""Records steno dictations with the Kokoro hf_alpha voice at exact speeds. macOS only (uses afconvert).

Setup: python3.11 -m venv venv && venv/bin/pip install kokoro-onnx soundfile
       Put kokoro-v1.0.onnx and voices-v1.0.bin in one folder. Both are on the kokoro-onnx
       GitHub releases page, under model-files-v1.0.
Run:   venv/bin/python scripts/make-dictation-audio.py MODEL_FOLDER SITE_URL [dictation id ...]
       Without ids it records every dictation that has no audio yet. It is safe to stop and restart.
"""

import json
import re
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/dictation-audio"
MANIFEST = ROOT / "src/lib/dictation-audio.json"
RATE = 24000
# Speeds the page offers, and how fast the voice itself speaks at each. Pauses make up the rest.
VOICE_SPEED = {60: 0.8, 80: 0.8, 100: 1.0, 120: 1.0}


def phrases(words):
    """Groups of up to 8 words, broken early at punctuation, like a person dictating."""
    group = []
    for word in words:
        group.append(word)
        if len(group) >= 8 or (len(group) >= 4 and re.search(r"[,.;:?!]\W*$", word)):
            yield group
            group = []
    if group:
        yield group


def speak(voice, group, speed):
    text = " ".join("versus" if word == "v." else word for word in group)
    if not re.search(r"\w", text):
        return np.zeros(0, dtype=np.float32)
    audio, rate = voice.create(text, voice="hf_alpha", speed=speed, lang="en-us")
    assert rate == RATE
    return audio


def paced(voice, groups, wpm, cache):
    """Starts each phrase on its beat, so words / minutes equals wpm for the whole file."""
    total = round(sum(map(len, groups)) * 60 / wpm * RATE)
    speed = VOICE_SPEED[wpm]
    while True:
        if speed not in cache:
            cache[speed] = [speak(voice, group, speed) for group in groups]
        track = np.zeros(total, dtype=np.float32)
        end = words = 0
        for group, clip in zip(groups, cache[speed]):
            start = max(end, round(words * 60 / wpm * RATE))
            end = start + len(clip)
            if end > total:
                break
            track[start:end] = clip
            words += len(group)
        else:
            return track
        # Long numbers can overrun the beat. Speak a little faster until the passage fits.
        speed = round(speed + 0.1, 1)


def main():
    models, site, *wanted = sys.argv[1:]
    with urllib.request.urlopen(f"{site}/api/practice/catalog") as response:
        rows = json.load(response)["steno"]
    done = json.loads(MANIFEST.read_text())
    # Kokoro's English voice only: Hindi passages keep the device voice for now.
    todo = [row for row in rows if row["english"].strip() and row["id"] not in done and (not wanted or row["id"] in wanted)]
    voice = Kokoro(f"{models}/kokoro-v1.0.onnx", f"{models}/voices-v1.0.bin")
    OUT.mkdir(parents=True, exist_ok=True)
    for row in todo:
        words = row["english"].split()
        groups, cache = list(phrases(words)), {}
        for wpm in VOICE_SPEED:
            track = paced(voice, groups, wpm, cache)
            assert abs(len(words) / (len(track) / RATE / 60) - wpm) < 0.5
            with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
                sf.write(wav.name, track, RATE)
                target = OUT / f"{row['id']}-{wpm}.m4a"
                subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "32000", wav.name, str(target)], check=True)
        done.append(row["id"])
        MANIFEST.write_text(json.dumps(done, indent=2) + "\n")
        print(row["title"], len(words), "words", flush=True)


if __name__ == "__main__":
    main()
