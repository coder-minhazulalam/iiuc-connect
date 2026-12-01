"""Landing page check (D-034): motion, scroll states, drag, tooltip, pause, sizes, reduced motion, axe.

    python e2e/landing.py      # against npm run dev or a production build on :3000; no account needed
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000/"
ROOT = pathlib.Path(__file__).parent.parent
OUT = pathlib.Path(__file__).parent / "shots" / "landing"
AXE = ROOT / "node_modules" / "axe-core" / "axe.min.js"
failed = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))
    if not ok:
        failed.append(name)


def pixels(page):
    return page.evaluate("() => document.querySelector('canvas').toDataURL()")


def scroll(page, y, wait=2200):
    page.evaluate(f"window.scrollTo(0, {y})")
    page.wait_for_timeout(wait)


def style(page, js):
    return page.evaluate(js)


def axe(page, label):
    page.add_script_tag(path=str(AXE))
    res = page.evaluate("() => axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})")
    bad = [f"{v['id']} x{len(v['nodes'])} {v['nodes'][0]['target']}" for v in res["violations"] if v["impact"] in ("serious", "critical")]
    check(f"axe {label}", not bad, "; ".join(bad))


def overflow(page, label):
    over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check(f"no horizontal overflow {label}", over <= 0, str(over))


OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    ctx = browser.new_context(viewport={"width": 1440, "height": 820}, reduced_motion="no-preference")
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE, wait_until="networkidle")
    page.wait_for_timeout(2500)
    page.screenshot(path=str(OUT / "1-hero.png"))
    a = pixels(page)
    page.wait_for_timeout(700)
    check("globe spins by itself in the hero", a != pixels(page))
    nav = "() => { const r = document.querySelector('.glass-nav').getBoundingClientRect(); return [r.width, r.top, getComputedStyle(document.querySelector('.glass-nav')).backdropFilter] }"
    w0 = style(page, nav)
    check("navbar has no shape at the top", abs(w0[0] - 1440) < 20 and w0[1] < 1, str(w0))
    check("Create an account links to /sign-up", page.get_by_role("link", name="Create an account").first.get_attribute("href") == "/sign-up")
    check("Sign in links to /sign-in", page.get_by_role("link", name="Sign in").first.get_attribute("href") == "/sign-in")
    check("globe not draggable in hero", style(page, "() => document.querySelector('canvas').style.pointerEvents") == "none")
    axe(page, "1440 hero")
    overflow(page, "1440")

    scroll(page, 560)
    page.screenshot(path=str(OUT / "2-transition.png"))
    scroll(page, 1300)
    page.screenshot(path=str(OUT / "3-globe-section.png"))
    w1 = style(page, nav)
    vw = page.evaluate("document.documentElement.clientWidth")
    check("navbar becomes about 70% wide glass", abs(w1[0] / vw - 0.7) < 0.02 and "blur" in w1[2], str(w1))
    hit = page.evaluate("() => { const l = [...document.querySelectorAll('section a')].find(a => a.textContent.includes('Explore')); const r = l.getBoundingClientRect(); return l.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)) }")
    check("Explore the directory is clickable", hit)
    check("globe is interactive in its section", style(page, "() => document.querySelector('canvas').style.pointerEvents") == "auto")
    axe(page, "1440 globe section")

    box = page.evaluate("() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2, r.width * 0.44] }")
    cx, cy, r = box
    page.mouse.move(cx - r * 0.4, cy - r * 0.4)
    page.wait_for_timeout(1500)
    check("cursor shows grab over the globe", style(page, "() => document.querySelector('canvas').style.cursor") == "grab")
    before = pixels(page)
    page.mouse.down()
    page.mouse.move(cx - r * 0.1, cy - r * 0.2, steps=12)
    page.wait_for_timeout(100)
    check("cursor shows grabbing while held", style(page, "() => document.querySelector('canvas').style.cursor") == "grabbing")
    page.mouse.up()
    page.wait_for_timeout(100)
    check("dragging turns the globe", before != pixels(page))
    found = None
    tip = page.locator("p.text-leaf-light.text-sm.font-bold")
    for dy in range(-90, 70, 3):
        for dx in range(-90, 70, 3):
            x, y = cx + r * dx / 100, cy + r * dy / 100
            if x < vw - 2 and 0 < y < 818:
                page.mouse.move(x, y)
                page.wait_for_timeout(20)  # the tooltip is drawn by React after the move
                if tip.count():
                    found = tip.first.inner_text()
                    break
        if found:
            break
    check("hovering a dot names the city", bool(found), str(found))
    if found:
        page.screenshot(path=str(OUT / "4-tooltip.png"))
    page.mouse.move(200, 100)

    page.get_by_role("button", name="Pause motion").click()
    page.wait_for_timeout(900)
    a = pixels(page)
    page.wait_for_timeout(600)
    check("Pause motion stops the globe", a == pixels(page))
    page.get_by_role("button", name="Play motion").click()
    page.wait_for_timeout(900)
    check("Play motion restarts it", a != pixels(page))

    gaps = page.evaluate("""() => new Promise(done => { const gaps = []; let last = performance.now(), y = 0;
        const step = t => { gaps.push(t - last); last = t; y += 12; window.scrollTo(0, 1300 - Math.abs(1300 - y % 2600));
        if (gaps.length < 220) requestAnimationFrame(step); else { gaps.sort((a,b)=>a-b); done([gaps[110], gaps[208]]) } };
        window.scrollTo(0, 0); requestAnimationFrame(step) })""")
    print(f"INFO frame gap while scrolling (headless): median {gaps[0]:.1f} ms, p95 {gaps[1]:.1f} ms")

    scroll(page, 820 + 1300 + 150)
    page.screenshot(path=str(OUT / "5-nav-over-light.png"))
    scroll(page, 0, 1500)
    page.get_by_role("link", name="See the globe").click()
    page.wait_for_timeout(2500)
    check("See the globe scrolls to the section", abs(page.evaluate("scrollY") - 1300) < 5, str(page.evaluate("scrollY")))
    ctx.close()

    for w, h in ((768, 1024), (375, 812), (320, 640)):
        ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=w < 768, has_touch=w < 768, reduced_motion="no-preference")
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(BASE, wait_until="networkidle")
        page.wait_for_timeout(2000)
        page.screenshot(path=str(OUT / f"{w}-hero.png"))
        overflow(page, f"{w} hero")
        if w == 375:
            axe(page, "375 hero")
        scroll(page, 1300)
        page.screenshot(path=str(OUT / f"{w}-section.png"))
        overflow(page, f"{w} section")
        if w == 375:
            axe(page, "375 globe section")
        ctx.close()

    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, reduced_motion="reduce")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE, wait_until="networkidle")
    page.wait_for_timeout(2000)
    a = pixels(page)
    page.wait_for_timeout(700)
    check("reduced motion: globe still spins (D-036)", a != pixels(page))
    check("reduced motion: button offers Pause", page.get_by_role("button", name="Pause motion").count() == 1)
    page.screenshot(path=str(OUT / "reduced-hero.png"))
    scroll(page, 800, 600)
    page.screenshot(path=str(OUT / "reduced-section.png"))
    check("reduced motion: section appears", float(page.evaluate("getComputedStyle(document.querySelector('section[aria-labelledby=globe-heading]')).opacity")) > 0.99)
    page.get_by_role("button", name="Pause motion").click()
    page.wait_for_timeout(900)
    a = pixels(page)
    page.wait_for_timeout(600)
    check("reduced motion: Pause stops the globe", a == pixels(page))
    ctx.close()

    check("no console or page errors", not errors, " | ".join(errors[:4]))
    browser.close()

print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
