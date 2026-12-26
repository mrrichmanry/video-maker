"""Makes the paper, tape and print textures in public/art. Only needed when you want different paper.  python tools/art.py"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from concurrent.futures import ProcessPoolExecutor

OUT = Path(__file__).resolve().parent.parent / "public/art"
W, H = 2000, 1130
PAPERS = {"sun": "#FFC72C", "tomato": "#EE4B35", "sky": "#63BCE9", "pink": "#FF9DB8", "mint": "#74CBA6", "cobalt": "#2C52D6",
          "white": "#F7F6F3", "graph": "#F7F8F7", "kraft": "#C69A6A", "news": "#DEDCD5", "mat": "#1F6B57", "ink": "#1E1D24"}


def blur(r, s, k):
    a = Image.fromarray(r.normal(0, 1, (max(3, int(H / s) + 2), max(3, int(W / s) + 2))).astype(np.float32))
    a = np.asarray(a.resize((W, H), Image.BICUBIC)); return a / a.std() * k


def sheet(name):
    r = np.random.default_rng(sum(map(ord, name)))
    rgb = np.array([int(PAPERS[name][i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    rough = {"kraft": 2.0, "news": 1.5, "mat": 0.7, "ink": 1.3}.get(name, 1.0)
    tone = blur(r, 260, 2.2) + blur(r, 40, 1.4 * rough) + blur(r, 5, 1.5 * rough) + r.normal(0, 3.1 * rough, (H, W))
    fib = Image.new("L", (W, H), 128); d = ImageDraw.Draw(fib)
    for _ in range(int(1500 * rough)):
        x, y, a, n = r.uniform(0, W), r.uniform(0, H), r.uniform(0, 6.28), int(r.uniform(3, 11)); c = 128 + int(r.choice([-1, 1]) * r.uniform(8, 34)); p = [(x, y)]
        for _ in range(n):
            a += r.normal(0, 0.35); x += np.cos(a) * 6; y += np.sin(a) * 6; p.append((x, y))
        d.line(p, fill=c, width=1)
    tone += (np.asarray(fib, np.float32) - 128) * 0.33
    if name not in ("mat", "ink"):  # the sheet was folded once
        for ax, n in ((1, W), (0, H)):
            c = n * r.uniform(0.32, 0.68); t = np.arange(n) - c + r.normal(0, 1)
            fold = np.where(t < 0, -5.5, 7.0) * np.exp(-np.abs(t) / 9) + np.where(t < 0, 0.9, -0.9)
            tone += fold[None, :] if ax else fold[:, None]
    img = rgb[None, None] + tone[..., None] * np.array([1, 1, 0.96])
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im, "RGBA")
    if name in ("graph", "mat"):
        c = (70, 140, 205) if name == "graph" else (190, 230, 205)
        for ax, n, m in ((0, W, H), (1, H, W)):
            for i, v in enumerate(range(20, n, 48)):
                a = (120 if i % 5 == 0 else 58) if name == "graph" else (120 if i % 5 == 0 else 42); w = 3 if i % 5 == 0 and name == "mat" else 2
                q = v + r.normal(0, 0.6); d.line([(q, 0), (q + r.normal(0, 1.5), m)] if ax == 0 else [(0, q), (m, q + r.normal(0, 1.5))], fill=(*c, a), width=w)
        if name == "mat":
            for _ in range(46):
                x, y, a = r.uniform(0, W), r.uniform(0, H), r.normal(0.1, 0.5); l = r.uniform(80, 700); d.line([(x, y), (x + np.cos(a) * l, y + np.sin(a) * l)], fill=(12, 60, 48, 90), width=2)
    if name == "news":  # the back page shines through, mirrored and unreadable
        back = Image.new("L", (W, H), 0); b = ImageDraw.Draw(back)
        for col in range(7):
            x0, y = 30 + col * 285, 30 + int(r.uniform(0, 60))
            while y < H - 20:
                if r.random() < 0.05: b.rectangle([x0, y, x0 + 250, y + 120], fill=60); y += 145; continue
                x = x0
                while x < x0 + 235:
                    w = int(r.uniform(12, 58)); b.rectangle([x, y, min(x + w, x0 + 250), y + 7], fill=int(r.uniform(60, 120))); x += w + 9
                y += 17
        back = back.filter(ImageFilter.GaussianBlur(2.2)); im.paste(Image.new("RGB", (W, H), (110, 108, 104)), mask=back.point(lambda v: v * 0.42))
    if name == "ink":
        dust = Image.fromarray((np.clip(blur(r, 90, 1) - 0.6, 0, 3) * 13).astype(np.uint8)); im.paste(Image.new("RGB", (W, H), (235, 235, 245)), mask=dust)
    im.save(OUT / f"{name}.jpg", quality=86)


def tape(i, rgb, a, stripes=None):
    r = np.random.default_rng(i); w, h = 330, 86; s = 3
    im = Image.new("RGBA", (w * s, h * s)); d = ImageDraw.Draw(im); m = 10 * s
    left = [(m + r.uniform(-1, 1) * 7 * s, y) for y in np.linspace(m, (h * s - m), 13)]; right = [(w * s - m + r.uniform(-1, 1) * 7 * s, y) for y in np.linspace(h * s - m, m, 13)]
    mask = Image.new("L", im.size, 0); ImageDraw.Draw(mask).polygon(left + right, fill=a)
    body = Image.new("RGBA", im.size, (*rgb, 255)); b = ImageDraw.Draw(body)
    if stripes:
        for x in range(-h * s, w * s, 34 * s): b.polygon([(x, h * s), (x + h * s, 0), (x + h * s + 15 * s, 0), (x + 15 * s, h * s)], fill=(*stripes, 255))
    else:
        for _ in range(26): y = r.uniform(0, h * s); b.line([(0, y), (w * s, y + r.normal(0, 8))], fill=(*[min(255, c + 14) for c in rgb], 90), width=s)
    im.paste(body, mask=mask); im.resize((w, h), Image.LANCZOS).save(OUT / f"tape{i}.png")


    r = np.random.default_rng(5)
    for i in range(3):
        g = r.normal(0, 1, (540, 960)); a = np.clip(np.abs(g) * 15, 0, 60).astype(np.uint8); v = np.where(g > 0, 255, 0).astype(np.uint8)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor() as p:
        list(p.map(sheet, PAPERS))
    tape(1, (250, 238, 190), 205); tape(2, (244, 226, 170), 190); tape(3, (238, 75, 53), 235, (255, 255, 255)); tape(4, (44, 82, 214), 235, (255, 199, 44)); tape(5, (255, 255, 255), 215)
