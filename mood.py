import numpy as np
import torch
from embed import model, processor

# CLAP can also turn TEXT into the same kind of 512-number vector as songs
PROMPTS = ["a sad, emotional, melancholic song", "a happy, upbeat, cheerful song"]

with torch.no_grad():
    inputs = processor(text=PROMPTS, return_tensors="pt", padding=True)
    text = model.get_text_features(**inputs).pooler_output.numpy()
text = text / np.linalg.norm(text, axis=1, keepdims=True)


def sadness(vector):
    # how much closer the song is to "sad" than to "happy" (higher = sadder)
    v = vector / np.linalg.norm(vector)
    return float(v @ text[0] - v @ text[1])