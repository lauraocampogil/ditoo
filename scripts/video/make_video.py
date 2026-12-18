"""Ditoo daily video: a 13-second vertical clip (1080x1920, 30 fps) for TikTok, Reels and Shorts.

It shows yesterday's question, gives 3 seconds to think, then reveals what almost everyone
said and what almost nobody said, and ends on playditoo.com. Same look and sounds as the game.

Usage:
  npx tsx scripts/video/export.ts <day> es > /tmp/day.json
  python3 scripts/video/make_video.py /tmp/day.json out.mp4 [--prompt N] [--rare WORD]
Needs: cairocffi, cairosvg, numpy, ffmpeg, the Patrick Hand font installed.
"""
import argparse
import json
import math
import os
import subprocess
import sys
import wave

import cairocffi as cairo
import cairosvg
import numpy as np

W, H, FPS, DUR = 1080, 1920, 30, 13.0
INK = (0x3F / 255, 0x33 / 255, 0x47 / 255)
CREAM = (1, 0.98, 0.965)
FONT = "Patrick Hand"
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))

TIER_NAME = {"ditoo": "DITOO", "luna": "LUNA", "orbita": "ÓRBITA", "estratosfera": "ESTRATOSFERA", "nubes": "NUBES", "tierra": "EN TIERRA"}
TIER_FILL = {"ditoo": "#f2b35b", "luna": "#d6c4e6", "orbita": "#b8bde8", "estratosfera": "#f4b6c2", "nubes": "#ffffff", "tierra": "#e8998c"}
SKY_LOW = ["#d6c4e6", "#ecc6d6", "#f7e4d8"]  # top, middle, bottom near the ground
SKY_HIGH = ["#3a3f80", "#8f98d6", "#d6c4e6"]  # after the balloon climbs


def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease(t):  # ease in-out
    t = clamp(t)
    return t * t * (3 - 2 * t)


def back(t):  # overshoot pop
    t = clamp(t)
    c = 1.7
    return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2


def prog(t, start, dur):
    return clamp((t - start) / dur)


# ---------- drawing helpers ----------

def rounded(cr, x, y, w, h, r):
    cr.new_sub_path()
    cr.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    cr.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    cr.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    cr.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    cr.close_path()


def text_size(cr, s, size):
    cr.select_font_face(FONT)
    cr.set_font_size(size)
    e = cr.text_extents(s)
    return e[4], e


def center_text(cr, s, cx, y, size, color=INK, alpha=1.0):
    cr.select_font_face(FONT)
    cr.set_font_size(size)
    e = cr.text_extents(s)
    cr.move_to(cx - e[4] / 2, y)
    cr.set_source_rgba(*color, alpha)
    cr.show_text(s)


def wrap(cr, s, size, maxw):
    cr.select_font_face(FONT)
    cr.set_font_size(size)
    words, lines, cur = s.split(), [], ""
    for w in words:
        nxt = (cur + " " + w).strip()
        if cr.text_extents(nxt)[4] <= maxw or not cur:
            cur = nxt
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def fit_word(cr, s, maxw, start=170, low=70):
    size = start
    while size > low and text_size(cr, s, size)[0] > maxw:
        size -= 4
    return size


def sky(cr, high):
    top = mix(hexrgb(SKY_LOW[0]), hexrgb(SKY_HIGH[0]), high)
    mid = mix(hexrgb(SKY_LOW[1]), hexrgb(SKY_HIGH[1]), high)
    bot = mix(hexrgb(SKY_LOW[2]), hexrgb(SKY_HIGH[2]), high)
    g = cairo.LinearGradient(0, 0, 0, H)
    g.add_color_stop_rgb(0, *top)
    g.add_color_stop_rgb(0.55, *mid)
    g.add_color_stop_rgb(1, *bot)
    cr.set_source(g)
    cr.paint()


def stars(cr, high, t):
    if high <= 0.05:
        return
    rnd = np.random.default_rng(7)
    for _ in range(40):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H * 0.75)
        r = rnd.uniform(2, 5)
        tw = 0.6 + 0.4 * math.sin(t * 3 + x)
        cr.arc(x, y, r, 0, 2 * math.pi)
        cr.set_source_rgba(1, 1, 1, high * tw * 0.9)
        cr.fill()


def cloud(cr, x, y, s, alpha=1.0):
    cr.save()
    cr.translate(x, y)
    cr.scale(s, s)
    cr.new_path()
    cr.move_to(-120, 40)
    cr.curve_to(-160, 40, -160, -10, -115, -8)
    cr.curve_to(-110, -60, -40, -70, -20, -30)
    cr.curve_to(0, -80, 90, -70, 85, -15)
    cr.curve_to(140, -20, 150, 40, 110, 40)
    cr.close_path()
    cr.set_source_rgba(1, 1, 1, alpha)
    cr.fill_preserve()
    cr.set_source_rgba(*INK, alpha)
    cr.set_line_width(5 / s)
    cr.stroke()
    cr.restore()


def hills(cr, drop):
    """Game hills, scaled from the 400x150 viewBox to the full width. drop moves them down (px)."""
    sx, sy = W / 400, 420 / 150
    oy = H - 420 + drop
    cr.save()
    cr.translate(0, oy)
    for path, fill in (
        ([(-10, 70), (60, 24, 150, 26, 230, 64), (280, 40, 350, 36, 410, 60)], "#f2b8a6"),
        ([(-10, 110), (80, 70, 160, 76, 240, 104), (300, 86, 370, 88, 410, 100)], "#e8998c"),
    ):
        cr.new_path()
        x0, y0 = path[0]
        cr.move_to(x0 * sx, y0 * sy)
        for c in path[1:]:
            cr.curve_to(*(v * (sx if i % 2 == 0 else sy) for i, v in enumerate(c)))
        cr.line_to(410 * sx, 170 * sy)
        cr.line_to(-10 * sx, 170 * sy)
        cr.close_path()
        cr.set_source_rgb(*hexrgb(fill))
        cr.fill_preserve()
        cr.set_source_rgb(*INK)
        cr.set_line_width(6)
        cr.stroke()
    cr.restore()


def balloon(cr, cx, cy, s, fill="#f6c9a8", air=1.0):
    """The game's hot-air balloon (viewBox 120x160 + basket), centred at its envelope."""
    cr.save()
    cr.translate(cx, cy)
    cr.scale(s, s)
    cr.translate(-60, -70)
    cr.set_line_join(cairo.LINE_JOIN_ROUND)
    cr.set_line_cap(cairo.LINE_CAP_ROUND)
    # envelope (slightly squashed when "air" drops)
    cr.save()
    cr.translate(60, 132)
    cr.scale(1, air)
    cr.translate(-60, -132)
    cr.new_path()
    cr.move_to(60, 8)
    cr.curve_to(98, 8, 114, 38, 110, 70)
    cr.curve_to(106, 104, 80, 124, 66, 132)
    cr.line_to(54, 132)
    cr.curve_to(40, 124, 14, 104, 10, 70)
    cr.curve_to(6, 38, 22, 8, 60, 8)
    cr.close_path()
    cr.set_source_rgb(*hexrgb(fill))
    cr.fill_preserve()
    cr.set_source_rgb(*INK)
    cr.set_line_width(3.2)
    cr.stroke()
    cr.new_path()
    cr.move_to(60, 10)
    cr.curve_to(44, 30, 40, 90, 56, 132)
    cr.move_to(60, 10)
    cr.curve_to(76, 30, 82, 90, 66, 132)
    cr.set_source_rgba(*INK, 0.35)
    cr.set_line_width(2)
    cr.stroke()
    cr.new_path()
    cr.move_to(26, 48)
    cr.curve_to(30, 34, 38, 24, 48, 20)
    cr.set_source_rgb(1, 1, 1)
    cr.set_line_width(5)
    cr.stroke()
    cr.restore()
    # ropes + basket
    cr.new_path()
    cr.move_to(54, 132)
    cr.line_to(48, 156)
    cr.move_to(66, 132)
    cr.line_to(72, 156)
    cr.set_source_rgb(*INK)
    cr.set_line_width(2.2)
    cr.stroke()
    cr.new_path()
    cr.move_to(43, 155)
    cr.line_to(77, 155)
    cr.line_to(73, 175)
    cr.line_to(47, 175)
    cr.close_path()
    cr.set_source_rgb(*hexrgb("#c99876"))
    cr.fill_preserve()
    cr.set_source_rgb(*INK)
    cr.set_line_width(2.6)
    cr.stroke()
    cr.restore()


def card(cr, cx, cy, w, h, alpha=1.0, fill=CREAM):
    rounded(cr, cx - w / 2, cy - h / 2, w, h, 56)
    cr.set_source_rgba(0.25, 0.2, 0.28, 0.12 * alpha)
    cr.save()
    cr.translate(0, 14)
    cr.fill()
    cr.restore()
    rounded(cr, cx - w / 2, cy - h / 2, w, h, 56)
    cr.set_source_rgba(*fill, alpha)
    cr.fill_preserve()
    cr.set_source_rgba(*INK, alpha)
    cr.set_line_width(6)
    cr.stroke()


def pill(cr, s, cx, cy, size, fill, alpha=1.0, color=INK, pad=38):
    w, e = text_size(cr, s, size)
    h = size * 1.45
    rounded(cr, cx - w / 2 - pad, cy - h / 2, w + pad * 2, h, h / 2)
    cr.set_source_rgba(*fill, alpha)
    cr.fill_preserve()
    cr.set_source_rgba(*INK, alpha)
    cr.set_line_width(5)
    cr.stroke()
    center_text(cr, s, cx, cy + size * 0.34, size, color, alpha)


def scaled(cr, cx, cy, k, fn):
    cr.save()
    cr.translate(cx, cy)
    cr.scale(k, k)
    cr.translate(-cx, -cy)
    fn()
    cr.restore()


# ---------- the clip ----------

def plan(data, prompt_idx, rare_word):
    ps = data["prompts"]
    p = ps[prompt_idx] if prompt_idx is not None else ps[1]
    common = p["answers"][0]
    rare = None
    if rare_word:
        rare = next((a for a in p["answers"] if a["w"].lower() == rare_word.lower()), None)
    if not rare:
        # the best-known answer that still reaches the top tiers: surprising, yet everyone gets it
        rare = next((a for a in p["answers"] if a["pts"] >= 80), p["answers"][-1])
    return p, common, rare


def frame(cr, t, day, p, common, rare, logo):
    # sky climbs during the rare reveal
    high = ease(prog(t, 7.0, 1.4)) * (1 - ease(prog(t, 10.0, 0.6)) * 0.85)
    sky(cr, high)
    stars(cr, high, t)
    cloud(cr, 170 + 30 * math.sin(t * 0.5), 1250 + 300 * high, 1.0, 1 - high * 0.6)
    cloud(cr, 930 - 22 * t, 420 + 400 * high, 0.75, 1 - high * 0.6)
    hills(cr, high * 700)

    # header pill
    a = ease(prog(t, 0.0, 0.4))
    pill(cr, f"DITOO · MISIÓN #{day}", W / 2, 300, 46, CREAM, a)

    # balloon: bobs, deflates a bit at the end of the countdown, launches on the rare answer
    launch = ease(prog(t, 6.9, 1.2))
    by = 1420 + 14 * math.sin(t * 2.4) - launch * 120
    squash = 1 - 0.12 * prog(t, 3.0, 1.0) * (1 - prog(t, 4.0, 0.1))
    if t < 10.0:
        balloon(cr, W / 2, by, 2.3, TIER_FILL[rare["tier"]] if t > 6.9 else "#f6c9a8", squash)

    # 1) the question
    qa = back(prog(t, 0.25, 0.55)) if t < 4.1 else 1 - ease(prog(t, 4.1, 0.3))
    if qa > 0.01:
        def q():
            lines = wrap(cr, p["text"], 104, 820)
            h = 150 + len(lines) * 118
            card(cr, W / 2, 730, 940, h + 40, clamp(qa))
            center_text(cr, "¿Qué dirías tú?", W / 2, 730 - (h + 40) / 2 + 92, 54, INK, 0.6 * clamp(qa))
            for i, ln in enumerate(lines):
                center_text(cr, ln, W / 2, 730 - (h + 40) / 2 + 210 + i * 118, 104, INK, clamp(qa))
        scaled(cr, W / 2, 730, 0.85 + 0.15 * qa, q)

    # 2) countdown under the card: a line that empties, the number below it
    if 1.0 <= t < 4.1:
        left = clamp(1 - (t - 1.0) / 3.0)
        n = max(1, math.ceil(3 * left))
        red = left < 0.34
        col = hexrgb("#e8738a") if red else INK
        x0, x1, y = 170, 910, 1100
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        cr.set_line_width(16)
        cr.set_source_rgba(*INK, 0.15)
        cr.move_to(x0, y)
        cr.line_to(x1, y)
        cr.stroke()
        cr.set_source_rgb(*col)
        cr.move_to(x0, y)
        cr.line_to(x0 + (x1 - x0) * left, y)
        cr.stroke()
        pulse = 1 + 0.18 * (1 - ((t - 1.0) % 1.0))
        scaled(cr, W / 2, 1190, pulse, lambda: center_text(cr, str(n), W / 2, 1220, 110, col))
        if red:  # warning glow on the edges, like the game
            g = cairo.LinearGradient(0, 0, 90, 0)
            g.add_color_stop_rgba(0, 0.91, 0.45, 0.54, 0.45)
            g.add_color_stop_rgba(1, 0.91, 0.45, 0.54, 0)
            cr.set_source(g)
            cr.rectangle(0, 0, 90, H)
            cr.fill()
            g = cairo.LinearGradient(W, 0, W - 90, 0)
            g.add_color_stop_rgba(0, 0.91, 0.45, 0.54, 0.45)
            g.add_color_stop_rgba(1, 0.91, 0.45, 0.54, 0)
            cr.set_source(g)
            cr.rectangle(W - 90, 0, 90, H)
            cr.fill()

    # 3) what almost everyone said
    ca = back(prog(t, 4.3, 0.5)) if t < 6.8 else 1 - ease(prog(t, 6.8, 0.3))
    if ca > 0.01 and t >= 4.3:
        def c():
            card(cr, W / 2, 730, 940, 560, clamp(ca))
            center_text(cr, "LO QUE DIJO CASI TODO EL MUNDO", W / 2, 560, 50, INK, 0.65 * clamp(ca))
            size = fit_word(cr, common["w"], 820)
            center_text(cr, f"“{common['w']}”", W / 2, 770, size, INK, clamp(ca))
            n = max(2, round(100 / max(common["p"], 1)))
            center_text(cr, f"1 de cada {n} jugadores", W / 2, 890, 58, INK, 0.75 * clamp(ca))
        scaled(cr, W / 2, 730, 0.85 + 0.15 * ca, c)

    # 4) what almost nobody said
    ra = back(prog(t, 7.1, 0.55)) if t < 10.0 else 1 - ease(prog(t, 10.0, 0.3))
    if ra > 0.01 and t >= 7.1:
        def r():
            card(cr, W / 2, 730, 940, 620, clamp(ra))
            center_text(cr, "LO QUE CASI NADIE DIJO", W / 2, 530, 50, INK, 0.65 * clamp(ra))
            size = fit_word(cr, rare["w"], 820)
            center_text(cr, f"“{rare['w']}”", W / 2, 740, size, INK, clamp(ra))
            pill(cr, TIER_NAME[rare["tier"]], W / 2, 900, 64, hexrgb(TIER_FILL[rare["tier"]]), clamp(ra))
        scaled(cr, W / 2, 730, 0.85 + 0.15 * ra, r)
        # sparkles around the card
        for k in range(8):
            ang = k / 8 * 2 * math.pi + t
            rr = 520 + 20 * math.sin(t * 4 + k)
            x, y = W / 2 + math.cos(ang) * rr, 640 + math.sin(ang) * rr * 0.62 + 90
            cr.set_source_rgba(*hexrgb("#f2b35b"), clamp(ra))
            star4(cr, x, y, 22)

    # 5) end card
    ea = back(prog(t, 10.25, 0.55))
    if t >= 10.25:
        def e():
            lw, lh = logo.get_width(), logo.get_height()
            cr.save()
            cr.translate(W / 2 - lw / 2, 560 - lh / 2)
            cr.set_source_surface(logo, 0, 0)
            cr.paint_with_alpha(clamp(ea))
            cr.restore()
            center_text(cr, "¿Y tú qué habrías dicho?", W / 2, 860, 76, INK, clamp(ea))
            pill(cr, "playditoo.com", W / 2, 1010, 78, hexrgb("#f4b6c2"), clamp(ea))
            center_text(cr, "Una misión nueva cada día · gratis", W / 2, 1150, 52, INK, 0.7 * clamp(ea))
        scaled(cr, W / 2, 800, 0.85 + 0.15 * ea, e)
        balloon(cr, W / 2 + 230, 1400 - 40 * ease(prog(t, 10.25, 2.5)) + 10 * math.sin(t * 2.4), 1.6, "#f4b6c2")
        balloon(cr, W / 2 - 230, 1440 - 60 * ease(prog(t, 10.4, 2.5)) + 10 * math.sin(t * 2.1 + 1), 1.4, "#f6c9a8")

    # fade in / out
    fade = max(1 - prog(t, 0, 0.25), prog(t, DUR - 0.25, 0.25))
    if fade > 0:
        cr.set_source_rgba(*hexrgb("#f7e4d8"), fade)
        cr.paint()


def star4(cr, x, y, r):
    cr.new_path()
    cr.move_to(x, y - r)
    cr.curve_to(x, y - r * 0.25, x + r * 0.25, y, x + r, y)
    cr.curve_to(x + r * 0.25, y, x, y + r * 0.25, x, y + r)
    cr.curve_to(x, y + r * 0.25, x - r * 0.25, y, x - r, y)
    cr.curve_to(x - r * 0.25, y, x, y - r * 0.25, x, y - r)
    cr.close_path()
    cr.fill()


# ---------- sound (same recipes as src/lib/sound.ts) ----------

SR = 44100


def tone(buf, at, f0, f1, dur, wave_="sine", vol=0.18, vib=0.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f0 * (max(20, f1) / f0) ** (t / dur)
    if vib:
        f = f + f0 * 0.04 * np.sin(2 * np.pi * vib * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    if wave_ == "sine":
        s = np.sin(ph)
    elif wave_ == "triangle":
        s = 2 / np.pi * np.arcsin(np.sin(ph))
    elif wave_ == "square":
        s = np.sign(np.sin(ph)) * 0.6
    else:
        s = 2 * ((ph / (2 * np.pi)) % 1) - 1
    att = min(0.03, dur / 4)
    env = np.where(t < att, (t / att), np.exp(-5 * (t - att) / max(dur - att, 1e-3)))
    seg = s * env * vol * 0.9
    i = int(at * SR)
    m = min(n, len(buf) - i)
    buf[i:i + m] += seg[:m]


def air(buf, at, f0, f1, dur, vol=0.12):
    n = int(dur * SR)
    rng = np.random.default_rng(int(at * 1000))
    noise = rng.uniform(-1, 1, n)
    # band-pass sweep approximated with a moving resonant filter
    out = np.zeros(n)
    y1 = y2 = 0.0
    for k in range(n):
        f = f0 * (f1 / f0) ** (k / n)
        w = 2 * math.pi * f / SR
        q = 1.4
        alpha = math.sin(w) / (2 * q)
        b0 = alpha
        a0 = 1 + alpha
        a1 = -2 * math.cos(w)
        a2 = 1 - alpha
        x = noise[k]
        y = (b0 * x - b0 * (noise[k - 2] if k >= 2 else 0) - a1 * y1 - a2 * y2) / a0
        y2, y1 = y1, y
        out[k] = y
    t = np.arange(n) / n
    env = np.where(t < 0.25, t / 0.25, np.exp(-4 * (t - 0.25) / 0.75))
    i = int(at * SR)
    m = min(n, len(buf) - i)
    buf[i:i + m] += (out * env * vol * 3)[:m]


def soundtrack(path, rare_tier):
    buf = np.zeros(int(DUR * SR))
    tone(buf, 0.3, 620, 380, 0.08, "sine", 0.14)  # pop in
    for k, left in enumerate((3, 2, 1)):  # ticks
        tone(buf, 1.0 + k, 880 + (5 - left) * 90, 860 + (5 - left) * 90, 0.06, "square", 0.05)
    tone(buf, 4.3, 392, 392, 0.22, "triangle", 0.09)  # common: short chime
    air(buf, 6.9, 300, 2400, 1.3, 0.1)  # launch
    tone(buf, 6.9, 260, 1100, 1.2, "triangle", 0.07)
    tone(buf, 7.05, 700, 900, 0.12, "triangle", 0.1)
    tone(buf, 7.18, 900, 760, 0.12, "triangle", 0.1)
    notes = {"tierra": [392], "nubes": [392, 494], "estratosfera": [392, 494, 587], "orbita": [392, 494, 587, 698],
             "luna": [392, 494, 587, 698, 784], "ditoo": [392, 494, 587, 784, 988, 1175]}[rare_tier]
    for k, f in enumerate(notes):
        tone(buf, 7.4 + k * 0.08, f, f, 0.22, "triangle", 0.09)
    for k, f in enumerate((523, 659, 784, 1047)):  # fanfare
        tone(buf, 10.3 + k * 0.12, f, f * 1.005, 0.35, "triangle", 0.1)
    buf = buf / max(1e-6, np.abs(buf).max()) * 0.8
    pcm = (buf * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def load_logo():
    png = "/tmp/ditoo-logo-video.png"
    cairosvg.svg2png(url=os.path.join(HERE, "logo.svg"), write_to=png, output_width=820)
    return cairo.ImageSurface.create_from_png(png)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("data")
    ap.add_argument("out")
    ap.add_argument("--prompt", type=int)
    ap.add_argument("--rare")
    ap.add_argument("--stills", help="comma-separated seconds: save PNG stills instead of a video")
    a = ap.parse_args()
    data = json.load(open(a.data))
    p, common, rare = plan(data, a.prompt, a.rare)
    logo = load_logo()
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    cr = cairo.Context(surf)
    cr.set_antialias(cairo.ANTIALIAS_BEST)

    if a.stills:
        for s in a.stills.split(","):
            frame(cr, float(s), data["day"], p, common, rare, logo)
            surf.write_to_png(f"{a.out}-{s}.png")
        return

    wav = a.out + ".wav"
    soundtrack(wav, rare["tier"])
    tmp = a.out + ".tmp.mp4"
    ff = subprocess.Popen([
        "ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-i", wav, "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", tmp,
    ], stdin=subprocess.PIPE)
    for k in range(int(DUR * FPS)):
        frame(cr, k / FPS, data["day"], p, common, rare, logo)
        surf.flush()
        ff.stdin.write(bytes(surf.get_data()))
    ff.stdin.close()
    if ff.wait() != 0:
        sys.exit("ffmpeg failed")
    os.replace(tmp, a.out)
    os.remove(wav)
    print(json.dumps({"out": a.out, "question": p["text"], "common": common["w"], "rare": rare["w"], "tier": rare["tier"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
