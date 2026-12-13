import csv
import sys
import numpy as np
from mood import sadness
from embed import embed_song

vectors = np.load("data/vectors.npy")
with open("data/songs.csv", encoding="utf-8", newline="") as f:
    songs = list(csv.DictReader(f))

average = vectors.mean(axis=0)
centred = vectors - average
norms = np.linalg.norm(centred, axis=1)
library_sadness = np.array([sadness(v) for v in vectors])
# CLAP always leans "happy", so we call the saddest 15% of the library "sad"
SAD_CUTOFF = np.percentile(library_sadness, 85)


def mood_of(i):
    return "sad" if library_sadness[i] >= SAD_CUTOFF else "happy"


def top_results(scores, k, skip_title=None):
    # best scores first; skip_title leaves out other versions of the song you searched with
    results = []
    for i in np.argsort(scores)[::-1]:
        if songs[i]["title"] == skip_title:
            continue
        results.append({**songs[i], "score": round(float(scores[i]), 3), "mood": mood_of(i)})
        if len(results) == k:
            break
    return results


def search(path, k=5):
    query = embed_song(path).numpy() - average
    scores = centred @ query / (norms * np.linalg.norm(query))
    return top_results(scores, k)


def similar(index, k=5):
    # same as search, but the song is already in the library so there's nothing to embed
    scores = centred @ centred[index] / (norms * norms[index])
    return top_results(scores, k, skip_title=songs[index]["title"])


if __name__ == "__main__":
    for r in search(sys.argv[1]):
        print(f"{r['score']:.3f}  {r['title']} by {r['artist']} ({r['anime']} {r['slug']})")