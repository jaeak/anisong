# How "What anime does this song sound like?" works

## The one-sentence version
Every song is turned into a list of 512 numbers (its position on a "sound map").
Songs that sound alike land close together. To find matches for a new song,
put it on the map and look at its nearest neighbours.

## Two phases

```
PHASE A: BUILD THE LIBRARY (run once, slow)

 anime openings ──> load + resample ──> cut into ──> CLAP model ──> average ──> save
   (MP3/OGG)        48 kHz mono         10s clips     512 numbers    per song    vectors.npy
                                                      per clip                   songs.csv
                         └──> librosa: tempo, energy, brightness ──────────────> features.csv


PHASE B: SEARCH (every time you drop in a song, fast)

 your MP3 ──> same steps as above ──> 1 vector ──> compare with every ──> sort ──> top 5
                                                   library vector          by score   + labels
                                                   (cosine similarity)               + play button
```

## Each step in plain words

1. **Load audio.** An MP3 is compressed. librosa (using FFmpeg) decodes it into a
   long list of numbers: the waveform, i.e. how far the speaker cone moves, 48,000
   times per second.

2. **Resample to 48 kHz mono.** The model was trained on audio in exactly this
   format. Feed it anything else and the results quietly get worse. This is the most
   common bug.

3. **Cut into 10-second clips.** CLAP only listens to short windows. Taking several
   windows (intro, chorus, etc.) captures more of the song than one window alone.

4. **Embed with CLAP.** CLAP is a neural network trained on millions of
   (audio, text description) pairs so that sounds and descriptions of them match.
   As a side effect it learned to turn any clip into 512 numbers that capture how
   it sounds: instruments, mood, genre, energy. We don't train it; we just use it.

5. **Average the clips into one song vector.** Several clip vectors become one
   "summary" vector per song. Normalise it to length 1.

6. **Save to disk.** Embedding is slow (seconds per song). Doing it once and saving
   means searching later takes milliseconds.

7. **Compare (cosine similarity).** It measures the angle between two vectors:
   1.0 = pointing the same way (sounds alike), ~0 = unrelated. Because the vectors
   are length 1, comparing your song to the whole library is one matrix multiply.

8. **Rank and show the top 5.** Sort by score, show title, score, play button.

9. **Labels (librosa, separate from the model).** Tempo (beats per minute), energy
   (loudness, RMS) and brightness (spectral centroid: how much treble). These
   *describe* the songs to a human. They are **not** why the model picked them;
   the model's 512 numbers can't be read directly.

## Optional upgrade: training

CLAP's map was made for general audio, not anime openings. Train a small layer on top
that reshapes the map: clips from the same song are pulled together, clips from
different songs are pushed apart (contrastive learning).

**How to tell if it helped:** keep some songs out of training. For each held-out
clip, check whether its nearest neighbours are other clips from the same song.
Report the hit rate before vs after. It may not improve, and "same song" is only a
stand-in for "sounds similar". Both outcomes are worth writing up.

## Parked ideas (later, not now)

**Chibi mascot that vibes to the preview**
- My own original chibi character in the UI, reacting to the playing preview.
- Moods: sad (cries), happy (bops head), energetic (headbangs), calm (sways).
- Mood = CLAP zero-shot: compare the song vector with text vectors like
  "a sad emotional song", "a happy upbeat song"; highest score wins.
  Uses CLAP's text half (`processor(text=[...])`, `model.get_text_features`), no new model.
- Bop speed = song tempo (BPM) from librosa.
- Mood + tempo are computed once per song and saved in the library: the browser
  can't analyse Spotify/YouTube embed audio live.
- Fits milestone 4 (mood label) + milestone 6 (vibe-coded sprites/CSS animation).
- Test mood prompts on a few songs first; tweak wording until moods match my ears.

## Limits to mention honestly
- Similarity is about *sound*, not story, studio or genre of the anime.
- Results are only as varied as the library (100 songs = 100 possible answers).
- Labels are descriptive, not explanations of the model.
- Personal use only; downloaded audio stays out of GitHub.
