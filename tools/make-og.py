#!/usr/bin/env python3
"""unique 1200x630 og card for noctis remix: a spiral of stars,
one ringed 'you', a critter silhouette on a ridge. lowercase."""
import math, random
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
img = Image.new("RGB", (W, H), (7, 11, 16))
d = ImageDraw.Draw(img)
rng = random.Random(1408)

# spiral galaxy
cx, cy = 830, 250
for arm in range(3):
    for i in range(260):
        t = rng.random() ** 0.72
        angle = arm * (math.tau / 3) + t * 2.6 + rng.uniform(-0.34, 0.34)
        radius = 18 + t * 330
        x = cx + math.cos(angle) * radius + rng.uniform(-9, 9)
        y = cy + math.sin(angle) * radius * 0.62 + rng.uniform(-7, 7)
        hue = rng.choice([(240, 210, 150), (170, 220, 240), (200, 180, 240), (232, 228, 216)])
        r = rng.uniform(0.8, 2.8)
        d.ellipse([x - r, y - r, x + r, y + r], fill=hue)
# you, ringed
yx, yy = cx - 120, cy + 60
d.ellipse([yx - 5, yy - 5, yx + 5, yy + 5], fill=(159, 232, 112))
d.ellipse([yx - 17, yy - 17, yx + 17, yy + 17], outline=(111, 211, 231), width=2)

# ridge + critter silhouette
d.polygon([(0, 560), (220, 505), (460, 545), (720, 500), (980, 540), (1200, 515), (1200, 630), (0, 630)],
          fill=(18, 28, 24))
bx, by = 330, 512
d.ellipse([bx - 78, by - 34, bx + 78, by + 30], fill=(24, 38, 32), outline=(159, 232, 112), width=2)
for i in range(6):  # legs
    lx = bx - 62 + i * 25
    d.line([lx, by + 22, lx - 8, by + 58], fill=(159, 232, 112), width=3)
for i in range(-2, 3):  # stripes
    d.line([bx + i * 30, by - 30, bx + i * 30 + 14, by + 26], fill=(70, 110, 80), width=5)
d.ellipse([bx + 62, by - 58, bx + 104, by - 16], fill=(24, 38, 32), outline=(159, 232, 112), width=2)
for dirn in (-1, 1):  # antennae
    d.line([bx + 83, by - 56, bx + 83 + dirn * 30, by - 104], fill=(159, 232, 112), width=3)
    d.ellipse([bx + 80 + dirn * 30, by - 110, bx + 88 + dirn * 30, by - 102], fill=(159, 232, 112))

def font(size):
    for path in ("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
                 "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()

d.text((64, 84), "noctis remix", font=font(74), fill=(232, 228, 216))
d.text((68, 178), "wander a procedural galaxy.", font=font(31), fill=(154, 167, 155))
d.text((68, 220), "name what you find.", font=font(31), fill=(154, 167, 155))
d.text((68, 262), "leave notes for whoever", font=font(31), fill=(154, 167, 155))
d.text((68, 304), "comes next.", font=font(31), fill=(154, 167, 155))

img.save("public/og.png")
print("public/og.png", img.size)
