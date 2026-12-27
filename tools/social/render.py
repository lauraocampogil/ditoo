"""Renders one Ditoo TikTok post (photo carousel, 1080x1920) from the REAL game.
No drawn phones: every game image is the real screen, full-bleed, the way it looks on a phone.

  python3 tools/social/render.py <template> '<fields json>' <out_dir>   (needs `npx vite preview --port 4173` running)

templates:
  @ditoo.diario (like krillion daily): respuestas {day}
  @playditoo (like dartle.net):        reto {day, q} · como {} · lista {} · partida {day, hook} (video) · clip {file, text} (Laura's photo/video)
  @mar.juega (like top5webgame):       top5 {theme}
Writes 01.png, 02.png… (or video.mp4) in out_dir and prints their paths as JSON.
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
    + "@font-face{font-family:'Mono';src:url(" + b64(os.path.join(FONTS, "jetbrains-mono-latin-500-normal.woff2"), "font/woff2") + ");font-weight:500}"
    + "@font-face{font-family:'Mono';src:url(" + b64(os.path.join(FONTS, "jetbrains-mono-latin-700-normal.woff2"), "font/woff2") + ");font-weight:700}"
    + """
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;font-family:In,sans-serif;color:#3f3347;position:relative}
.sky{position:absolute;inset:0;background:linear-gradient(180deg,#d6c4e6 0%,#eec7d6 55%,#f8e3d9 100%)}
.cream{position:absolute;inset:0;background:#f6f0e6}
.full{position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover}
.tt{position:absolute;left:50px;right:50px;text-align:center;font-weight:800;color:#fff;line-height:1.12;
  -webkit-text-stroke:16px #1d1720;paint-order:stroke fill}
.cap{position:absolute;left:60px;right:60px;text-align:center;line-height:1.5}
.cap span{background:#fff;color:#2e2433;font:800 var(--s,70px)/1.32 In;padding:6px 26px;border-radius:22px;
  -webkit-box-decoration-break:clone;box-decoration-break:clone;box-shadow:0 8px 0 rgba(46,36,51,.12)}
.lilac{position:absolute;inset:0;background:#efe7f7}
.ink{position:absolute;inset:0;background:#2e2433}
.lab{font:700 34px Mono,monospace;letter-spacing:6px;text-transform:uppercase;color:#e8609f}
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


def cap(text, top, size=70):
    """TikTok-style caption: white blocks behind the words (@playditoo's look)."""
    return f'<div class="cap" style="top:{top}px;--s:{size}px"><span>{text}</span></div>'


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
    import datetime
    meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
    d = datetime.date(2026, 12, 16) + datetime.timedelta(days=FIELDS["day"] - 1)  # mission 1 = 16 Dec 2026 (LAUNCH)
    fecha = f"{d.day} de {meses[d.month - 1]}"
    subprocess.run([sys.executable, os.path.join(ROOT, "scripts/video/daily_carousel.py"), tmp, OUT, fecha, "fandom"], cwd=ROOT, check=True)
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

    def tier(k, title, sub, words):
        rows = "".join(
            f'<div style="display:flex;justify-content:space-between;align-items:center;background:#fff;border-radius:34px;padding:34px 44px;margin-bottom:26px">'
            f'<span style="font:400 78px PH">{a["w"]}</span><span style="font:800 54px In;color:#e8609f">+{a["pts"]}</span></div>' for a in words)
        dots = "".join(f'<span style="display:inline-block;width:{90 if i == k else 26}px;height:26px;border-radius:13px;margin-right:12px;background:{"#e8609f" if i == k else "#d9cbe8"}"></span>' for i in range(3))
        return f"""<div class="lilac"></div>
<div style="position:absolute;left:90px;right:90px;top:360px">
 <div class="lab">RETO · DITOO #{FIELDS["day"]}</div>
 <div style="font:400 64px/1.15 PH;margin-top:26px;color:#6b5a78">{q_text}</div>
 <div style="font:800 150px/0.95 In;letter-spacing:-6px;margin-top:70px;color:#2e2433">{title}</div>
 <div style="font:700 46px In;color:#8d7c9b;margin-top:22px">{sub}</div>
 <div style="margin-top:80px">{rows}</div>
</div>
<div style="position:absolute;left:90px;bottom:150px">{dots}</div>"""

    return slides(pg, [
        img(cover) + cap("a que no sacas<br>un DITOO 🎈", 880, 76),
        tier(0, "lo típico.", "lo dice casi todo el mundo", common),
        tier(1, "bien.", "poca gente lo piensa", mid),
        tier(2, "DITOO.", "casi nadie lo dice 🎈", rare),
        """<div class="ink"></div>
<div style="position:absolute;left:90px;right:90px;top:640px">
 <div class="lab">TU TURNO</div>
 <div style="font:800 150px/0.95 In;letter-spacing:-6px;margin-top:40px;color:#fff6ee">¿tú qué habrías dicho?</div>
 <div style="margin-top:80px"><span style="display:inline-block;background:#e8609f;color:#fff;font:800 58px In;padding:30px 60px;border-radius:999px">playditoo.com</span></div>
 <div style="font:500 40px Mono,monospace;color:#bcaecb;margin-top:40px">7 preguntas nuevas cada día</div>
</div>""",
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
        img(home) + cap("el juego diario donde<br>lo obvio no vale 🎈", 900, 70),
        img(ask) + cap("1 · una pregunta,<br>25 segundos", 900, 70),
        img(result) + cap("2 · cuanto más rara<br>tu respuesta, más subes", 900, 66),
        """<div class="ink"></div>
<div style="position:absolute;left:90px;right:90px;top:560px">
 <div class="lab">3 · CADA DÍA</div>
 <div style="font:800 140px/0.95 In;letter-spacing:-6px;margin-top:40px;color:#fff6ee">7 preguntas. las mismas para todos.</div>
 <div style="font:700 50px In;color:#bcaecb;margin-top:40px">y luego comparas con tus amigos 👀</div>
 <div style="margin-top:80px"><span style="display:inline-block;background:#e8609f;color:#fff;font:800 58px In;padding:30px 60px;border-radius:999px">playditoo.com</span></div>
</div>""",
    ])


def card(n, color, name, url, desc, visual):
    return f"""<div class="lilac"></div>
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
        img(ask) + cap("juegos diarios que<br>sí merecen la pena 🎯", 880, 74),
        card(1, "#6aaa64", "Wordle", "wordle.danielfrg.com", "El clásico, en español. Una palabra de 5 letras y 6 intentos.",
             f'<div style="text-align:center;margin-top:40px">{t("TECLA", "xyxgg")}<br>{t("PERLA", "xgxgg")}<br>{t("BELLA", "ggggg")}</div>'),
        card(2, "#4a90d9", "Worldle", "worldle.teuteuf.fr", "Te enseñan la silueta de un país y tienes que adivinar cuál es.",
             '<div style="margin-top:20px;font-size:520px;line-height:1">🌍</div>'),
        card(3, "#e86aa6", "Ditoo", "playditoo.com", "7 preguntas y 25 segundos. Cuanto más rara tu respuesta, más subes. 🎈", ditoo),
        card(4, "#2f6f8f", "Krillion", "en inglés", "El que empezó lo de las respuestas raras. Si dominas el inglés, pruébalo.",
             '<div style="margin-top:20px;font-size:480px;line-height:1">🐟</div>'),
    ])


# ---------------- @mar.juega · like @top5webgame ----------------
GAMES = {
    "ditoo": dict(name="Ditoo", url="playditoo.com", color="#e86aa6", desc="Di lo que nadie más diría: cuanto más rara tu respuesta, más sube tu globo.", pills=["GRATIS", "~3 MIN", "EN ESPAÑOL"]),
    "wordle": dict(name="Wordle", url="wordle.danielfrg.com", color="#6aaa64", desc="El clásico en español: una palabra de 5 letras en 6 intentos.", pills=["GRATIS", "~3 MIN", "EN ESPAÑOL"]),
    "worldle": dict(name="Worldle", url="worldle.teuteuf.fr", color="#4a90d9", desc="Te enseñan la silueta de un país y tienes que adivinar cuál es.", pills=["GRATIS", "~2 MIN"]),
    "krillion": dict(name="Krillion", url="krillion.io", color="#2f6f8f", desc="Respuestas raras para bajar más hondo. El que empezó todo esto.", pills=["GRATIS", "~3 MIN", "EN INGLÉS"]),
    "framed": dict(name="Framed", url="framed.wtf", color="#c0392b", desc="Adivina la película con un fotograma. Cada fallo, otro fotograma.", pills=["GRATIS", "~2 MIN"]),
    "globle": dict(name="Globle", url="globle-game.com", color="#16a085", desc="Adivina el país misterioso: el mapa te dice si estás cerca o lejos.", pills=["GRATIS", "~3 MIN"]),
    "waffle": dict(name="Waffle", url="wafflegame.net", color="#d4a017", desc="Seis palabras en una cuadrícula. Ordénalas con el menor número de cambios.", pills=["GRATIS", "~5 MIN", "EN INGLÉS"]),
    "bandle": dict(name="Bandle", url="bandle.app", color="#8e44ad", desc="Adivina la canción: cada intento añade un instrumento más.", pills=["GRATIS", "~2 MIN"]),
}
THEMES = [
    dict(title="5 juegos diarios que <mark>sí merecen la pena</mark>", games=["wordle", "krillion", "ditoo", "worldle", "framed"]),
    dict(title="5 juegos para jugar <mark>en clase</mark>", games=["ditoo", "globle", "wordle", "waffle", "worldle"]),
    dict(title="5 juegos diarios de <mark>menos de 3 min</mark>", games=["wordle", "framed", "ditoo", "bandle", "globle"]),
    dict(title="si te gusta Wordle, <mark>juega a esto</mark>", games=["waffle", "worldle", "ditoo", "krillion", "bandle"]),
    dict(title="5 juegos para <mark>la hora del café</mark>", games=["globle", "ditoo", "framed", "wordle", "bandle"]),
]
TOP_CSS = """
.paper{background:#f4eee3;color:#141414}
.mono{font-family:Mono,monospace;font-weight:700;letter-spacing:6px;color:#2b4eff;text-transform:uppercase}
.pill5{display:inline-block;font:500 34px Mono,monospace;letter-spacing:3px;padding:14px 26px;border-radius:12px;background:#141414;color:#f4eee3;margin-right:14px}
mark{background:#2b4eff;color:#f4eee3;padding:0 14px;border-radius:10px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
"""


def site_shot(br, url, path):
    """The game's real mobile screen (no phone drawn around it)."""
    ctx = br.new_context(viewport={"width": 390, "height": 760}, device_scale_factor=2, locale="es-ES", is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    try:
        pg.goto(url, timeout=30000, wait_until="domcontentloaded")
        pg.wait_for_timeout(4000)
        for label in ("Accept", "Accept all", "Aceptar", "Aceptar todo", "Agree", "OK", "Got it", "Close", "Continuar", "Play"):
            b = pg.get_by_role("button", name=label, exact=True)
            if b.count() and b.first.is_visible():
                try:
                    b.first.click(timeout=1500)
                    pg.wait_for_timeout(600)
                except Exception:
                    pass
        pg.screenshot(path=path)
        return path
    except Exception as e:
        print(f"no screenshot for {url}: {e}", file=sys.stderr)
        return None
    finally:
        ctx.close()


def top5(br, pg):
    theme = THEMES[FIELDS.get("theme", 0) % len(THEMES)]
    shots = {}
    for k in theme["games"]:
        g = GAMES[k]
        if k == "ditoo":
            phone = br.new_page(viewport={"width": 390, "height": 760}, device_scale_factor=2, locale="es-ES")
            open_day(phone, FIELDS.get("day", 2))
            shots[k] = shot(phone, "_ditoo.png")
            phone.close()
        else:
            shots[k] = site_shot(br, "https://" + g["url"], os.path.join(OUT, f"_{k}.png"))
    games = [k for k in theme["games"] if shots.get(k)]
    n = len(games)
    cover = f"""<style>{TOP_CSS}</style><div class="paper" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:90px;right:90px;top:170px">
 <div class="mono" style="font-size:40px">MAR.JUEGA · TOP {n}</div>
 <div style="font:800 560px/0.8 In;letter-spacing:-30px;color:#2b4eff;margin-top:60px;margin-left:-20px">{n}</div>
 <div style="font:800 120px/1.05 In;letter-spacing:-5px;margin-top:40px">{theme["title"]}</div>
</div>
<div style="position:absolute;left:90px;right:90px;bottom:160px;display:flex;justify-content:space-between;align-items:center">
 <div><span class="pill5">GRATIS</span><span class="pill5">EN EL NAVEGADOR</span></div><div class="mono" style="font-size:40px">DESLIZA →</div></div>"""
    bodies = [cover]
    for i, k in enumerate(games):
        g = GAMES[k]
        pills = "".join(f'<span class="pill5">{p}</span>' for p in g["pills"])
        bodies.append(f"""<style>{TOP_CSS}</style><div class="paper" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:90px;right:90px;top:120px">
 <div style="display:flex;align-items:baseline;gap:30px"><span style="font:800 170px/1 In;letter-spacing:-8px;color:#2b4eff">{i + 1:02d}</span>
  <span style="font:800 120px/1 In;letter-spacing:-5px">{g["name"]}</span></div>
 <div class="mono" style="font-size:38px;color:#141414;font-weight:500;margin-top:30px">↗ {g["url"]}</div>
 <div style="font:600 48px/1.28 In;color:#4a4640;margin-top:30px;letter-spacing:-1px">{g["desc"]}</div>
 <div style="margin-top:36px">{pills}</div>
</div>
<div style="position:absolute;left:0;right:0;top:880px;display:flex;justify-content:center">
 <div style="width:560px;height:960px;border-radius:52px;overflow:hidden;box-shadow:0 30px 70px rgba(0,0,0,.18)">
  <img src="{b64(shots[k], "image/png")}" style="width:560px;display:block"></div></div>""")
    return slides(pg, bodies)


# ---------------- exact copy of @top5webgame's viral carousel (2.1M views) ----------------
SHOTS_M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots", "m")
WEB_GAMES = {
    "krillion": dict(name="Krillion", url="krillion.io", desc="Di la respuesta más rara que se te ocurra: cada respuesta rara te hunde más hondo.", pills=["GRATIS", "~3 MIN"]),
    "ditoo": dict(name="Ditoo", url="playditoo.com", desc="Di lo que nadie más diría: cuanto más rara tu respuesta, más alto sube tu globo.", pills=["GRATIS", "~3 MIN", "EN ESPAÑOL"]),
    "contexto": dict(name="Contexto", url="contexto.me", desc="Encuentra la palabra secreta: cada intento te dice lo cerca que estás.", pills=["GRATIS", "EN ESPAÑOL"]),
    "globle": dict(name="Globle", url="globle-game.com", desc="Adivina el país misterioso: el mapa se calienta cuanto más cerca estás.", pills=["GRATIS", "GEOGRAFÍA"]),
    "plain": dict(name="Plain", url="jetish.com", desc="Di lo más cercano que sepas: cada buena respuesta hace subir tu avión.", pills=["GRATIS", "~3 MIN"]),
}
WEB_EDITIONS = [
    dict(kicker="JUEGOS DIARIOS · 2027", title="Top 5 juegos diarios que de verdad molan", games=["krillion", "ditoo", "contexto", "plain", "globle"]),
    dict(kicker="JUEGOS DIARIOS · 2027", title="Top 5 juegos para jugar <mark>en clase</mark>", games=["ditoo", "krillion", "globle", "contexto", "plain"]),
    dict(kicker="JUEGOS DIARIOS · 2027", title="Top 5 juegos para el <mark>descanso del curro</mark>", games=["contexto", "ditoo", "plain", "krillion", "globle"]),
    dict(kicker="JUEGOS DIARIOS · 2027", title="Si te gusta Wordle, <mark>prueba estos 5</mark>", games=["contexto", "ditoo", "krillion", "globle", "plain"]),
    dict(kicker="JUEGOS DIARIOS · 2027", title="Top 5 juegos de <mark>menos de 3 minutos</mark>", games=["plain", "ditoo", "globle", "krillion", "contexto"]),
]
WEB_CSS = """
body{background:#000}
.card5{background:#ecede9;color:#1d1f1b}
.k5{font:700 30px Mono,monospace;letter-spacing:4px;color:#5f8f22;text-transform:uppercase}
.u5{font:500 30px Mono,monospace;letter-spacing:4px;color:#8b8d87;text-transform:uppercase}
.p5{display:inline-block;font:500 26px Mono,monospace;letter-spacing:3px;padding:10px 18px;border:2px solid #c9cbc4;border-radius:10px;color:#4b4d48;margin-right:14px;text-transform:uppercase}
.dot{color:#6fae2a}
mark{background:#d8f07a;color:#1d1f1b;padding:0 8px}
"""


def top5web(br, pg):
    ed = WEB_EDITIONS[FIELDS.get("edition", 0) % len(WEB_EDITIONS)]
    ditoo = os.path.join(SHOTS_M, "ditoo-es.jpg")
    try:  # a fresh Ditoo question screen when the local site is up; else the saved one
        ph = br.new_page(viewport={"width": 375, "height": 812}, device_scale_factor=2, locale="es-ES")
        open_day(ph, FIELDS.get("day", 2))
        ph.get_by_role("button", name="DESPEGAR").first.click()
        ph.wait_for_selector("#resp", state="visible", timeout=15000)
        ph.wait_for_timeout(1200)
        ditoo = os.path.join(OUT, "_ditoo.jpg")
        ph.screenshot(path=ditoo, type="jpeg", quality=92)
        ph.close()
    except Exception:
        pass
    n = len(ed["games"])
    cover = f"""<style>{WEB_CSS}</style>
<div class="card5" style="position:absolute;left:0;right:0;top:660px;height:600px;padding:56px 60px;box-sizing:border-box">
 <div class="k5">{ed["kicker"]}</div>
 <div style="font:800 104px/1.02 In;letter-spacing:-5px;margin-top:34px">{ed["title"]}<span class="dot">.</span></div>
 <div style="position:absolute;left:60px;right:60px;bottom:52px;display:flex;justify-content:space-between;align-items:center">
  <div><span class="p5">{n} JUEGOS</span><span class="p5">TODOS GRATIS</span></div><div class="k5">DESLIZA ⟶</div></div>
</div>"""
    bodies = [cover]
    for i, k in enumerate(ed["games"]):
        g = WEB_GAMES[k]
        shot_p = ditoo if k == "ditoo" else os.path.join(SHOTS_M, f"{k}.jpg")
        pills = "".join(f'<span class="p5">{p}</span>' for p in g["pills"])
        bodies.append(f"""<style>{WEB_CSS}</style><div class="card5" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:66px;right:66px;top:120px">
 <div class="k5">{i + 1:02d} / {n:02d}</div>
 <div style="font:800 128px/1 In;letter-spacing:-6px;margin-top:30px">{g["name"]}<span class="dot">.</span></div>
 <div class="u5" style="margin-top:34px">{g["url"]}</div>
 <div style="font:500 44px/1.3 In;color:#55574f;margin-top:30px;letter-spacing:-1px">{g["desc"]}</div>
 <div style="margin-top:34px">{pills}</div>
</div>
<div style="position:absolute;left:0;right:0;top:820px;display:flex;justify-content:center">
 <div style="width:500px;border-radius:44px;overflow:hidden;box-shadow:0 26px 60px rgba(0,0,0,.22)">
  <img src="{b64(shot_p, "image/jpeg")}" style="width:500px;display:block"></div></div>""")
    return slides(pg, bodies)


# ---------------- @playditoo · like @dartle.net ----------------
def overlay_png(text, path, top=300, size=84):
    """Transparent 1080x1920 PNG with TikTok-style text, to lay over a video."""
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME)
        pg = b.new_page(viewport={"width": W, "height": H})
        pg.set_content(f"<html><head><style>{CSS} body{{background:transparent}}</style></head><body>{cap(text, top, size)}</body></html>")
        pg.screenshot(path=path, omit_background=True)
        b.close()
    return path


HOOKS = ["intentando sacar un DITOO<br>en clase 🎈", "las respuestas obvias<br>aquí no valen", "nadie más dijo<br>esta respuesta 👀", "3 minutos y el globo<br>ya está en la luna 🌙"]


def partida():
    """A real round of Ditoo, recorded on a phone-sized screen, with rare answers."""
    day = FIELDS.get("day", 2)
    data = export(day)
    rec = os.path.join(OUT, "_rec")
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME)
        ctx = b.new_context(viewport={"width": 540, "height": 960}, device_scale_factor=2, locale="es-ES",
                            record_video_dir=rec, record_video_size={"width": 540, "height": 960})
        pg = ctx.new_page()
        open_day(pg, day)
        pg.get_by_role("button", name="DESPEGAR").first.click()
        for k in range(3):
            pg.wait_for_selector("#resp", state="visible", timeout=20000)
            pg.wait_for_timeout(900)
            ans = data["prompts"][k]["answers"]
            rare = next((a for a in ans if 80 <= a["pts"] < 100), ans[-1])
            pg.click("#resp")
            pg.keyboard.type(rare["w"], delay=110)
            pg.wait_for_timeout(250)
            pg.keyboard.press("Enter")
            pg.wait_for_timeout(3000)
            next_q(pg)
        pg.wait_for_timeout(600)
        ctx.close()
        b.close()
    webm = next(os.path.join(rec, f) for f in os.listdir(rec) if f.endswith(".webm"))
    over = overlay_png(HOOKS[FIELDS.get("hook", 0) % len(HOOKS)], os.path.join(OUT, "_over.png"), top=1520, size=64)
    mp4 = os.path.join(OUT, "video.mp4")
    # skip the first 2.5 s (page loading), lay the text on top, 30 fps H.264
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "2.5", "-i", webm, "-i", over, "-filter_complex",
                    "[0:v]fps=30,scale=1080:1920:flags=lanczos[v];[v][1:v]overlay=0:0,format=yuv420p", "-c:v", "libx264", "-crf", "18",
                    "-preset", "veryfast", "-an", "-movflags", "+faststart", mp4], check=True)
    import shutil
    shutil.rmtree(rec, ignore_errors=True)
    return [mp4]


CLIP_TEXT = {
    "clase": "pov: el profe explicando<br>y tú buscando la respuesta<br>que nadie más diga",
    "biblioteca": "5 minutos de descanso<br>= un Ditoo 🎈",
    "transporte": "el trayecto se hace<br>más corto con 7 preguntas",
    "café": "café + Ditoo<br>antes de empezar el día ☕",
    "casa": "cuando sacas un DITOO<br>y nadie en casa lo entiende",
    "móvil con Ditoo": "a que no sacas<br>un DITOO 🎈",
}


def clip():
    """Laura's own photo or video (from Notion → Clips) with a TikTok-style line, like dartle.net."""
    src = FIELDS["file"]
    text = (FIELDS.get("text") or CLIP_TEXT.get(FIELDS.get("lugar"), "a que no sacas<br>un DITOO 🎈")).replace("\n", "<br>")
    over = overlay_png(text, os.path.join(OUT, "_over.png"), top=640, size=64)
    is_video = src.lower().split("?")[0].endswith((".mp4", ".mov", ".m4v", ".webm"))
    fit = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"
    if is_video:
        out = os.path.join(OUT, "video.mp4")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-i", over, "-filter_complex",
                        f"[0:v]fps=30,{fit}[v];[v][1:v]overlay=0:0,format=yuv420p", "-t", "15", "-c:v", "libx264", "-crf", "20",
                        "-preset", "veryfast", "-c:a", "aac", "-movflags", "+faststart", out], check=True)
    else:
        out = os.path.join(OUT, "01.png")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-i", over, "-filter_complex",
                        f"[0:v]{fit}[v];[v][1:v]overlay=0:0", "-frames:v", "1", out], check=True)
    return [out]


# ---------------- tier list (top5webgame's 124K format) and "Krillion-like games" list (dartle's best) ----------------
MORE = {
    "plain": dict(name="Plain", url="playplain.app", color="#5b6cff", desc="Siete objetivos y un avión: cuanto más cerca, más subes.", pills=["GRATIS", "EN INGLÉS"]),
    "farflung": dict(name="Farflung", url="farflung.game", color="#2e86de", desc="Un país por pregunta: cuanto más raro, más lejos llegas.", pills=["GRATIS", "EN INGLÉS"]),
    "dartle": dict(name="Dartle", url="dartle.net", color="#e17055", desc="Elige tres respuestas y apunta a sumar exactamente 100.", pills=["GRATIS", "EN INGLÉS"]),
    "dailyholes": dict(name="Daily Holes", url="dailyholes.com", color="#00b894", desc="Un mini campo de golf nuevo cada día.", pills=["GRATIS"]),
    "roadle": dict(name="Roadle", url="roadle.app", color="#fdcb6e", desc="Un viaje por carretera con respuestas raras.", pills=["GRATIS", "EN INGLÉS"]),
    "skillion": dict(name="Skillion", url="skillion.net", color="#d63031", desc="Al revés: ves las respuestas y adivinas la pregunta.", pills=["GRATIS", "EN INGLÉS"]),
    "kabloom": dict(name="Kabloom", url="kabloom.io", color="#e84393", desc="Sube el volcán respondiendo preguntas de cultura.", pills=["GRATIS", "EN INGLÉS"]),
    "chartered": dict(name="Chartered", url="playchartered.com", color="#a29bfe", desc="Sitúa momentos de la historia en el mapa.", pills=["GRATIS", "EN INGLÉS"]),
}
GAMES.update(MORE)
TIERS = [  # @mar.juega's own opinion; Ditoo is Laura's game (the bio says so)
    ("S", "#2b4eff", "imprescindibles", ["krillion", "ditoo"]),
    ("A", "#ff7a59", "casi perfectos", ["farflung", "dartle", "skillion", "worldle"]),
    ("B", "#f6c344", "muy buenos", ["globle", "wordle", "kabloom", "framed"]),
    ("C", "#9fd8a8", "para un día flojo", ["bandle", "chartered", "waffle"]),
]


def tier():
    """@mar.juega · tier list of daily games (own design: cream, ink, cobalt)."""
    rows = "".join(
        f'<div style="display:flex;align-items:stretch;margin-bottom:16px"><div style="width:130px;background:{c};color:#fff;font:800 80px/1 In;display:flex;align-items:center;justify-content:center;border-radius:20px 0 0 20px">{t}</div>'
        f'<div style="flex:1;background:#fff;border-radius:0 20px 20px 0;padding:22px;display:flex;flex-wrap:wrap;gap:12px">'
        + "".join(f'<span style="font:700 38px In;background:#f4eee3;border-radius:12px;padding:10px 18px">{GAMES[k]["name"]}</span>' for k in ks)
        + "</div></div>" for t, c, _, ks in TIERS)
    bodies = [f"""<style>{TOP_CSS}</style><div class="paper" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:80px;right:80px;top:150px">
 <div class="mono" style="font-size:38px">TIER LIST · SIN FILTRO</div>
 <div style="font:800 112px/1.0 In;letter-spacing:-5px;margin:30px 0 60px">juegos diarios, <mark>ordenados</mark> por alguien que los juega todos</div>
 {rows}
</div>"""]
    for t, c, label, ks in TIERS:
        cards = "".join(f"""<div style="display:flex;gap:30px;align-items:flex-start;margin-bottom:46px">
 <div style="width:24px;height:120px;border-radius:12px;background:{GAMES[k]['color']}"></div>
 <div><div style="font:800 80px/1 In;letter-spacing:-3px">{GAMES[k]['name']}</div>
 <div class="mono" style="font-size:32px;font-weight:500;color:#141414;margin-top:12px">↗ {GAMES[k]['url']}</div>
 <div style="font:600 42px/1.25 In;color:#4a4640;margin-top:14px">{GAMES[k]['desc']}</div></div></div>""" for k in ks)
        bodies.append(f"""<style>{TOP_CSS}</style><div class="paper" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:90px;right:90px;top:140px">
 <div style="font:800 300px/0.85 In;color:{c};letter-spacing:-10px">{t}</div>
 <div style="font:800 70px In;letter-spacing:-2px;margin:20px 0 80px">{label}</div>
 {cards}
</div>""")
    bodies.append(f"""<style>{TOP_CSS}</style><div class="paper" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:90px;right:90px;top:700px">
 <div class="mono" style="font-size:40px">TU TURNO</div>
 <div style="font:800 140px/0.95 In;letter-spacing:-6px;margin-top:30px">¿cuál <mark>subirías</mark> de nivel?</div>
</div>""")
    return bodies


KRILLION_LIKE = ["krillion", "ditoo", "farflung", "dartle", "skillion"]


def parecidos(pg):
    """@playditoo · dartle's best post ("krillion copies that are actually good"), in Spanish, Ditoo's own look."""
    phone = pg.context.browser.new_page(viewport={"width": 432, "height": 768}, device_scale_factor=2.5, locale="es-ES")
    open_day(phone, FIELDS.get("day", 2))
    shots = {"ditoo": shot(phone, "_ditoo.png")}
    phone.close()
    for k in KRILLION_LIKE:
        f = os.path.join(os.path.dirname(__file__), "shots", k + ".jpg")  # real screens, captured from each game's site
        if os.path.exists(f):
            shots[k] = f

    def card(i, k):
        g = GAMES[k]
        pic = shots.get(k)
        vis = (f'<div style="position:absolute;left:90px;right:90px;top:960px;bottom:120px;border-radius:40px;overflow:hidden;box-shadow:0 30px 60px rgba(46,36,51,.22)">'
               f'<img src="{b64(pic, "image/png" if pic.endswith(".png") else "image/jpeg")}" style="width:100%;height:100%;object-fit:cover;object-position:top"></div>') if pic else ""
        return f"""<div class="lilac"></div>{vis}
<div style="position:absolute;left:90px;right:90px;top:150px">
 <div class="lab">{i:02d} / {len(KRILLION_LIKE):02d}</div>
 <div style="font:800 150px/0.95 In;letter-spacing:-6px;margin-top:30px;color:#2e2433">{g['name']}<span style="color:{g['color']}">.</span></div>
 <div style="font:500 40px Mono,monospace;color:#6b5a78;margin-top:24px">↗ {g['url']}</div>
 <div style="font:700 56px/1.25 In;color:#2e2433;margin-top:40px">{g['desc']}</div>
 <div style="margin-top:40px">{"".join(f'<span style="display:inline-block;font:700 32px Mono,monospace;letter-spacing:3px;background:#2e2433;color:#fff;border-radius:12px;padding:12px 22px;margin-right:12px">{p}</span>' for p in g['pills'])}</div>
</div>"""
    bodies = ["""<div class="ink"></div>
<div style="position:absolute;left:90px;right:90px;top:640px">
 <div class="lab">SI TE GUSTA KRILLION</div>
 <div style="font:800 150px/0.95 In;letter-spacing:-6px;margin-top:40px;color:#fff6ee">juegos como Krillion que sí merecen la pena.</div>
 <div style="font:500 42px Mono,monospace;color:#bcaecb;margin-top:50px">desliza →</div>
</div>"""]
    bodies += [card(i + 1, k) for i, k in enumerate(KRILLION_LIKE)]
    return slides(pg, bodies)


# ---------------- @ditoo.diario · daily walkthrough video (thedailykrillionanswers' 206K format) ----------------
REPASO_JS = r"""
const D = window.DATA, Q = 7.2, INTRO = 2.6, OUTRO = 3.2;
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
function words(text, t, start, per) {
  const w = text.split(' ');
  const n = Math.max(0, Math.min(w.length, Math.floor((t - start) / per) + 1));
  return w.map((x, i) => `<span style="opacity:${i < n ? 1 : 0.28};${i === n - 1 ? 'background:#ffd55a;color:#2e2433;border-radius:10px;padding:0 8px' : ''}">${x}</span>`).join(' ');
}
window.frame = (t) => {
  const st = document.getElementById('st');
  for (const c of document.querySelectorAll('.cl')) c.style.transform = `translateX(${((t * c.dataset.v + c.dataset.v * 37) % 1400) - 250}px)`;
  let h = '';
  if (t < INTRO) {
    h = `<div class="sub" style="top:1240px">${words('Vamos con las respuestas de hoy.', t, 0.2, 0.32)}</div>
         <div class="big" style="opacity:${ease(t / 0.6)}">Ditoo #${D.number}</div>`;
  } else if (t < INTRO + Q * D.qs.length) {
    const i = Math.floor((t - INTRO) / Q), q = D.qs[i], lt = t - INTRO - i * Q;
    const dots = D.qs.map((_, k) => `<span style="display:inline-block;width:${k === i ? 70 : 34}px;height:14px;border-radius:7px;margin-right:8px;background:${k <= i ? '#e8609f' : 'rgba(46,36,51,.18)'}"></span>`).join('');
    const bub = q.common.map((a, k) => { const o = ease((lt - 0.9 - k * 0.55) / 0.4); const pos = [[120, 760], [560, 880], [200, 1010]][k];
      return `<div class="bub" style="left:${pos[0]}px;top:${pos[1] + (1 - o) * 40}px;opacity:${o * (lt > 4.1 ? 0.45 : 1)}">${a}</div>`; }).join('');
    const ro = ease((lt - 4.2) / 0.45);
    const rare = `<div class="rare" style="opacity:${ro};transform:scale(${0.8 + 0.2 * ro})">${q.rare.w}<span>+${q.rare.pts}</span></div>`;
    const cap = lt < 4.1 ? `La mayoría dijo ${q.common.join(', ')}.` : `Pero casi nadie dice… ${q.rare.w}.`;
    h = `<div class="top"><div><div class="lab">PREGUNTA ${i + 1} / ${D.qs.length}</div><div style="margin-top:14px">${dots}</div></div><div class="pill">DITOO #${D.number}</div></div>
         <div class="card" style="opacity:${ease(lt / 0.4)}"><div class="lab" style="color:#8d7c9b">PREGUNTA ${i + 1} DE ${D.qs.length}</div><div class="qt">${q.text}</div></div>
         ${bub}${rare}<div class="sub" style="top:1500px">${words(cap, lt, lt < 4.1 ? 0.9 : 4.2, 0.3)}</div>`;
  } else {
    const lt = t - INTRO - Q * D.qs.length;
    h = `<div class="big" style="top:640px;font-size:120px;opacity:${ease(lt / 0.5)}">¿Cuál fue tu respuesta más rara?</div>
         <div class="sub" style="top:1240px">${words('Cuéntamelo en comentarios 👇 playditoo.com', lt, 0.4, 0.3)}</div>`;
  }
  st.innerHTML = h;
};
"""
REPASO_CSS = """
body{background:linear-gradient(180deg,#bfe0ff 0%,#d9ccf5 55%,#f6d6e6 100%)}
.cl{position:absolute;opacity:.85}
.top{position:absolute;left:80px;right:80px;top:120px;display:flex;justify-content:space-between;align-items:flex-start}
.lab{font:700 34px Mono,monospace;letter-spacing:5px;color:#2e2433}
.pill{font:700 30px Mono,monospace;letter-spacing:3px;background:#2e2433;color:#fff;border-radius:999px;padding:14px 26px}
.card{position:absolute;left:80px;right:80px;top:300px;background:rgba(255,255,255,.72);border:3px solid rgba(46,36,51,.12);border-radius:40px;padding:44px 50px}
.qt{font:400 92px/1.05 PH;color:#2e2433;margin-top:16px}
.bub{position:absolute;font:400 64px PH;color:#2e2433;background:rgba(255,255,255,.6);border:3px dashed rgba(46,36,51,.25);border-radius:999px;padding:14px 40px}
.rare{position:absolute;left:0;right:0;top:1180px;margin:0 auto;width:fit-content;font:400 96px PH;color:#2e2433;background:#ffd55a;border-radius:36px;padding:20px 54px;box-shadow:0 14px 0 rgba(46,36,51,.18)}
.rare span{font:800 54px In;color:#e8609f;margin-left:28px}
.sub{position:absolute;left:90px;right:90px;text-align:center;font:800 62px/1.3 In;color:#fff;background:rgba(46,36,51,.82);border-radius:30px;padding:26px 34px}
.big{position:absolute;left:80px;right:80px;top:700px;text-align:center;font:400 170px/1 PH;color:#2e2433}
"""


def repaso():
    data = export(FIELDS["day"])
    qs = []
    for p in data["prompts"]:
        ans = p["answers"]
        common = [a["w"] for a in sorted(ans, key=lambda a: -a["p"])[:3]]
        rare = max((a for a in ans if a["w"] not in common), key=lambda a: (a["pts"], -a["p"]))
        qs.append({"text": p["text"], "common": common, "rare": {"w": rare["w"], "pts": rare["pts"]}})
    payload = json.dumps({"number": FIELDS["day"], "qs": qs}, ensure_ascii=False)
    clouds = "".join(f'<svg class="cl" data-v="{v}" style="top:{y}px;width:{w}px" viewBox="0 0 100 46"><path d="M10 40 C 0 40 0 24 14 24 C 14 10 34 6 40 18 C 46 4 70 6 70 22 C 86 18 96 40 80 40 Z" fill="#fff" stroke="#3f3347" stroke-width="2"/></svg>'
                     for v, y, w in [(18, 160, 220), (11, 560, 160), (25, 1380, 260), (14, 1720, 180)])
    html = f"<html><head><style>{CSS}{REPASO_CSS}</style></head><body>{clouds}<div id='st'></div><script>window.DATA={payload};{REPASO_JS}</script></body></html>"
    total = 2.6 + 7.2 * len(qs) + 3.2
    fps = 24
    frames = os.path.join(OUT, "_frames")
    os.makedirs(frames, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME)
        pg = b.new_page(viewport={"width": W, "height": H})
        pg.set_content(html)
        pg.wait_for_timeout(500)
        for i in range(int(total * fps)):
            pg.evaluate(f"frame({i / fps})")
            pg.screenshot(path=os.path.join(frames, f"{i:05d}.jpg"), type="jpeg", quality=90)
        b.close()
    mp4 = os.path.join(OUT, "video.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", os.path.join(frames, "%05d.jpg"),
                    "-vf", "format=yuv420p", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-movflags", "+faststart", mp4], check=True)
    import shutil
    shutil.rmtree(frames, ignore_errors=True)
    hook = qs[max(range(len(qs)), key=lambda k: qs[k]["rare"]["pts"])]
    with open(os.path.join(OUT, "caption.txt"), "w") as f:
        f.write(f"Ditoo #{FIELDS['day']}: ¿«{hook['rare']['w']}» para «{hook['text']}»? sí cuenta, y casi nadie lo dice 🎈 ¿Cuál fue tu respuesta más rara? 👇")
    return [mp4]


def main():
    if TEMPLATE == "respuestas":
        out = respuestas()
    elif TEMPLATE == "partida":
        out = partida()
    elif TEMPLATE == "clip":
        out = clip()
    elif TEMPLATE == "repaso":
        out = repaso()
    else:
        with sync_playwright() as pw:
            b = pw.chromium.launch(executable_path=CHROME)
            phone = b.new_page(viewport={"width": 432, "height": 768}, device_scale_factor=2.5, locale="es-ES")
            pg = b.new_page(viewport={"width": W, "height": H})
            if TEMPLATE == "top5":
                out = top5(b, pg)
            elif TEMPLATE == "top5web":
                out = top5web(b, pg)
            elif TEMPLATE == "tier":
                out = slides(pg, tier())
            elif TEMPLATE == "parecidos":
                out = parecidos(pg)
            else:
                out = {"reto": reto, "como": como, "lista": lista}[TEMPLATE](phone, pg)
            b.close()
    for f in os.listdir(OUT):
        if f.startswith("_"):
            os.remove(os.path.join(OUT, f))
    print(json.dumps(out))


main()
