#!/usr/bin/env python3
"""TRED — la voix gratuite des vidéos conte (Piper, sur notre serveur).

    python -I -B -X utf8 speak_piper.py --model voix.onnx --out voix.mp3 < texte.json

Entrée standard : {"segments": [{"text": "phrase", "gap_ms": 280}, …]}.
Sortie : UN MP3 et une ligne JSON avec le début et la fin MESURÉS de chaque phrase :
    {"ok": true, "segments": [{"start_ms": 300, "end_ms": 5120}, …]}

Aucun réseau : le modèle est un fichier local, le texte ne quitte pas le serveur.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys

MAX_TEXT = 6000
MAX_SEGMENTS = 30
MAX_GAP_MS = 2000
TAIL_MS = 1200
# Un peu plus lent que le débit normal : la voix raconte, elle ne lit pas.
LENGTH_SCALE = 1.12


def emit(obj: dict) -> None:
    sys.stdout.write(json.dumps(obj, ensure_ascii=True) + "\n")
    sys.stdout.flush()


def trim(x, rate):
    """Les silences du début et de la fin retirés (30 ms gardés avant, 90 ms après)."""
    import numpy as np

    n = max(1, rate // 100)
    k = len(x) // n
    if k == 0:
        return x
    level = np.sqrt((x[: k * n].astype(np.float32).reshape(k, n) ** 2).mean(axis=1))
    loud = np.where(level > 260)[0]  # environ -42 dB
    if len(loud) == 0:
        return x[:0]
    return x[max(0, loud[0] * n - 3 * n) : (loud[-1] + 1) * n + 9 * n]


def main() -> int:
    parser = argparse.ArgumentParser(description="TRED — texte → voix (MP3) + instants des phrases")
    parser.add_argument("--model", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    try:
        payload = json.loads(sys.stdin.read())
        segments = payload.get("segments") if isinstance(payload, dict) else None
        if (
            not isinstance(segments, list)
            or not 1 <= len(segments) <= MAX_SEGMENTS
            or not all(isinstance(s, dict) and isinstance(s.get("text"), str) and s["text"].strip() and isinstance(s.get("gap_ms"), int) for s in segments)
            or sum(len(s["text"]) for s in segments) > MAX_TEXT
        ):
            emit({"ok": False, "error": "invalid_text"})
            return 2

        import numpy as np
        from piper import PiperVoice, SynthesisConfig

        voice = PiperVoice.load(args.model)
        rate = voice.config.sample_rate
        config = SynthesisConfig(length_scale=LENGTH_SCALE)
        track, out, at = [], [], 0
        for s in segments:
            gap = np.zeros(rate * max(0, min(MAX_GAP_MS, s["gap_ms"])) // 1000, dtype=np.int16)
            parts = [c.audio_int16_array for c in voice.synthesize(" ".join(s["text"].split()), syn_config=config)]
            sound = trim(np.concatenate(parts), rate) if parts else gap[:0]
            if len(sound) == 0:
                raise RuntimeError("phrase sans son")
            track += [gap, sound]
            at += len(gap)
            out.append({"start_ms": round(at * 1000 / rate), "end_ms": round((at + len(sound)) * 1000 / rate)})
            at += len(sound)
        track.append(np.zeros(rate * TAIL_MS // 1000, dtype=np.int16))
        done = subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "-", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "96k", args.out],
            input=np.concatenate(track).tobytes(),
            capture_output=True,
            timeout=120,
        )
        if done.returncode != 0:
            raise RuntimeError("ffmpeg : " + done.stderr.decode("utf-8", "replace")[-200:])
        emit({"ok": True, "segments": out})
        return 0
    except Exception as exc:  # noqa: BLE001 — la dernière ligne doit toujours être un résultat lisible
        emit({"ok": False, "error": "voice_failed", "detail": f"{type(exc).__name__}: {exc}"[:300]})
        return 1


if __name__ == "__main__":
    sys.exit(main())
