"""The section names in the menus and page headings (D-054, D-056).

    NAMES_EMAIL=... NAMES_PASSWORD=... python e2e/names.py     # against a server on :3000

Needs a temporary verified, onboarded account, seeded with SQL and deleted afterwards.
"""
import os
import re
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
EMAIL, PASSWORD = os.environ["NAMES_EMAIL"], os.environ["NAMES_PASSWORD"]
OLD = re.compile(r"\bDashboard\b|\bdashboard\b|\bDirectory\b|\bdirectory\b")
failed = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))
    if not ok:
        failed.append(name)


def goto(page, path):
    page.goto(BASE + path, wait_until="networkidle")
    page.get_by_role("heading", level=1).first.wait_for(timeout=20000)
    page.wait_for_timeout(1000)


def no_old_words(page, path):
    found = sorted(set(OLD.findall(page.inner_text("body"))))
    check(f"{path} no longer says dashboard or directory", not found, ", ".join(found))


def nav_names(page):
    nav = page.locator("nav[aria-label='Main']:visible").first
    return [" ".join(t.split()) for t in nav.get_by_role("link").all_inner_texts() if t.strip()]


with sync_playwright() as p:
    browser = p.chromium.launch()

    # Signed out: the landing header and the reading pages.
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    goto(page, "/")
    header = page.locator("header").first.inner_text()
    check("public header says Network and Mentoring", "Network" in header and "Mentoring" in header, " ".join(header.split()))
    for path in ("/", "/about", "/help", "/privacy", "/sign-up", "/sign-in"):
        goto(page, path)
        no_old_words(page, path)

    page.goto(f"{BASE}/sign-in")
    page.wait_for_timeout(1500)
    form = page.locator("main form:visible").first
    form.locator('input[type="email"]').fill(EMAIL)
    form.locator('input[name="password"]').fill(PASSWORD)
    form.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile(r"/dashboard"), timeout=30000)

    wanted = ["Home", "Network", "Mentoring", "Events", "Jobs"]
    goto(page, "/dashboard")
    got = nav_names(page)
    check("top menu reads Home, Network, Mentoring, Events, Jobs", got[:5] == wanted, ", ".join(got))
    page.set_viewport_size({"width": 768, "height": 900})
    goto(page, "/events")
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check("the five-item menu fits at 768 px", wide <= 0, f"{wide}px over")
    page.set_viewport_size({"width": 1280, "height": 900})
    for path, title in (("/dashboard", "Home"), ("/directory", "Network"), ("/sessions", "Mentoring"), ("/events", "Events")):
        goto(page, path)
        check(f"{path} tab title", page.title().startswith(title), page.title())
        if path != "/dashboard":  # the home page greets the member by name
            h1 = " ".join(page.get_by_role("heading", level=1).first.inner_text().split())
            check(f"{path} heading is {title}", h1 == title, h1)
    for path in ("/dashboard", "/directory", "/sessions", "/profile", "/notifications", "/events", "/jobs", "/verify"):
        goto(page, path)
        no_old_words(page, path)

    page.set_viewport_size({"width": 375, "height": 800})
    goto(page, "/dashboard")
    got = nav_names(page)
    check("phone menu reads Home, Network, Mentoring, Jobs, Profile", got == ["Home", "Network", "Mentoring", "Jobs", "Profile"], ", ".join(got))
    for path in ("/dashboard", "/directory", "/sessions", "/events"):
        goto(page, path)
        wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check(f"{path} fits at 375 px", wide <= 0, f"{wide}px over")

    browser.close()

print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
