"""Daily photo carousel for the official account (like @krillion.daily):
slide 1 = cover "Ditoo del día · <date>", slides 2-8 = the real game screen of each question
with one rare answer on a sticker. Post caption: "¿Cuántos km subes sin esto?"

Usage:
  npx vite preview --port 4173 &             (the built site, on this computer)
  npx tsx scripts/video/export.ts <day> es > /tmp/day.json
  python3 scripts/video/daily_carousel.py /tmp/day.json out_dir "18 de diciembre" [fandom|marca]
"""
import json
import math
import os
import sys

import cairocffi as cairo
import cairosvg
from playwright.sync_api import sync_playwright

data = json.load(open(sys.argv[1]))
out = sys.argv[2]
date = sys.argv[3]
# "fandom": raw game screens with flat yellow labels (like @krillion.daily); "marca": drawn cover
STYLE = sys.argv[4] if len(sys.argv) > 4 else "fandom"
os.makedirs(out, exist_ok=True)
W, H = 1080, 1920
INK = (0x3F / 255, 0x33 / 255, 0x47 / 255)
HERE = os.path.dirname(os.path.abspath(__file__))


def pick(p):
    """A rare answer that people still recognise: the most common one among the top tiers."""
    return next((a for a in p["answers"] if a["pts"] >= 80), p["answers"][-1])


def common(p):
    return p["answers"][0]


# 1) real screenshots of each question, phone-sized, rendered at 1080x1920
shots = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page(viewport={"width": 432, "height": 768}, device_scale_factor=2.5, locale="es-ES")
    pg.goto(f"http://localhost:4173/?dia={data['day']}")
    pg.evaluate("localStorage.clear(); localStorage.setItem('ditoo:notice','1')")
    pg.goto(f"http://localhost:4173/?dia={data['day']}")
    pg.wait_for_timeout(1500)
    for label in ("Vale", "OK"):
        btn = pg.get_by_role("button", name=label, exact=True)
        if btn.count() and btn.first.is_visible():
            btn.first.click()
    pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(out, "_home.png"))
    pg.get_by_role("button", name="DESPEGAR").first.click()
    for k, p in enumerate(data["prompts"]):
        pg.wait_for_selector("#resp", state="visible", timeout=20000)
        pg.wait_for_timeout(900)
        path = os.path.join(out, f"_shot{k + 1}.png")
        pg.screenshot(path=path)
        shots.append(path)
        pg.click("#resp")
        pg.keyboard.type(common(p)["w"])
        pg.keyboard.press("Enter")
        pg.wait_for_timeout(3400)
        nxt = pg.get_by_role("button", name="SEGUIR ▲")
        if nxt.count() and nxt.first.is_visible():
            nxt.first.click()
    b.close()


def rounded(cr, x, y, w, h, r):
    cr.new_sub_path()
    cr.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    cr.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    cr.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    cr.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    cr.close_path()


def sticker(cr, s, cx, cy, size=84, fill=(0.98, 0.85, 0.45), tilt=-0.04):
    cr.save()
    cr.translate(cx, cy)
    cr.rotate(tilt)
    cr.select_font_face("Patrick Hand")
    cr.set_font_size(size)
    w = cr.text_extents(s)[4]
    h = size * 1.5
    rounded(cr, -w / 2 - 44, -h / 2 + 10, w + 88, h, 26)  # shadow
    cr.set_source_rgba(*INK, 0.9)
    cr.fill()
    rounded(cr, -w / 2 - 44, -h / 2, w + 88, h, 26)
    cr.set_source_rgb(*fill)
    cr.fill_preserve()
    cr.set_source_rgb(*INK)
    cr.set_line_width(6)
    cr.stroke()
    cr.move_to(-w / 2, size * 0.34)
    cr.set_source_rgb(*INK)
    cr.show_text(s)
    cr.restore()


def label(cr, s, cx, cy, size=78):
    """TikTok's native yellow text label (exactly the @krillion.daily look): yellow box, dark bold text."""
    cr.select_font_face("Inter", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    cr.set_font_size(size)
    w = cr.text_extents(s)[4]
    h = size * 1.5
    rounded(cr, cx - w / 2 - 30, cy - h / 2, w + 60, h, 18)
    cr.set_source_rgb(0.98, 0.84, 0.30)
    cr.fill()
    cr.move_to(cx - w / 2, cy + size * 0.36)
    cr.set_source_rgb(0.11, 0.09, 0.12)
    cr.show_text(s)


def fandom_cover():
    """Like @krillion.daily: the game's mascot big on the game's sky, a yellow label on top and the date below."""
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    cr = cairo.Context(surf)
    g = cairo.LinearGradient(0, 0, 0, H)
    for t, c in ((0, (0.75, 0.88, 1.0)), (0.55, (0.85, 0.80, 0.96)), (1, (0.97, 0.86, 0.90))):
        g.add_color_stop_rgb(t, *c)
    cr.set_source(g)
    cr.paint()
    # clouds
    for cx, cy, sc in ((170, 300, 1.2), (900, 520, 0.9), (120, 1350, 1.0), (930, 1560, 1.3), (520, 1780, 0.8)):
        cr.save(); cr.translate(cx, cy); cr.scale(sc, sc)
        for dx, dy, r in ((-60, 10, 42), (0, -14, 58), (62, 8, 44)):
            cr.arc(dx, dy, r, 0, 6.2832)
            cr.new_sub_path()
        cr.set_source_rgb(1, 1, 1); cr.fill_preserve()
        cr.restore()
        cr.new_path()
    ball = "/tmp/_carousel_balloon.png"
    cairosvg.svg2png(url=os.path.join(HERE, "balloon.svg"), write_to=ball, output_width=820)
    B = cairo.ImageSurface.create_from_png(ball)
    cr.set_source_surface(B, (W - B.get_width()) / 2, (H - B.get_height()) / 2 + 20)
    cr.paint()
    label(cr, "Ditoo del día", W / 2, 300, 96)
    if date:
        label(cr, date, W / 2, 1640, 92)
    surf.write_to_png(os.path.join(out, "01_portada.png"))
    if os.path.exists(os.path.join(out, "_home.png")):
        os.remove(os.path.join(out, "_home.png"))


# 2) cover
def brand_cover():
  surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
  cr = cairo.Context(surf)
  g = cairo.LinearGradient(0, 0, 0, H)
  for t, c in ((0, (0.84, 0.77, 0.90)), (0.55, (0.93, 0.78, 0.84)), (1, (0.97, 0.89, 0.85))):
      g.add_color_stop_rgb(t, *c)
  cr.set_source(g)
  cr.paint()
  logo = "/tmp/_carousel_logo.png"
  cairosvg.svg2png(url=os.path.join(HERE, "logo.svg"), write_to=logo, output_width=760)
  L = cairo.ImageSurface.create_from_png(logo)
  cr.set_source_surface(L, (W - L.get_width()) / 2, 620 - L.get_height() / 2)
  cr.paint()
  sticker(cr, "Ditoo del día", W / 2, 360, 92, (0.98, 0.85, 0.45), -0.03)
  sticker(cr, date, W / 2, 1060, 84, (1, 0.98, 0.96), 0.03)
  cr.select_font_face("Patrick Hand")
  cr.set_font_size(58)
  s = "¿Cuántos km subes sin estas?"
  cr.move_to((W - cr.text_extents(s)[4]) / 2, 1330)
  cr.set_source_rgb(*INK)
  cr.show_text(s)
  cr.set_font_size(52)
  s = "playditoo.com"
  cr.move_to((W - cr.text_extents(s)[4]) / 2, 1430)
  cr.set_source_rgba(*INK, 0.7)
  cr.show_text(s)
  surf.write_to_png(os.path.join(out, "01_portada.png"))


fandom_cover() if STYLE == 'fandom' else brand_cover()

# 3) question slides with the sticker
for k, (shot, p) in enumerate(zip(shots, data["prompts"])):
    img = cairo.ImageSurface.create_from_png(shot)
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    cr = cairo.Context(surf)
    cr.scale(W / img.get_width(), H / img.get_height())
    cr.set_source_surface(img, 0, 0)
    cr.paint()
    cr = cairo.Context(surf)
    if STYLE == "fandom":
        label(cr, pick(p)["w"], W / 2, 1000, 84)
    else:
        sticker(cr, pick(p)["w"], W / 2, 1000, 96, (0.98, 0.85, 0.45), -0.04 if k % 2 else 0.04)
    surf.write_to_png(os.path.join(out, f"{k + 2:02d}_pregunta{k + 1}.png"))
    os.remove(shot)

json.dump({"caption": "¿Cuántos km subes sin esto? 🎈 Juega gratis en playditoo.com #ditoo #juegodiario #fyp",
           "answers": [pick(p)["w"] for p in data["prompts"]]}, open(os.path.join(out, "texto.json"), "w"), ensure_ascii=False, indent=1)
print("ok")
