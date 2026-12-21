# Anisong

Find anime openings that sound alike. You pick an opening, and Anisong compares how it sounds with 5,573 openings from [AnimeThemes](https://animethemes.moe). Then it shows the five closest, each with a score, tempo, energy and tone meters, and a preview.

**Try it:** [anisong.jackluk.com](https://anisong.jackluk.com)

## How it works

The heavy work runs once, offline. Search runs entirely in the browser, so the live site has no server.

![Building the library](docs/pipeline.png)

1. **Collect:** `downloader.py` pages through the AnimeThemes GraphQL API, keeping only openings. For each song it downloads the audio to a temporary file, analyses it, then deletes it. No audio is kept.
2. **Embed:** `embed.py` cuts each song into 10-second clips and runs them through [CLAP](https://github.com/LAION-AI/CLAP) (`laion/clap-htsat-unfused`). It then averages the clips into one 512-number vector for the song.
3. **Label:**
   - `labels.py` measures tempo, energy and brightness with librosa.
   - `mood.py` compares each song with "sad" and "happy" text prompts using CLAP. The saddest 15% of songs count as sad.
4. **Export:** `export.py` subtracts the library's average vector (mean-centring) and compresses the vectors to int8. It writes `web/public/library.json` (1.3 MB) and `vectors.bin` (2.8 MB).
5. **Search:** the React app loads both files once, then ranks every song by cosine similarity, skipping other versions of the song you picked.

![Searching in the browser](docs/search.png)

## Stack

| Part | Tools |
|---|---|
| Audio model | CLAP, PyTorch, Hugging Face Transformers |
| Audio features | librosa, PyAV |
| Data | AnimeThemes GraphQL API, NumPy |
| Front end | React, Vite |
| Hosting | Cloudflare Workers (static) |

## Project layout

```
downloader.py   build the library from AnimeThemes (resumable)
embed.py        song -> 512-number CLAP vector
labels.py       tempo, energy, brightness
mood.py         sad or happy, from CLAP text prompts
search.py       mean-centred cosine search
export.py       write the library and int8 vectors for the website
api.py          local FastAPI server for searching with your own audio files
data/           songs.csv + vectors.npy
web/            the website (React + Vite)
```

## Run it locally

You need Python 3 (built and tested on 3.14) and Node 22.

The website:

```bash
cd web
npm install
npm run dev
```

The Python side, to rebuild the library or search with your own songs:

```bash
python -m venv .venv
.venv\Scripts\activate
pip install torch transformers librosa soundfile av numpy requests fastapi uvicorn python-multipart
python search.py path/to/song.mp3
```

To rebuild everything, run `python downloader.py` (it takes about 9.5 hours) and then `python export.py`.

## Credits

- Songs belong to their artists and labels. Previews stream from [AnimeThemes](https://animethemes.moe), and no audio is stored in this repo.
- Audio model: [LAION CLAP](https://github.com/LAION-AI/CLAP).
- The Bocchi mascot is my own fan art of *Bocchi the Rock!*.

A non-commercial fan project.
