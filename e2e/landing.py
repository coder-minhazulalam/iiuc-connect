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

    check("no pause or play button is shown (D-041)", page.get_by_role("button", name="motion").count() == 0)

    gaps = page.evaluate("""() => new Promise(done => { const gaps = []; let last = performance.now(), y = 0;
        const step = t => { gaps.push(t - last); last = t; y += 12; window.scrollTo(0, 1300 - Math.abs(1300 - y % 2600));
        if (gaps.length < 220) requestAnimationFrame(step); else { gaps.sort((a,b)=>a-b); done([gaps[110], gaps[208]]) } };
        window.scrollTo(0, 0); requestAnimationFrame(step) })""")
    print(f"INFO frame gap while scrolling (headless): median {gaps[0]:.1f} ms, p95 {gaps[1]:.1f} ms")

    # One instant 100px jump (a wheel notch with OS animations off) must play as many frames.
    def jump(selector, start):
        page.evaluate(f"""() => {{ const el = document.querySelector('{selector}');
            window.scrollTo({{top: el.getBoundingClientRect().top + scrollY + ({start}), behavior: 'instant'}}) }}""")
        page.wait_for_timeout(2000)
        return page.evaluate(f"""() => new Promise(done => {{ const el = document.querySelector('{selector}'), seen = new Set(); let n = 0;
            window.scrollBy({{top: 100, behavior: 'instant'}});
            const tick = () => {{ seen.add(el.style.getPropertyValue('--draw') + '/' + el.style.getPropertyValue('--p'));
                if (++n < 45) requestAnimationFrame(tick); else done(seen.size) }};
            requestAnimationFrame(tick) }})""")

    for selector, start, label in ((".route-link", -400, "route between sections"), (".pinned", 500, "pinned steps")):
        frames = jump(selector, start)
        check(f"one wheel jump glides in the {label}", frames >= 15, f"{frames} distinct frames")

    page.evaluate("() => window.scrollTo({top: 0, behavior: 'instant'})")
    page.wait_for_timeout(1500)
    page.evaluate("""() => { window.__ys = new Set(); const t = () => { window.__ys.add(scrollY); if (window.__ys.size < 500) requestAnimationFrame(t) }; requestAnimationFrame(t) }""")
    page.mouse.move(700, 400)
    page.mouse.wheel(0, 300)
    page.wait_for_timeout(1500)
    ys = page.evaluate("() => [window.__ys.size, scrollY]")
    check("a mouse-wheel step scrolls as a glide (D-049)", ys[0] >= 15 and abs(ys[1] - 300) <= 2, f"{ys[0]} positions, ended at {ys[1]}")

    off = page.evaluate("""() => { const el = document.querySelector('.route-link'); el.style.setProperty('--p', '0.335');
        const dot = el.querySelector('.route-link-dot').getBoundingClientRect(), box = el.getBoundingClientRect(), path = el.querySelector('.fill');
        const u = (0.335 - 0.05) / 0.75, t = u * u * u * (u * (u * 6 - 15) + 10);
        const tip = path.getPointAtLength(path.getTotalLength() * t);
        return Math.hypot(dot.x + dot.width / 2 - box.x - tip.x, dot.y + dot.height / 2 - box.y - tip.y) }""")
    check("the dot sits on the end of the line", off < 1.5, f"{off:.1f}px off")
    page.evaluate("""() => window.scrollTo({top: document.querySelector('.route-link').getBoundingClientRect().top + scrollY - 250, behavior: 'instant'})""")
    page.wait_for_timeout(1500)
    page.screenshot(path=str(OUT / "6-route-link.png"))

    # D-051: every gap has its own shape, and every dot sits on the end of its own line.
    gaps_found = page.evaluate("""() => [...document.querySelectorAll('.route-link')].map(el => {
        el.style.setProperty('--p', '0.335');
        const u = (0.335 - 0.05) / 0.75, t = u * u * u * (u * (u * 6 - 15) + 10), box = el.getBoundingClientRect();
        const dots = el.querySelectorAll('.route-link-dot');
        const off = [...el.querySelectorAll('.fill')].map((path, i) => {
            const tip = path.getPointAtLength(path.getTotalLength() * t), d = dots[i].getBoundingClientRect();
            return Math.hypot(d.x + d.width / 2 - box.x - tip.x, d.y + d.height / 2 - box.y - tip.y) });
        return [[...el.querySelectorAll('.fill')].map(p => p.getAttribute('d')).join(' '), Math.max(...off)] })""")
    check("each gap between sections has its own shape", len({g[0] for g in gaps_found}) == len(gaps_found) == 3, str(len(gaps_found)))
    check("every dot sits on its own line", all(g[1] < 1.5 for g in gaps_found), str([round(g[1], 2) for g in gaps_found]))
    for i in range(len(gaps_found)):
        page.evaluate(f"""() => {{ const el = document.querySelectorAll('.route-link')[{i}];
            window.scrollTo({{top: el.getBoundingClientRect().top + scrollY - 120, behavior: 'instant'}}) }}""")
        page.wait_for_timeout(1800)
        page.screenshot(path=str(OUT / f"7-gap-{i + 1}.png"))

    scroll(page, 820 + 1300 + 150)
    page.screenshot(path=str(OUT / "5-nav-over-light.png"))
    scroll(page, 0, 1500)
    check("the hero offers one action, not a 'See the globe' link", page.get_by_role("link", name="See the globe").count() == 0)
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
    page.screenshot(path=str(OUT / "reduced-hero.png"))
    scroll(page, 1300)
    page.screenshot(path=str(OUT / "reduced-section.png"))
    check("reduced motion: the page animates like any other (D-043): section appears", float(page.evaluate("getComputedStyle(document.querySelector('section[aria-labelledby=globe-heading]')).opacity")) > 0.99)
    ctx.close()

    check("no console or page errors", not errors, " | ".join(errors[:4]))
    browser.close()

print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
