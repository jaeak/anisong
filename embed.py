import librosa
import torch
from transformers import ClapModel, ClapProcessor


# download trained CLAP model from internet
processor = ClapProcessor.from_pretrained("laion/clap-htsat-unfused")
model = ClapModel.from_pretrained("laion/clap-htsat-unfused")


def embed_song(path):

    #load the song
    audio, sr = librosa.load(path, sr=48000, mono=True)

    # cut into 10 second clips
    clip_len = 10 * sr
    clips = []
    for start in range(0, len(audio) - clip_len + 1, clip_len):
        clips.append(audio[start : start + clip_len])

    # clips -> 512 numbers each
    inputs = processor(audio=clips, sampling_rate=48000, return_tensors="pt")
    with torch.no_grad():
        vectors = model.get_audio_features(**inputs).pooler_output

    # average into 1 vector for the whole song
    song_vector = vectors.mean(dim=0)
    return song_vector

if __name__ == "__main__":
    a = embed_song("audio/fuwafuwatime.mp3")
    b = embed_song("audio/purepureheart.mp3")
    c = embed_song("audio/finale.mp3")

    import torch.nn.functional as F
    print("a vs b:", F.cosine_similarity(a, b, dim=0).item())
    print("a vs c:", F.cosine_similarity(a, c, dim=0).item())
    print("b vs c:", F.cosine_similarity(b, c, dim=0).item())