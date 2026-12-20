"""Photo carousels for the official account @playditoo, in the style of @dartle.net:
short white TikTok-style hook on the cover, then one clean card per idea.

Usage (with `npx vite preview --port 4173` running):
  python3 scripts/video/playditoo_posts.py out_dir
"""
import os
import sys

from playwright.sync_api import sync_playwright

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H = 1080, 1440
BASE = "http://localhost:4173"


def grab(pg):
    """Real Ditoo screens, phone sized."""
    shots = {}
    pg.goto(f"{BASE}/?dia=6")
    pg.evaluate("localStorage.clear(); localStorage.setItem('ditoo:notice','1')")
    pg.goto(f"{BASE}/?dia=6")
    pg.wait_for_timeout(1500)
    for label in ("Vale", "OK"):
        b = pg.get_by_role("button", name=label, exact=True)
        if b.count() and b.first.is_visible():
            b.first.click()
    pg.wait_for_timeout(500)
    shots["home"] = pg.screenshot(path=f"{OUT}/_home.png", type="png") and f"{OUT}/_home.png"
    pg.get_by_role("button", name="DESPEGAR").first.click()
    pg.wait_for_selector("#resp", state="visible", timeout=20000)
    pg.wait_for_timeout(900)
    pg.click("#resp")
    pg.keyboard.type("girasol", delay=60)
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/_ask.png")
    shots["ask"] = f"{OUT}/_ask.png"
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(2600)
    pg.screenshot(path=f"{OUT}/_result.png")
    shots["result"] = f"{OUT}/_result.png"
    return shots


CSS = """
@font-face{font-family:PH;src:local('Patrick Hand')}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1440px;overflow:hidden;font-family:'Inter',system-ui,sans-serif;color:#3f3347}
.sky{position:absolute;inset:0;background:linear-gradient(180deg,#bfe3ff 0%,#e9dcff 55%,#ffd9ec 100%)}
.cream{position:absolute;inset:0;background:#f6f0e6}
.tt{font-family:'Inter';font-weight:800;color:#fff;text-align:center;line-height:1.12;
  -webkit-text-stroke:14px #1d1720;paint-order:stroke fill}
.phone{position:absolute;border-radius:56px;overflow:hidden;border:14px solid #2b2430;box-shadow:0 40px 80px rgba(63,51,71,.35)}
.phone img{display:block;width:100%}
.num{display:inline-flex;align-items:center;justify-content:center;width:96px;height:96px;border-radius:22px;
  color:#fff;font:900 60px Inter}
.name{font:900 82px/1 Inter;letter-spacing:-2px}
.url{font:700 30px 'Fira Sans',Inter;letter-spacing:4px;text-transform:uppercase;margin-top:10px}
.desc{font:500 40px/1.3 Inter;margin-top:34px;max-width:880px}
.ph{font-family:'Patrick Hand'}
.chip{display:inline-flex;align-items:center;gap:22px;padding:26px 40px;border-radius:34px;font:400 64px 'Patrick Hand';
  box-shadow:0 10px 0 rgba(63,51,71,.15)}
.pts{font:900 44px Inter}
"""


def page(body):
    return f"<html><head><style>{CSS}</style></head><body>{body}</body></html>"


def render(pg, name, body):
    pg.set_content(page(body))
    pg.wait_for_timeout(250)
    pg.screenshot(path=f"{OUT}/{name}.png")
    return name


def tiles(word, colors):
    cmap = {"g": "#6aaa64", "y": "#c9b458", "x": "#787c7e"}
    return "".join(
        f'<span style="display:inline-flex;width:120px;height:120px;margin:6px;align-items:center;justify-content:center;'
        f'background:{cmap[c]};color:#fff;font:800 70px Inter">{ch}</span>'
        for ch, c in zip(word, colors)
    )


def card(n, color, name, url, desc, visual):
    return f"""<div class="cream"></div>
<div style="position:absolute;left:100px;top:130px;right:100px">
  <div style="display:flex;align-items:center;gap:30px">
    <span class="num" style="background:{color}">{n}</span><span class="name">{name}</span></div>
  <div class="url" style="color:{color}">{url}</div>
  <div class="desc">{desc}</div>
</div>
<div style="position:absolute;left:0;right:0;top:640px;bottom:0;display:flex;justify-content:center;align-items:flex-start">{visual}</div>"""


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path="/usr/bin/google-chrome")
        phone = b.new_page(viewport={"width": 390, "height": 760}, device_scale_factor=2.2, locale="es-ES")
        shots = grab(phone)
        pg = b.new_page(viewport={"width": W, "height": H})
        import base64
        url = lambda p: "data:image/png;base64," + base64.b64encode(open(p, "rb").read()).decode()

        # ── POST 1: juegos diarios que sí merecen la pena (dartle "krillion copies that are actually good")
        d = f"{OUT}/1_juegos_diarios"
        os.makedirs(d, exist_ok=True)
        global_out = OUT
        render(pg, "1_juegos_diarios/1", f"""<div class="sky"></div>
<div class="phone" style="left:250px;top:300px;width:580px;transform:rotate(-4deg)"><img src="{url(shots['ask'])}"></div>
<div class="tt" style="position:absolute;left:60px;right:60px;top:560px;font-size:92px">juegos diarios que<br>sí merecen la pena 🎯</div>""")
        render(pg, "1_juegos_diarios/2", card(1, "#6aaa64", "Wordle", "wordle.danielfrg.com",
            "El clásico, en español. Una palabra de 5 letras y 6 intentos.",
            f'<div style="margin-top:60px;text-align:center">{tiles("TECLA","xyxgg")}<br>{tiles("PERLA","xgxgg")}<br>{tiles("VELAS","ggggg")[:0]}{tiles("BELLA","ggggg")}</div>'))
        render(pg, "1_juegos_diarios/3", card(2, "#4a90d9", "Worldle", "worldle.teuteuf.fr",
            "Te enseñan la silueta de un país y tienes que adivinar cuál es.",
            '<div style="margin-top:40px;font-size:420px;line-height:1">🌍</div>'))
        render(pg, "1_juegos_diarios/4", card(3, "#e86aa6", "Ditoo", "playditoo.com",
            "7 preguntas y 25 segundos. Cuanto más rara tu respuesta, más subes. 🎈",
            f'<div class="phone" style="position:relative;width:520px;margin-top:-10px"><img src="{url(shots["result"])}"></div>'))
        render(pg, "1_juegos_diarios/5", card(4, "#2f6f8f", "Krillion", "en inglés",
            "El que empezó lo de las respuestas raras. Si dominas el inglés, pruébalo.",
            '<div style="margin-top:40px;font-size:380px;line-height:1">🐟</div>'))

        # ── POST 2: reto "a que no sacas un DITOO" (dartle bio "bet you can't get 100")
        os.makedirs(f"{OUT}/2_reto_se_rompe", exist_ok=True)
        q = "Di algo que se rompe fácilmente"
        render(pg, "2_reto_se_rompe/1", f"""<div class="sky"></div>
<div style="position:absolute;left:90px;right:90px;top:430px;background:#fff;border-radius:48px;padding:70px 60px;text-align:center;box-shadow:0 20px 0 rgba(63,51,71,.12)">
 <div class="ph" style="font-size:96px;line-height:1.05">{q}</div></div>
<div class="tt" style="position:absolute;left:60px;right:60px;top:860px;font-size:80px">a que no sacas<br>un DITOO 🎈</div>""")

        def tier(title, sub, words, bg, sub_top=420):
            chips = "".join(f'<div class="chip" style="background:{bg};margin:18px 0">{w}<span class="pts">+{p}</span></div><br>' for w, p in words)
            return f"""<div class="sky"></div>
<div class="ph" style="position:absolute;left:0;right:0;top:110px;text-align:center;font-size:52px;opacity:.75">{q}</div>
<div class="tt" style="position:absolute;left:60px;right:60px;top:260px;font-size:84px">{title}</div>
<div style="position:absolute;left:0;right:0;top:{sub_top}px;text-align:center;font:600 40px Inter;opacity:.8">{sub}</div>
<div style="position:absolute;left:0;right:0;top:{sub_top+140}px;text-align:center">{chips}</div>"""

        render(pg, "2_reto_se_rompe/2", tier("lo que dice<br>todo el mundo 😴", "casi no subes", [("vaso", 23), ("huevo", 25)], "#fff", 520))
        render(pg, "2_reto_se_rompe/3", tier("ya vas bien ☁️", "poca gente lo dice", [("porcelana", 67), ("bombilla", 67)], "#fff3c4"))
        render(pg, "2_reto_se_rompe/4", tier("DITOO 🎈", "casi nadie lo piensa", [("espagueti seco", 90), ("galleta de la suerte", 100)], "#e9d8ff"))
        render(pg, "2_reto_se_rompe/5", """<div class="sky"></div>
<div class="tt" style="position:absolute;left:60px;right:60px;top:470px;font-size:96px">¿tú qué habrías<br>dicho? 👇</div>
<div style="position:absolute;left:0;right:0;top:820px;text-align:center"><span style="background:#3f3347;color:#fff;font:800 54px Inter;padding:28px 56px;border-radius:999px">playditoo.com</span></div>
<div style="position:absolute;left:0;right:0;top:960px;text-align:center;font:600 38px Inter;opacity:.8">7 preguntas nuevas cada día · gratis</div>""")

        # ── POST 3: cómo se juega en 4 slides (dartle "behind the scenes" / explainer)
        os.makedirs(f"{OUT}/3_como_se_juega", exist_ok=True)
        render(pg, "3_como_se_juega/1", f"""<div class="sky"></div>
<div class="phone" style="left:250px;top:280px;width:580px;transform:rotate(3deg)"><img src="{url(shots['home'])}"></div>
<div class="tt" style="position:absolute;left:60px;right:60px;top:600px;font-size:90px">el juego diario donde<br>lo obvio no vale 🎈</div>""")

        def step(n, text, img):
            return f"""<div class="sky"></div>
<div class="tt" style="position:absolute;left:60px;right:60px;top:110px;font-size:74px">{n}. {text}</div>
<div class="phone" style="left:280px;top:400px;width:520px"><img src="{url(img)}"></div>"""

        render(pg, "3_como_se_juega/2", step(1, "te sale una pregunta,<br>tienes 25 segundos", shots["ask"]))
        render(pg, "3_como_se_juega/3", step(2, "cuanto más rara tu<br>respuesta, más subes", shots["result"]))
        render(pg, "3_como_se_juega/4", """<div class="sky"></div>
<div class="tt" style="position:absolute;left:60px;right:60px;top:380px;font-size:84px">3. 7 preguntas al día,<br>las mismas para todos</div>
<div class="tt" style="position:absolute;left:60px;right:60px;top:720px;font-size:64px">y luego compara<br>con tus amigos 👀</div>
<div style="position:absolute;left:0;right:0;top:1030px;text-align:center"><span style="background:#3f3347;color:#fff;font:800 54px Inter;padding:28px 56px;border-radius:999px">playditoo.com</span></div>""")
        b.close()


main()
