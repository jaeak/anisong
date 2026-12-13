# Cuts web/chibi-sheet.webp (4x4 grid) into transparent frames in web/public/chibi/.
# Rows: 0 crying, 1 happy, 2 bobbing, 3 thinking. Run from anisong/: python web/scripts/cut_sprites.py
import numpy as np
from PIL import Image
from scipy import ndimage

sheet = np.array(Image.open("web/chibi-sheet.webp").convert("RGBA"))
rows, cols = 4, 4
h, w = sheet.shape[0] // rows, sheet.shape[1] // cols
pad = 48  # drawings spill past their grid cell, so cut wider and sort pieces by position
names = ["cry", "happy", "bob", "think"]

# transparent background everywhere first
light = sheet[..., :3].min(axis=2) > 225
labels, _ = ndimage.label(light)
edge = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
bg = np.isin(labels, edge[edge > 0])
bg |= ndimage.binary_dilation(bg, iterations=2) & (sheet[..., :3].min(axis=2) > 170)  # pale halo
sheet[bg, 3] = 0

padded = np.pad(sheet, ((0, 0), (pad, pad), (0, 0)))
for r in range(rows):
    for c in range(cols):
        cell = padded[r * h : (r + 1) * h, c * w : (c + 1) * w + 2 * pad].copy()
        if r > 0:
            cell[:3, :, 3] = 0  # faint bottom edge of the drawing above, which can touch the top of her head
        parts, n = ndimage.label(cell[..., 3] > 0)
        centres = ndimage.center_of_mass(np.ones_like(parts), parts, range(1, n + 1))
        boxes = ndimage.find_objects(parts)
        areas = ndimage.sum(np.ones_like(parts), parts, range(1, n + 1))
        for p, (_, x) in enumerate(centres, start=1):
            next_door = not pad <= x < pad + w  # belongs to the drawing to the left/right
            from_above = boxes[p - 1][0].stop <= 16  # faded bottom edge of the drawing above
            speck = areas[p - 1] < 25  # compression noise
            if next_door or from_above or speck:
                cell[parts == p, 3] = 0
        # trim empty rows under the body so she sits right on the bottom of the screen
        # (the sheet's flat bottom edge fades out, so cut at the last row that is still mostly solid)
        width = (cell[..., 3] > 0).sum(axis=1)
        bottom = np.nonzero(width >= 0.9 * width[-60:].max())[0].max() + 1  # widest row near the body, not the bubbles
        cell = cell[:bottom]
        Image.fromarray(cell).save(f"web/public/chibi/{names[r]}-{c}.png")
print("done")
