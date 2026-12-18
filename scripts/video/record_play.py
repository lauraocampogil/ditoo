"""Records a real game of Ditoo (desktop browser) as a video, for "playing on the computer" clips.

Usage: python3 scripts/video/record_play.py http://localhost:4173 out_dir "answer1|answer2|..."
Writes out_dir/play.webm and out_dir/keys.json (when each key was pressed, for typing sounds).
"""
import json
import os
import sys
import time

from playwright.sync_api import sync_playwright

url, out, answers = sys.argv[1], sys.argv[2], sys.argv[3].split("|")
os.makedirs(out, exist_ok=True)
keys = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1, locale="es-ES",
                        record_video_dir=out, record_video_size={"width": 1280, "height": 800})
    page = ctx.new_page()
    t0 = time.time()
    page.goto(url)
    page.evaluate("localStorage.clear()")
    page.reload()
    page.wait_for_timeout(1800)
    # accept the small notice if any, then lift off
    for label in ("Vale", "OK"):
        btn = page.get_by_role("button", name=label, exact=True)
        if btn.count():
            btn.first.click()
    page.wait_for_timeout(600)
    page.get_by_role("button", name="DESPEGAR").first.click()
    for i, a in enumerate(answers):
        page.wait_for_selector("#resp", state="visible", timeout=20000)
        page.wait_for_timeout(1400)  # read the question
        page.click("#resp")
        for ch in a:
            keys.append(time.time() - t0)
            page.keyboard.type(ch)
            page.wait_for_timeout(110 + (60 if ch == " " else 0))
        page.wait_for_timeout(350)
        keys.append(time.time() - t0)
        page.keyboard.press("Enter")
        page.wait_for_timeout(3800)  # reveal, balloon climb
        nxt = page.get_by_role("button", name="SEGUIR ▲")
        if nxt.count() and nxt.first.is_visible():
            nxt.first.click()
    page.wait_for_timeout(4000)
    video = page.video.path()
    ctx.close()
    b.close()
    os.replace(video, os.path.join(out, "play.webm"))
    json.dump({"keys": keys}, open(os.path.join(out, "keys.json"), "w"))
    print("ok", len(keys))
