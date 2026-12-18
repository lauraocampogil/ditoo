"""Puts a recorded game (play.webm) inside a drawn laptop, vertical 1080x1920, with typing sounds.

Usage: python3 scripts/video/laptop_clip.py rec_dir out.mp4 "Top caption" [speed]
"""
import json
import math
import os
import subprocess
import sys
import wave

import cairocffi as cairo
import numpy as np

rec, out, caption = sys.argv[1], sys.argv[2], sys.argv[3]
speed = float(sys.argv[4]) if len(sys.argv) > 4 else 1.5
W, H = 1080, 1920
INK = (0x3F / 255, 0x33 / 255, 0x47 / 255)
SX, SY, SW, SH = 60, 640, 960, 600  # screen area (16:10)
TRIM = 2.0  # seconds cut from the start (page loading)


def rounded(cr, x, y, w, h, r):
    cr.new_sub_path()
    cr.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    cr.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    cr.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    cr.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    cr.close_path()


def text(cr, s, cx, y, size, alpha=1.0):
    cr.select_font_face("Patrick Hand")
    cr.set_font_size(size)
    w = cr.text_extents(s)[4]
    cr.move_to(cx - w / 2, y)
    cr.set_source_rgba(*INK, alpha)
    cr.show_text(s)


def wrap(cr, s, size, maxw):
    cr.select_font_face("Patrick Hand")
    cr.set_font_size(size)
    lines, cur = [], ""
    for w in s.split():
        nxt = (cur + " " + w).strip()
        if cr.text_extents(nxt)[4] <= maxw or not cur:
            cur = nxt
        else:
            lines.append(cur)
            cur = w
    return lines + ([cur] if cur else [])


# ---- frame (drawn once)
surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
cr = cairo.Context(surf)
g = cairo.LinearGradient(0, 0, 0, H)
g.add_color_stop_rgb(0, 0.84, 0.77, 0.90)
g.add_color_stop_rgb(0.6, 0.97, 0.89, 0.85)
g.add_color_stop_rgb(1, 0.95, 0.80, 0.74)
cr.set_source(g)
cr.paint()
# caption
for i, ln in enumerate(wrap(cr, caption, 88, 940)):
    text(cr, ln, W / 2, 330 + i * 100, 88)
# laptop lid (bezel) and base
rounded(cr, SX - 28, SY - 28, SW + 56, SH + 56, 34)
cr.set_source_rgb(0.17, 0.16, 0.2)
cr.fill()
cr.arc(W / 2, SY - 14, 5, 0, 2 * math.pi)
cr.set_source_rgb(0.35, 0.34, 0.4)
cr.fill()
cr.new_path()
cr.move_to(SX - 80, SY + SH + 28)
cr.line_to(SX + SW + 80, SY + SH + 28)
cr.line_to(SX + SW + 40, SY + SH + 74)
cr.line_to(SX - 40, SY + SH + 74)
cr.close_path()
cr.set_source_rgb(0.78, 0.78, 0.82)
cr.fill_preserve()
cr.set_source_rgb(0.55, 0.55, 0.6)
cr.set_line_width(3)
cr.stroke()
rounded(cr, W / 2 - 90, SY + SH + 28, 180, 14, 7)
cr.set_source_rgb(0.62, 0.62, 0.67)
cr.fill()
# footer
rounded(cr, W / 2 - 260, 1520, 520, 110, 55)
cr.set_source_rgb(0.96, 0.71, 0.76)
cr.fill_preserve()
cr.set_source_rgb(*INK)
cr.set_line_width(6)
cr.stroke()
text(cr, "playditoo.com", W / 2, 1596, 76)
text(cr, "gratis · una misión nueva cada día", W / 2, 1720, 50, 0.7)
frame_png = os.path.join(rec, "frame.png")
surf.write_to_png(frame_png)

# ---- typing sounds (mechanical-ish clicks) at the recorded key times
SR = 44100
dur_src = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", os.path.join(rec, "play.webm")]))
dur = (dur_src - TRIM) / speed
buf = np.zeros(int(dur * SR) + SR)
rng = np.random.default_rng(3)
for k in json.load(open(os.path.join(rec, "keys.json")))["keys"]:
    t = (k - TRIM) / speed
    if t < 0:
        continue
    n = int(0.045 * SR)
    noise = rng.uniform(-1, 1, n) * np.exp(-np.arange(n) / (0.006 * SR))
    tone = np.sin(2 * np.pi * rng.uniform(1800, 2600) * np.arange(n) / SR) * np.exp(-np.arange(n) / (0.004 * SR))
    i = int(t * SR)
    buf[i:i + n] += (noise * 0.5 + tone * 0.3)[: len(buf) - i]
buf = buf / max(1e-6, np.abs(buf).max()) * 0.6
wav = os.path.join(rec, "keys.wav")
with wave.open(wav, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((buf * 32767).astype(np.int16).tobytes())

tmp = out + ".tmp.mp4"
vf = (f"[1:v]trim=start={TRIM},setpts=(PTS-STARTPTS)/{speed},fps=30,scale={SW}:{SH}:flags=lanczos[s];"
      f"[0:v][s]overlay={SX}:{SY}:shortest=1,format=yuv420p[v]")
subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-framerate", "30", "-i", frame_png, "-i", os.path.join(rec, "play.webm"), "-i", wav,
                       "-filter_complex", vf, "-map", "[v]", "-map", "2:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
                       "-c:a", "aac", "-b:a", "128k", "-t", f"{dur:.2f}", "-movflags", "+faststart", tmp])
os.replace(tmp, out)
print(out, round(dur, 1), "s")
