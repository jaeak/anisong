import librosa
import numpy as np


def get_labels(path):
    # 22,050 Hz is librosa's default: plenty for these measurements, and faster than 48,000
    audio, sr = librosa.load(path, sr=22050, mono=True)

    # tempo: beats per minute
    tempo, _ = librosa.beat.beat_track(y=audio, sr=sr)
    tempo = float(np.atleast_1d(tempo)[0])

    # energy: average loudness (RMS)
    energy = float(librosa.feature.rms(y=audio).mean())

    # brightness: average "centre of mass" of the pitch spectrum, in Hz
    brightness = float(librosa.feature.spectral_centroid(y=audio, sr=sr).mean())

    return {"tempo": round(tempo), "energy": round(energy, 3), "brightness": round(brightness)}


if __name__ == "__main__":
    for name in ["fuwafuwatime", "purepureheart", "finale"]:
        print(name, get_labels(f"audio/{name}.mp3"))