"""Renders one Ditoo TikTok post (photo carousel, 1080x1920) from the REAL game.
No drawn phones: every game image is the real screen, full-bleed, the way it looks on a phone.

  python3 tools/social/render.py <template> '<fields json>' <out_dir>   (needs `npx vite preview --port 4173` running)

templates: respuestas {day} · reto {day, q} · como {} · lista {}
Writes 01.png, 02.png… in out_dir and prints their paths as JSON.
"""
import base64
import json
import os
import subprocess
import sys

from playwright.sync_api import sync_playwright

TEMPLATE, FIELDS, OUT = sys.argv[1], json.loads(sys.argv[2] or "{}"), sys.argv[3]
BASE = os.environ.get("DITOO_URL", "http://localhost:4173")
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FONTS = os.path.join(ROOT, "tools", "social", "fonts")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
W, H = 1080, 1920
os.makedirs(OUT, exist_ok=True)


def b64(path, mime):
    return f"data:{mime};base64," + base64.b64encode(open(path, "rb").read()).decode()


def font(name, file, weight):
    mime = "font/otf" if file.endswith(".otf") else "font/ttf"
    return f"@font-face{{font-family:'{name}';src:url({b64(os.path.join(FONTS, file), mime)});font-weight:{weight}}}"


CSS = (
    font("PH", "PatrickHand.ttf", 400)
    + font("In", "Inter-Medium.otf", 500)
    + font("In", "Inter-Bold.otf", 700)
    + font("In", "Inter-ExtraBold.otf", 800)
    + """
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;font-family:In,sans-serif;color:#3f3347;position:relative}
.sky{position:absolute;inset:0;background:linear-gradient(180deg,#d6c4e6 0%,#eec7d6 55%,#f8e3d9 100%)}
.cream{position:absolute;inset:0;background:#f6f0e6}
.full{position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover}
.tt{position:absolute;left:50px;right:50px;text-align:center;font-weight:800;color:#fff;line-height:1.12;
  -webkit-text-stroke:16px #1d1720;paint-order:stroke fill}
.chip{display:inline-flex;align-items:center;gap:26px;padding:30px 48px;border-radius:40px;font:400 76px PH;margin:22px 0;
  box-shadow:0 12px 0 rgba(63,51,71,.14)}
.pts{font:800 50px In}
.pill{display:inline-block;background:#3f3347;color:#fff;font:800 62px In;padding:32px 64px;border-radius:999px}
.num{display:inline-flex;align-items:center;justify-content:center;width:120px;height:120px;border-radius:28px;color:#fff;font:800 74px In}
"""
)


def export(day):
    r = subprocess.run(["npx", "tsx", "scripts/video/export.ts", str(day), "es"], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(r.stdout.strip().splitlines()[-1])


def open_day(pg, day):
    pg.goto(f"{BASE}/?dia={day}")
    pg.evaluate("localStorage.clear(); localStorage.setItem('ditoo:notice','1')")
    pg.goto(f"{BASE}/?dia={day}")
    pg.wait_for_timeout(1500)
    for label in ("Vale", "OK"):
        b = pg.get_by_role("button", name=label, exact=True)
        if b.count() and b.first.is_visible():
            b.first.click()
    pg.wait_for_timeout(500)


def answer(pg, word):
    pg.click("#resp")
    pg.keyboard.type(word, delay=45)
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(3400)


def next_q(pg):
    b = pg.get_by_role("button", name="SEGUIR ▲")
    if b.count() and b.first.is_visible():
        b.first.click()


def shot(pg, name):
    path = os.path.join(OUT, name)
    pg.screenshot(path=path)
    return path


def slides(pg, bodies):
    paths = []
    for k, body in enumerate(bodies):
        pg.set_content(f"<html><head><style>{CSS}</style></head><body>{body}</body></html>")
        pg.wait_for_timeout(300)
        p = os.path.join(OUT, f"{k + 1:02d}.png")
        pg.screenshot(path=p)
        paths.append(p)
    return paths


def img(path):
    return f'<img class="full" src="{b64(path, "image/png")}">'


def respuestas():
    data = export(FIELDS["day"])
    tmp = os.path.join(OUT, "_day.json")
    json.dump(data, open(tmp, "w"), ensure_ascii=False)
    subprocess.run([sys.executable, os.path.join(ROOT, "scripts/video/daily_carousel.py"), tmp, OUT, "", "fandom"], cwd=ROOT, check=True)
    os.remove(tmp)
    for f in ("texto.json",):
        if os.path.exists(os.path.join(OUT, f)):
            os.remove(os.path.join(OUT, f))
    return sorted(os.path.join(OUT, f) for f in os.listdir(OUT) if f.endswith(".png") and not f.startswith("_"))


def tiers(answers):
    """Real answers of one question, split the way the game scores them."""
    common = [a for a in answers if a["pts"] < 40][:2]
    mid = [a for a in answers if 50 <= a["pts"] < 90][:2]
    rare = sorted([a for a in answers if a["pts"] >= 90], key=lambda a: -a["p"])[:2]
    return common, mid, rare


def reto(phone, pg):
    data = export(FIELDS["day"])
    q = FIELDS.get("q", 0) % len(data["prompts"])
    # the question with the most spread of answers works best; keep q unless it has no rare ones
    order = [q] + [i for i in range(len(data["prompts"])) if i != q]
    q = next(i for i in order if all(tiers(data["prompts"][i]["answers"])))
    p = data["prompts"][q]
    open_day(phone, FIELDS["day"])
    phone.get_by_role("button", name="DESPEGAR").first.click()
    for k in range(q):
        phone.wait_for_selector("#resp", state="visible", timeout=20000)
        phone.wait_for_timeout(700)
        answer(phone, data["prompts"][k]["answers"][0]["w"])
        next_q(phone)
    phone.wait_for_selector("#resp", state="visible", timeout=20000)
    phone.wait_for_timeout(1200)
    cover = shot(phone, "_q.png")
    common, mid, rare = tiers(p["answers"])
    q_text = p["text"]

    def tier(title, sub, words, bg):
        chips = "".join(f'<div class="chip" style="background:{bg}">{a["w"]}<span class="pts">+{a["pts"]}</span></div><br>' for a in words)
        return f"""<div class="sky"></div>
<div style="position:absolute;left:60px;right:60px;top:200px;text-align:center;font:400 60px PH;opacity:.75">{q_text}</div>
<div class="tt" style="top:420px;font-size:100px">{title}</div>
<div style="position:absolute;left:0;right:0;top:{560 + 115 * title.count('<br>')}px;text-align:center;font:700 46px In;opacity:.75">{sub}</div>
<div style="position:absolute;left:0;right:0;top:{760 + 115 * title.count('<br>')}px;text-align:center">{chips}</div>"""

    return slides(pg, [
        img(cover) + '<div class="tt" style="top:880px;font-size:92px">a que no sacas<br>un DITOO 🎈</div>',
        tier("lo que dice<br>todo el mundo 😴", "casi no subes", common, "#fff"),
        tier("ya vas bien ☁️", "poca gente lo dice", mid, "#fff3c4"),
        tier("DITOO 🎈", "casi nadie lo piensa", rare, "#e9d8ff"),
        """<div class="sky"></div>
<div class="tt" style="top:640px;font-size:112px">¿tú qué habrías<br>dicho? 👇</div>
<div style="position:absolute;left:0;right:0;top:1060px;text-align:center"><span class="pill">playditoo.com</span></div>
<div style="position:absolute;left:0;right:0;top:1230px;text-align:center;font:700 46px In;opacity:.75">7 preguntas nuevas cada día · gratis</div>""",
    ])


def como(phone, pg):
    data = export(FIELDS.get("day", 2))
    open_day(phone, FIELDS.get("day", 2))
    home = shot(phone, "_home.png")
    phone.get_by_role("button", name="DESPEGAR").first.click()
    phone.wait_for_selector("#resp", state="visible", timeout=20000)
    phone.wait_for_timeout(900)
    mid = next((a for a in data["prompts"][0]["answers"] if 55 <= a["pts"] < 90), data["prompts"][0]["answers"][0])
    phone.click("#resp")
    phone.keyboard.type(mid["w"], delay=60)
    phone.wait_for_timeout(300)
    ask = shot(phone, "_ask.png")
    phone.keyboard.press("Enter")
    phone.wait_for_timeout(2600)
    result = shot(phone, "_result.png")
    return slides(pg, [
        img(home) + '<div class="tt" style="top:900px;font-size:80px">el juego diario donde<br>lo obvio no vale 🎈</div>',
        img(ask) + '<div class="tt" style="top:900px;font-size:76px">1. te sale una pregunta,<br>tienes 25 segundos</div>',
        img(result) + '<div class="tt" style="top:900px;font-size:76px">2. cuanto más rara tu<br>respuesta, más subes</div>',
        """<div class="sky"></div>
<div class="tt" style="top:560px;font-size:80px">3. 7 preguntas al día,<br>las mismas para todos</div>
<div class="tt" style="top:860px;font-size:68px">y luego compara<br>con tus amigos 👀</div>
<div style="position:absolute;left:0;right:0;top:1240px;text-align:center"><span class="pill">playditoo.com</span></div>""",
    ])


def card(n, color, name, url, desc, visual):
    return f"""<div class="cream"></div>
<div style="position:absolute;left:100px;top:220px;right:100px">
  <div style="display:flex;align-items:center;gap:36px"><span class="num" style="background:{color}">{n}</span>
  <span style="font:800 104px/1 In;letter-spacing:-2px">{name}</span></div>
  <div style="font:700 36px In;letter-spacing:5px;text-transform:uppercase;margin-top:18px;color:{color}">{url}</div>
  <div style="font:500 50px/1.3 In;margin-top:44px">{desc}</div>
</div>
<div style="position:absolute;left:0;right:0;top:860px;bottom:0;display:flex;justify-content:center">{visual}</div>"""


def lista(phone, pg):
    open_day(phone, FIELDS.get("day", 2))
    phone.get_by_role("button", name="DESPEGAR").first.click()
    phone.wait_for_selector("#resp", state="visible", timeout=20000)
    phone.wait_for_timeout(1200)
    ask = shot(phone, "_ask.png")
    t = lambda w, c: "".join(
        f'<span style="display:inline-flex;width:150px;height:150px;margin:8px;align-items:center;justify-content:center;'
        f'background:{ {"g": "#6aaa64", "y": "#c9b458", "x": "#787c7e"}[k] };color:#fff;font:800 86px In">{ch}</span>'
        for ch, k in zip(w, c))
    # Ditoo's real screen, cropped to the question (no phone drawn around it)
    ditoo = (f'<div style="width:880px;height:900px;border-radius:44px;overflow:hidden;box-shadow:0 30px 60px rgba(63,51,71,.25)">'
             f'<img src="{b64(ask, "image/png")}" style="width:880px;display:block"></div>')
    return slides(pg, [
        img(ask) + '<div class="tt" style="top:880px;font-size:88px">juegos diarios que<br>sí merecen la pena 🎯</div>',
        card(1, "#6aaa64", "Wordle", "wordle.danielfrg.com", "El clásico, en español. Una palabra de 5 letras y 6 intentos.",
             f'<div style="text-align:center;margin-top:40px">{t("TECLA", "xyxgg")}<br>{t("PERLA", "xgxgg")}<br>{t("BELLA", "ggggg")}</div>'),
        card(2, "#4a90d9", "Worldle", "worldle.teuteuf.fr", "Te enseñan la silueta de un país y tienes que adivinar cuál es.",
             '<div style="margin-top:20px;font-size:520px;line-height:1">🌍</div>'),
        card(3, "#e86aa6", "Ditoo", "playditoo.com", "7 preguntas y 25 segundos. Cuanto más rara tu respuesta, más subes. 🎈", ditoo),
        card(4, "#2f6f8f", "Krillion", "en inglés", "El que empezó lo de las respuestas raras. Si dominas el inglés, pruébalo.",
             '<div style="margin-top:20px;font-size:480px;line-height:1">🐟</div>'),
    ])


def main():
    if TEMPLATE == "respuestas":
        out = respuestas()
    else:
        with sync_playwright() as pw:
            b = pw.chromium.launch(executable_path=CHROME)
            phone = b.new_page(viewport={"width": 432, "height": 768}, device_scale_factor=2.5, locale="es-ES")
            pg = b.new_page(viewport={"width": W, "height": H})
            out = {"reto": reto, "como": como, "lista": lista}[TEMPLATE](phone, pg)
            b.close()
    for f in os.listdir(OUT):
        if f.startswith("_"):
            os.remove(os.path.join(OUT, f))
    print(json.dumps(out))


main()
