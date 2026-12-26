#!/usr/bin/env python3
"""TRED — télécharge les voix Piper à la construction de l'image.

    python fetch_voices.py piper-voices.sha256 /opt/piper/voices

Révision fixe du dépôt « rhasspy/piper-voices » et empreinte SHA-256 de chaque
fichier : un fichier tronqué ou remplacé arrête la construction.
"""

import hashlib
import pathlib
import sys
import time
import urllib.request

BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/6992629d6fdfcf57cbf19cae34e747a532a390f6/"


def fetch(path: str) -> bytes:
    for attempt in range(3):
        try:
            with urllib.request.urlopen(BASE + path, timeout=300) as res:
                return res.read()
        except OSError:
            if attempt == 2:
                raise
            time.sleep(5 * (attempt + 1))
    raise AssertionError


def main() -> None:
    target = pathlib.Path(sys.argv[2])
    target.mkdir(parents=True, exist_ok=True)
    for line in pathlib.Path(sys.argv[1]).read_text(encoding="utf-8").splitlines():
        digest, path = line.split()
        data = fetch(path)
        if hashlib.sha256(data).hexdigest() != digest:
            sys.exit(f"empreinte differente : {path}")
        (target / path.rsplit("/", 1)[1]).write_bytes(data)
        print("voix", path, flush=True)


if __name__ == "__main__":
    main()
