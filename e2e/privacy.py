"""Who can find you (D-064): two choices that save, and no text that promises a third.

    FORMS_PASSWORD=... python e2e/privacy.py     # against a server on :3000

Uses tmp-forms-2 and leaves it on "Only me", as e2e/test_accounts.sql does.
"""
import os
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
SHOTS = pathlib.Path(__file__).parent / "shots"
SHOTS.mkdir(exist_ok=True)
AXE = pathlib.Path(__file__).resolve().parents[1] / "node_modules" / "axe-core" / "axe.min.js"
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
failed = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""), flush=True)
    if not ok:
        failed.append(name)


def goto(page, path):
    page.goto(BASE + path)
    page.wait_for_load_state("networkidle")
    page.get_by_role("heading", level=1).first.wait_for(timeout=30000)
    page.wait_for_timeout(1200)


def audit(page, name):
    page.add_script_tag(content=AXE.read_text(encoding="utf-8"))
    found = page.evaluate("tags => axe.run(document, {runOnly: {type: 'tag', values: tags}}).then(r => r.violations.map(v => v.id))", TAGS)
    check(f"{name}: no accessibility violations", not found, ", ".join(found))
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(f"{name}: nothing wider than the phone", wide <= 0, str(wide))


def save(page, value):
    goto(page, "/profile?edit=1")
    page.locator(f'input[name="visibility"][value="{value}"]').check()
    page.locator("main form:visible").first.locator('button[type="submit"]').first.click()
    page.wait_for_url(re.compile("saved=1"), timeout=30000)
    page.get_by_text("Profile saved.").wait_for(timeout=30000)
    return page.inner_text("main")


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_context(viewport={"width": 375, "height": 812}).new_page()

    for path in ("/privacy", "/about", "/help"):
        goto(page, path)
        # Every word of the page, closed answers included; line breaks in the source are not spaces.
        words = " ".join(page.locator("main").text_content().split())
        check(f"{path} promises no public profile", "everyone including visitors" not in words and "everyone (even" not in words)
        check(f"{path} says visitors see no profiles", "see no profiles" in words)

    goto(page, "/help")
    page.get_by_text("Who can see my profile?", exact=True).click()
    answer = page.get_by_text("Visitors who are not signed in see no profiles")
    answer.wait_for(state="visible", timeout=10000)
    check("the help answer opens and says so", answer.is_visible())

    goto(page, "/")
    demo = page.get_by_role("radiogroup", name="Who can see my profile")
    demo.scroll_into_view_if_needed()
    page.wait_for_timeout(1500)
    check("the landing page shows two choices", demo.get_by_role("radio").count() == 2)
    demo.get_by_role("radio", name="Only me").click()
    page.wait_for_timeout(700)
    check("choosing one marks it", demo.get_by_role("radio", name="Only me").get_attribute("aria-checked") == "true")
    demo.locator("xpath=..").screenshot(path=str(SHOTS / "privacy-demo.png"))

    goto(page, "/sign-in")
    form = page.locator("main form:visible").first
    form.locator('input[type="email"]').fill("tmp-forms-2@example.com")
    form.locator('input[name="password"]').fill(os.environ["FORMS_PASSWORD"])
    form.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile("/dashboard"), timeout=30000)

    goto(page, "/profile?edit=1")
    group = page.locator('input[name="visibility"]')
    check("the profile form has two choices", group.count() == 2, str(group.count()))
    audit(page, "profile form")
    group.first.scroll_into_view_if_needed()
    page.screenshot(path=str(SHOTS / "privacy-form.png"))
    check("'Verified IIUC members' saves", "Verified IIUC members" in save(page, "iiuc_community"))
    check("'Only me' saves", "Only me" in save(page, "private"))
    browser.close()

print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
