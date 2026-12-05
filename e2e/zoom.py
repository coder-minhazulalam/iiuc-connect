"""Large text on a phone (audit B1 to B3, 3 December): nothing is cut off or runs past the screen.

    FORMS_PASSWORD=... python e2e/zoom.py     # against a server on :3000, signs in as tmp-forms-2

Reads only. A 32px browser font is stood in for by a 32px root font, which every rem size follows.
Needs a directory with more than one page of members.
"""
import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
EMAIL = os.environ.get("ZOOM_EMAIL", "tmp-forms-2@example.com")
PASSWORD = os.environ["FORMS_PASSWORD"]
OUT = pathlib.Path(__file__).resolve().parent / "shots" / "zoom"
OUT.mkdir(parents=True, exist_ok=True)
ROUTES = ["/dashboard", "/directory", "/jobs", "/events", "/sessions", "/profile", "/notifications"]
failed = []

# What is outside the screen, or spills out of its own box, among the things a member must reach.
MEASURE = r"""() => {
  const width = document.documentElement.clientWidth;
  const shown = el => { const s = getComputedStyle(el); const r = el.getBoundingClientRect();
    return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 1 && r.height > 1; };
  const name = el => (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  const controls = [...document.querySelectorAll('header a, header button, nav a, main nav a, main button, main a.button')].filter(shown);
  const outside = controls.filter(el => { const r = el.getBoundingClientRect();
    if (el.closest('[data-scrolls]')) return false; return r.right > width + 0.5 || r.left < -0.5; })
    .map(el => name(el) + ' ' + Math.round(el.getBoundingClientRect().left) + '..' + Math.round(el.getBoundingClientRect().right));
  const tabs = [...document.querySelectorAll('nav.fixed li a')].filter(shown);
  const spill = tabs.filter(el => { const box = el.getBoundingClientRect(); const range = document.createRange();
    range.selectNodeContents(el); const text = range.getBoundingClientRect();
    return text.left < box.left - 0.5 || text.right > box.right + 0.5; }).map(name);
  const crest = document.querySelector('header .wordmark img');
  const split = [];
  for (const h of document.querySelectorAll('main h1')) {
    const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      for (const word of node.textContent.matchAll(/\S+/g)) {
        const range = document.createRange(); range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
        const lines = new Set([...range.getClientRects()].filter(r => r.width > 1).map(r => Math.round(r.top)));
        if (lines.size > 1) split.push(word[0]);
      }
    }
  }
  return { width, outside, spill, split, page: document.documentElement.scrollWidth - width,
    crest: crest ? Math.round(crest.getBoundingClientRect().width) : 0 };
}"""


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""), flush=True)
    if not ok:
        failed.append(name)


with sync_playwright() as p:
    browser = p.chromium.launch()
    for width, font in ((375, 32), (320, 16)):
        context = browser.new_context(viewport={"width": width, "height": 812}, is_mobile=True)
        page = context.new_page()
        page.goto(f"{BASE}/sign-in")
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(2500)  # a click before the form is ready sends nothing
        form = page.locator("main form:visible").first
        form.locator('input[type="email"]').fill(EMAIL)
        form.locator('input[name="password"]').fill(PASSWORD)
        form.locator('button[type="submit"]').click()
        page.wait_for_url("**/dashboard**", timeout=60000)
        for route in ROUTES:
            page.goto(BASE + route)
            page.wait_for_load_state("networkidle")
            page.get_by_role("heading", level=1).first.wait_for(timeout=60000)
            page.add_style_tag(content=f"html {{ font-size: {font}px !important; }}")
            page.wait_for_timeout(1500)
            m = page.evaluate(MEASURE)
            at = f"{route} at {width}px, {font}px text"
            check(f"every control is on the screen: {at}", not m["outside"], "; ".join(m["outside"][:6]))
            check(f"tab labels stay in their tabs: {at}", not m["spill"], ", ".join(m["spill"]))
            check(f"no word of the page title is broken in two: {at}", not m["split"], ", ".join(m["split"]))
            check(f"no sideways scrolling: {at}", m["page"] <= 0, m["page"])
            check(f"the crest, the way home, keeps its width: {at}", m["crest"] >= 20, m["crest"])
            page.screenshot(path=str(OUT / f"{route.strip('/')}-{width}-{font}.png"))
        context.close()
    # A real browser font setting, which media queries follow and a root font size does not.
    context = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True)
    page = context.new_page()
    context.new_cdp_session(page).send("Page.setFontSizes", {"fontSizes": {"standard": 32}})
    page.goto(f"{BASE}/sign-in")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(2500)
    form = page.locator("main form:visible").first
    form.locator('input[type="email"]').fill(EMAIL)
    form.locator('input[name="password"]').fill(PASSWORD)
    form.locator('button[type="submit"]').click()
    page.wait_for_url("**/dashboard**", timeout=60000)
    page.goto(f"{BASE}/profile?edit=1")
    page.wait_for_load_state("networkidle")
    page.locator(".form-pin").wait_for(timeout=60000)
    # Half way down the form.
    page.evaluate("""() => { const form = document.querySelector('.form-pin').closest('form'); const r = form.getBoundingClientRect();
        window.scrollTo({ top: scrollY + r.top + r.height / 2, behavior: 'instant' }); }""")
    page.wait_for_timeout(1500)
    pin = page.evaluate("""() => ({ buttons: Math.max(...[...document.querySelectorAll('.form-pin .button')].map(b => b.getBoundingClientRect().bottom)),
        bar: document.querySelector('nav.fixed').getBoundingClientRect().top,
        font: getComputedStyle(document.documentElement).fontSize })""")
    check("form buttons are not behind the tab bar, half way down a form", pin["buttons"] <= pin["bar"] + 0.5 or pin["buttons"] > 812, pin)
    page.screenshot(path=str(OUT / "profile-middle-375-32.png"))
    page.evaluate("window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })")
    page.wait_for_timeout(1500)
    end = page.evaluate("""() => [...document.querySelectorAll('.form-pin .button')].map(b => { const box = b.getBoundingClientRect();
        const range = document.createRange(); range.selectNodeContents(b); const text = range.getBoundingClientRect();
        return { name: b.innerText, fits: text.left >= box.left - 0.5 && text.right <= box.right + 0.5 && text.top >= box.top - 0.5 && text.bottom <= box.bottom + 0.5,
                 clear: box.bottom <= document.querySelector('nav.fixed').getBoundingClientRect().top + 0.5 }; })""")
    check("at the end of the form both buttons show their words, clear of the bar", len(end) == 2 and all(b["fits"] and b["clear"] for b in end), end)
    page.screenshot(path=str(OUT / "profile-end-375-32.png"))
    context.close()
    browser.close()

print(f"\n{len(failed)} failed" if failed else "\nall passed")
sys.exit(1 if failed else 0)
