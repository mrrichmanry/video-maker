"""Turns an old photo into collage material: a clean black and white print, a scissored cut-out, or a two-ink poster."""
import os
from functools import lru_cache
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent
MODEL = Path(os.environ.get("CUT_MODEL", ROOT / "model/cutout.onnx"))


def clean(path, long=1500):
    """no film edges or pencilled negative numbers, full contrast, no colour cast"""
    im = ImageOps.exif_transpose(Image.open(path)).convert("L")
    c = round(min(im.size) * (0.085 if 0.85 < im.width / im.height < 1.18 else 0.05))
    im = im.crop((c, c, im.width - c, im.height - c)); a = np.asarray(im, np.float32); box = [0, 0, im.width, im.height]
    for ax, i, j in ((0, 0, 2), (1, 1, 3)):  # even strips along the edges are film or album page, not picture
        sd = a.std(axis=ax); n = len(sd); lim = int(n * 0.16)
        while box[i] < lim and sd[box[i]] < 11: box[i] += 1
        while box[j] > n - lim and sd[box[j] - 1] < 11: box[j] -= 1
        if box[i]: box[i] = min(lim, box[i] + 6)
        if box[j] < n: box[j] = max(n - lim, box[j] - 6)
    im = ImageOps.autocontrast(im.crop(box), cutoff=0.6)
    k = long / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 70, 2))
    x = np.asarray(im, np.float32) / 255
    return Image.fromarray((np.clip(x + 0.16 * np.sin((x - 0.5) * 2 * np.pi) * 0.5, 0, 1) * 255).astype(np.uint8))


@lru_cache(None)
def cutter():
    import onnxruntime as ort
    o = ort.SessionOptions(); o.intra_op_num_threads = os.cpu_count() or 2; o.log_severity_level = 3; o.enable_cpu_mem_arena = False; o.enable_mem_pattern = False  # keeps memory low on small machines
    return ort.InferenceSession(str(MODEL), o, providers=["CPUExecutionProvider"])


def subject(im):
    """0..1 map of the main subject (BiRefNet, MIT licence)"""
    a = np.asarray(im.convert("RGB").resize((1024, 1024), Image.LANCZOS), np.float32) / 255
    a = ((a - (0.485, 0.456, 0.406)) / (0.229, 0.224, 0.225)).transpose(2, 0, 1)[None].astype(np.float32)
    s = cutter(); y = s.run(None, {s.get_inputs()[0].name: a})[-1][0, 0]
    return np.asarray(Image.fromarray(1 / (1 + np.exp(-y))).resize(im.size, Image.BILINEAR))


def cut(im, seed=0):
    """-> (picture with a white scissored edge, facts about it: photo borders the subject touches, box in % of the photo, outline) or None when there is no clear subject"""
    m = subject(im); w, h = im.size
    solid = (m > 0.5).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(solid)
    if n < 2:
        return None
    big = st[1:, 4].max(); solid = np.isin(lab, [i for i in range(1, n) if st[i, 4] > 0.06 * big]).astype(np.uint8)
    cover, unsure = solid.mean(), ((m > 0.15) & (m < 0.85)).mean()
    if not 0.05 < cover < 0.8 or unsure > 0.35 * cover:
        return None
    pad = 40
    solid = cv2.copyMakeBorder(solid, pad, pad, pad, pad, cv2.BORDER_CONSTANT)
    soft = cv2.copyMakeBorder((np.clip((m - 0.35) / 0.4, 0, 1) * 255).astype(np.uint8), pad, pad, pad, pad, cv2.BORDER_CONSTANT)
    wide = cv2.dilate(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    wide = cv2.morphologyEx(wide, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
    rng, paper = np.random.default_rng(seed), Image.new("L", (w + 2 * pad, h + 2 * pad), 0)
    for c in cv2.findContours(wide, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        p = cv2.approxPolyDP(c, 7.0, True)[:, 0].astype(float)  # scissors cut in short straight snips
        if len(p) > 2:
            ImageDraw.Draw(paper).polygon([tuple(q) for q in p + rng.normal(0, 1.3, p.shape)], fill=255)
    paper = paper.filter(ImageFilter.GaussianBlur(0.8))
    tone = Image.new("L", paper.size, 255); tone.paste(im, (pad, pad), Image.fromarray(np.minimum(soft[pad:-pad, pad:-pad], solid[pad:-pad, pad:-pad] * 255)))
    out = Image.merge("RGBA", (tone, tone, tone, paper))
    touch = {"left": bool(solid[:, pad:pad + 6].any()), "right": bool(solid[:, -pad - 6:-pad].any()), "top": bool(solid[pad:pad + 6].any()), "bottom": bool(solid[-pad - 6:-pad].any())}
    box = paper.getbbox()
    if touch["bottom"]:
        box = (box[0], box[1], box[2], h + pad - 4)
    k = lambda v, n: round(100 * (v - pad) / n, 2)
    out = out.crop(box); a = np.asarray(out.getchannel("A")) > 128; edges = []
    for q in range(12):  # leftmost and rightmost point of the figure at twelve heights
        x = np.flatnonzero(a[int((q + 0.5) / 12 * a.shape[0])]); edges.append([round(float(x[0] / a.shape[1]), 3), round(float(x[-1] / a.shape[1]), 3)] if len(x) else [0, 1])
    return out, {"touch": touch, "cbox": [k(box[0], w), k(box[1], h), k(box[2], w), k(box[3], h)], "edges": edges}


def poster(im, ink, paper, cell=7):
    """two-colour halftone, dots at 45 degrees like a cheap flyer"""
    im = ImageOps.fit(im, (1920, 1080), Image.LANCZOS, centering=(0.5, 0.35))
    x = np.asarray(im, np.float32) / 255; yy, xx = np.mgrid[0:1080, 0:1920]
    u, v = (xx + yy) * np.pi / cell / 1.414, (xx - yy) * np.pi / cell / 1.414
    dots = (np.cos(u) * np.cos(v) + 1) / 2
    k = np.clip((x * 0.86 + 0.10 - dots) * 5 + 0.5, 0, 1); k = 0.72 * k + 0.28 * x
    rgb = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    return Image.fromarray((rgb(ink) + (rgb(paper) - rgb(ink)) * k[..., None]).astype(np.uint8))


def inkify(im, night=False, long=1920):
    """a photo redrawn as a pen-and-ink engraving: outlines from a difference of blurs, tones as cross-hatching"""
    import cv2
    g = np.asarray(im.convert("L"), np.float32) / 255
    h, w = g.shape; k = long / max(h, w); g = cv2.resize(g, (round(w * k), round(h * k)), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
    g = cv2.createCLAHE(2.0, (8, 8)).apply((g * 255).astype(np.uint8)).astype(np.float32) / 255
    g = cv2.bilateralFilter(g, 9, 0.12, 6)
    s = long / 1600; d = cv2.GaussianBlur(g, (0, 0), 1.1 * s) - 0.99 * cv2.GaussianBlur(g, (0, 0), 1.76 * s)
    lines = np.clip(np.where(d >= -0.006, 1.0, 1 + np.tanh(70 * (d + 0.006))), 0, 1)
    yy, xx = np.mgrid[0:g.shape[0], 0:g.shape[1]]; p = max(6, round(8 * s)); t = cv2.GaussianBlur(g, (0, 0), 2.5 * s); tone = np.ones_like(g)
    tone[(t < 0.50) & (((xx + yy) % p) < 2)] = 0
    tone[(t < 0.32) & (((xx - yy) % p) < 2)] = 0
    tone[(t < 0.18) & ((xx % max(4, p - 3)) < 2)] = 0
    tone[t < 0.07] = 0
    out = cv2.GaussianBlur(np.minimum(lines, tone), (0, 0), 0.7)
    paper, ink = (np.array([18, 17, 16.]), np.array([228, 222, 208.])) if night else (np.array([236, 229, 213.]), np.array([28, 26, 23.]))
    return Image.fromarray((paper * out[..., None] + ink * (1 - out[..., None])).astype(np.uint8))


def lift(im, flat=False):
    """the object alone, in colour, on a clear background, cropped to it (its own alpha if it has one, else BiRefNet).
    flat=True is for flat things that fill their picture, like a banknote or a stamp: the whole picture is kept,
    only a plain white or see-through margin is trimmed (a cutter would keep the portrait and drop the paper)."""
    im = ImageOps.exif_transpose(im)
    if flat:
        im = im.convert("RGBA"); arr = np.asarray(im)
        keep = (arr[..., 3] > 20) & (arr[..., :3].min(axis=2) < 242)
        ys, xs = np.where(keep)
        if len(xs) < 50:
            return None
        res = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)); res.thumbnail((1400, 1400), Image.LANCZOS)
        return res
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        im = im.convert("RGBA"); a = np.asarray(im)[..., 3].astype(np.float32) / 255
    else:
        im = im.convert("RGB"); a = np.clip((subject(im) - 0.3) / 0.45, 0, 1)
    rgb = np.asarray(im.convert("RGB")); ys, xs = np.where(a > 0.5)
    if len(xs) < 50:
        return None
    pad = 12; x0, x1, y0, y1 = max(0, xs.min() - pad), min(a.shape[1], xs.max() + pad), max(0, ys.min() - pad), min(a.shape[0], ys.max() + pad)
    out = np.dstack([rgb, (a * 255).astype(np.uint8)])[y0:y1, x0:x1]
    res = Image.fromarray(out, "RGBA"); res.thumbnail((1400, 1400), Image.LANCZOS)
    return res
