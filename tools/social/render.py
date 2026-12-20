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
.paper{background:#ecedea;color:#1f2a22}
.mono{font-family:Mono,monospace;font-weight:700;letter-spacing:6px;color:#4c7a2c;text-transform:uppercase}
.pill5{display:inline-block;font:500 34px Mono,monospace;letter-spacing:3px;padding:14px 26px;border-radius:999px;background:#f6f6f3;border:2px solid #dcddd8;margin-right:14px;color:#1f2a22}
mark{background:linear-gradient(transparent 52%,#f3e58a 52%,#f3e58a 92%,transparent 92%);color:inherit;padding:0 6px}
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
    cover = f"""<style>{TOP_CSS}</style><div style="position:absolute;inset:0;background:#000"></div>
<div class="paper" style="position:absolute;left:0;right:0;top:620px;height:680px;padding:70px 70px">
 <div class="mono" style="font-size:40px">JUEGOS DIARIOS · 2026</div>
 <div style="font:800 118px/1.02 In;letter-spacing:-5px;margin-top:40px">{theme["title"]}<span style="color:#6aa33a">.</span></div>
 <div style="position:absolute;left:70px;right:70px;bottom:70px;display:flex;justify-content:space-between;align-items:center">
  <div><span class="pill5">{n} JUEGOS</span><span class="pill5">GRATIS</span></div><div class="mono" style="font-size:38px">DESLIZA →</div></div>
</div>"""
    bodies = [cover]
    for i, k in enumerate(games):
        g = GAMES[k]
        pills = "".join(f'<span class="pill5">{p}</span>' for p in g["pills"])
        bodies.append(f"""<style>{TOP_CSS}</style><div class="paper" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:90px;right:90px;top:120px">
 <div class="mono" style="font-size:58px;letter-spacing:4px">{i + 1:02d} / {n:02d}</div>
 <div style="font:800 136px/1 In;letter-spacing:-6px;margin-top:36px;color:#1f2a22">{g["name"]}<span style="color:{g["color"]}">.</span></div>
 <div class="mono" style="font-size:40px;color:#5d635e;font-weight:500;margin-top:30px">{g["url"]}</div>
 <div style="font:700 50px/1.25 In;color:#7a807b;margin-top:34px;letter-spacing:-1px">{g["desc"]}</div>
 <div style="margin-top:36px">{pills}</div>
</div>
<div style="position:absolute;left:0;right:0;top:880px;display:flex;justify-content:center">
 <div style="width:560px;height:960px;border-radius:52px;overflow:hidden;box-shadow:0 30px 70px rgba(0,0,0,.18)">
  <img src="{b64(shots[k], "image/png")}" style="width:560px;display:block"></div></div>""")
    return slides(pg, bodies)


# ---------------- @playditoo · like @dartle.net ----------------
def overlay_png(text, path, top=300, size=84):
    """Transparent 1080x1920 PNG with TikTok-style text, to lay over a video."""
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME)
        pg = b.new_page(viewport={"width": W, "height": H})
        pg.set_content(f"<html><head><style>{CSS} body{{background:transparent}}</style></head><body><div class='tt' style='top:{top}px;font-size:{size}px'>{text}</div></body></html>")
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
    over = overlay_png(HOOKS[FIELDS.get("hook", 0) % len(HOOKS)], os.path.join(OUT, "_over.png"), top=1180, size=80)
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
    over = overlay_png(text, os.path.join(OUT, "_over.png"), top=620, size=78)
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


def main():
    if TEMPLATE == "respuestas":
        out = respuestas()
    elif TEMPLATE == "partida":
        out = partida()
    elif TEMPLATE == "clip":
        out = clip()
    else:
        with sync_playwright() as pw:
            b = pw.chromium.launch(executable_path=CHROME)
            phone = b.new_page(viewport={"width": 432, "height": 768}, device_scale_factor=2.5, locale="es-ES")
            pg = b.new_page(viewport={"width": W, "height": H})
            out = top5(b, pg) if TEMPLATE == "top5" else {"reto": reto, "como": como, "lista": lista}[TEMPLATE](phone, pg)
            b.close()
    for f in os.listdir(OUT):
        if f.startswith("_"):
            os.remove(os.path.join(OUT, f))
    print(json.dumps(out))


main()
