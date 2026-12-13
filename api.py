import csv
import os
import tempfile
from pathlib import Path

from datetime import datetime, timezone
from pathlib import Path
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from search import search, similar, songs, mood_of
from labels import get_labels

app = FastAPI()

USAGE_PATH = Path("data/usage.csv")


def log_use(kind, song=""):
    # one line per search: time, "upload" or "library", and the library song (if picked)
    # no IPs, no uploaded files, nothing that identifies the person
    new = not USAGE_PATH.exists()
    with open(USAGE_PATH, "a", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        if new:
            writer.writerow(["time", "kind", "song"])
        writer.writerow([datetime.now(timezone.utc).isoformat(timespec="seconds"), kind, song])

# lets the React page (which runs on port 5173) talk to this server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/search")
async def search_song(file: UploadFile):
    # save the upload to a temp file, search it, then delete it (no audio kept)
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(await file.read())
    try:
        result = {"labels": get_labels(tmp.name), "results": search(tmp.name)}
        log_use("upload")
        return result
    finally:
        os.unlink(tmp.name)


@app.get("/songs")
def list_songs():
    # every song in the library, for the search box (id = its row number)
    return [
        {"id": i, "title": s["title"], "artist": s["artist"], "anime": s["anime"], "slug": s["slug"]}
        for i, s in enumerate(songs)
    ]


@app.get("/similar/{song_id}")
def similar_songs(song_id: int):
    if not 0 <= song_id < len(songs):
        raise HTTPException(status_code=404, detail="no song with that id")
    song = {**songs[song_id], "mood": mood_of(song_id)}
    log_use("library", f"{song['anime']} {song['slug']} - {song['title']}")
    return {"song": song, "labels": song, "results": similar(song_id)}