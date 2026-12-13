# Makes public/og.png, the 1200x630 card shown when the site link is shared (Discord, Reddit, iMessage...)
# Run from web/: python scripts/make_og.py
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
BG, TEXT, MUTED, PINK = "#141216", "#ede7ef", "#8e8597", "#f491bd"
FONTS = "C:/Windows/Fonts/"  # Segoe UI, same as the site

card = Image.new("RGB", (W, H), BG)
draw = ImageDraw.Draw(card)
logo = ImageFont.truetype(FONTS + "seguibl.ttf", 132)
big = ImageFont.truetype(FONTS + "segoeuib.ttf", 46)
small = ImageFont.truetype(FONTS + "segoeui.ttf", 30)

x, y = 80, 150
draw.text((x, y), "ani", font=logo, fill=TEXT)
draw.text((x + draw.textlength("ani", font=logo), y), "song", font=logo, fill=PINK)
draw.text((x, y + 190), "Find anime openings", font=big, fill=TEXT)
draw.text((x, y + 246), "that sound alike", font=big, fill=TEXT)
draw.text((x, y + 330), "5,573 openings · free in your browser", font=small, fill=MUTED)

# Bocchi peeking up from the bottom-right corner, like on the site
bocchi = Image.open("public/chibi/bob-0.png")
bocchi = bocchi.resize((660, round(bocchi.height * 660 / bocchi.width)), Image.LANCZOS)
card.paste(bocchi, (W - bocchi.width + 90, H - bocchi.height), bocchi)

card.save("public/og.png", optimize=True)
print("saved public/og.png")
