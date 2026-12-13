import json
from pathlib import Path

import numpy as np
from search import songs, centred, mood_of

# the website searches the library itself, so it needs two files:
# library.json (song info + mood) and vectors.bin (the centred CLAP vectors)
OUT = Path("web/public")
OUT.mkdir(parents=True, exist_ok=True)

library = [{**song, "mood": mood_of(i)} for i, song in enumerate(songs)]
with open(OUT / "library.json", "w", encoding="utf-8") as f:
    json.dump(library, f, ensure_ascii=False)

# shrink each number to 1 byte (-127..127) so the download is 4x smaller;
# similarity only cares about direction, so each song is scaled to its own max
scaled = centred / np.abs(centred).max(axis=1, keepdims=True) * 127
scaled.round().astype(np.int8).tofile(OUT / "vectors.bin")

print("exported", len(library), "songs to", OUT)