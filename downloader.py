import csv
import time
from pathlib import Path

import av                      # NEW
import numpy as np
import requests
import soundfile as sf         # NEW (already installed, librosa uses it)
from embed import embed_song
from labels import get_labels

ANILIST_USER = "JonathanPork"
LIMIT = 10000  # how many NEW songs to add this run
CSV_PATH = Path("data/songs.csv")
VEC_PATH = Path("data/vectors.npy")
FIELDS = ["anime", "slug", "title", "artist", "audio", "tempo", "energy", "brightness"]
headers = {"User-Agent": "anisong-personal-project"}

anilist_query = """
query ($name: String) {
  MediaListCollection(userName: $name, type: ANIME) {
    lists { entries { mediaId } }
  }
}
"""

themes_query = """
query ($ids: [Int!]) {
  findAnimeByExternalSite(site: ANILIST, id: $ids) {
    title { romaji }
    animethemes {
      type
      slug
      song {
        title { romaji }
        performances { artist { ... on Artist { name { main } } } }
      }
      animethemeentries { videos { nodes { audio { link } } } }
    }
  }
}
"""


# NEW: librosa can't read some newer AnimeThemes .ogg files, ffmpeg (via PyAV) can
def to_wav(src, dst):
    with av.open(str(src)) as container:
        resampler = av.AudioResampler(format="flt", layout="mono", rate=48000)
        chunks = []
        for frame in container.decode(audio=0):
            for piece in resampler.resample(frame):
                chunks.append(piece.to_ndarray())
    sf.write(dst, np.concatenate(chunks, axis=1)[0], 48000)


# load the existing library (so we can resume)
Path("data").mkdir(exist_ok=True)
if CSV_PATH.exists() and VEC_PATH.exists():
    with open(CSV_PATH, encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    vectors = list(np.load(VEC_PATH))
    n = min(len(rows), len(vectors))  # in case a crash left them uneven
    rows, vectors = rows[:n], vectors[:n]
else:
    rows, vectors = [], []
done = {row["audio"] for row in rows}
print("library has", len(rows), "songs")


def save():
    # shortcut: rewrites the whole library each time, fine for a few thousand songs
    np.save(VEC_PATH, np.array(vectors))
    with open(CSV_PATH, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)


# 1. get every anime on my AniList (all lists: watching, completed, planning, ...)
response = requests.post(
    "https://graphql.anilist.co",
    json={"query": anilist_query, "variables": {"name": ANILIST_USER}},
    headers=headers,
)
response.raise_for_status()
ids = set()
for anime_list in response.json()["data"]["MediaListCollection"]["lists"]:
    for entry in anime_list["entries"]:
        ids.add(entry["mediaId"])
ids = sorted(ids)
print(len(ids), "anime on my AniList")

# 2. look them up on AnimeThemes, 25 at a time
added = 0
for i in range(0, len(ids), 25):
    if added >= LIMIT:
        break
    batch = ids[i : i + 25]
    response = requests.post(
        "https://graphql.animethemes.moe/",
        json={"query": themes_query, "variables": {"ids": batch}},
        headers=headers,
    )
    response.raise_for_status()
    animes = response.json()["data"]["findAnimeByExternalSite"]

    for anime in animes:
        for theme in anime["animethemes"]:
            if added >= LIMIT:
                break
            if theme["type"] != "OP":
                continue

            song = theme["song"]
            entries = theme["animethemeentries"]
            if not entries or not entries[0]["videos"]["nodes"]:
                continue
            audio = entries[0]["videos"]["nodes"][0]["audio"]["link"]
            if audio in done:
                continue  # already in the library

            if song["performances"]:
                artist = song["performances"][0]["artist"]["name"]["main"]
            else:
                artist = "Unknown"

            print(anime["title"]["romaji"], theme["slug"], "-", song["title"]["romaji"])

            # download -> convert to wav -> embed + labels -> delete both
            temp = Path("temp.ogg")
            wav = Path("temp.wav")  # NEW
            try:
                download = requests.get(audio, headers=headers)
                download.raise_for_status()
                temp.write_bytes(download.content)
                to_wav(temp, wav)              # NEW
                vector = embed_song(wav)       # NEW: wav instead of temp
                labels = get_labels(wav)       # NEW: wav instead of temp
            except Exception as error:
                print("    failed, skipping:", error)
                continue
            finally:
                temp.unlink(missing_ok=True)
                wav.unlink(missing_ok=True)    # NEW

            rows.append({
                "anime": anime["title"]["romaji"],
                "slug": theme["slug"],
                "title": song["title"]["romaji"],
                "artist": artist,
                "audio": audio,
                **labels,
            })
            vectors.append(vector.numpy())
            done.add(audio)
            save()
            added += 1
            time.sleep(2)  # be polite to their server

    time.sleep(1)

print("added", added, "- library now has", len(rows), "songs")