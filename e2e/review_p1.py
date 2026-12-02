"""The first-priority findings of the 3 December review, checked in the running app (D-052).

    P1_ADMIN_PASSWORD=... python e2e/review_p1.py      # against a server on :3000

Needs, seeded with SQL and deleted afterwards: an admin (tmp-p1-admin@example.com, verified,
visibility private, in no session or request) and one pending verification request from another
account whose document row points at a file that exists. Nothing is approved: the run stops at the
confirmation.
"""
import os
import re
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
ADMIN = ("tmp-p1-admin@example.com", os.environ["P1_ADMIN_PASSWORD"])
APPLICANT = "P1 Applicant"
failed = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))
    if not ok:
        failed.append(name)


def goto(page, path):
    page.goto(BASE + path, wait_until="networkidle")
    page.get_by_role("heading", level=1).wait_for(timeout=20000)
    page.wait_for_timeout(1200)


def section(page, heading):
    return page.locator("main section").filter(has=page.get_by_role("heading", name=heading, exact=True))


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"{BASE}/sign-in")
    page.wait_for_timeout(1500)
    form = page.locator("main form:visible").first
    form.locator('input[type="email"]').fill(ADMIN[0])
    form.locator('input[name="password"]').fill(ADMIN[1])
    form.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile(r"/dashboard"), timeout=30000)

    # 1. An admin sees only their own sessions and requests.
    goto(page, "/sessions")
    for heading in ("Your requests", "Your sessions"):
        n = section(page, heading).locator("ul > li").count()
        check(f"admin with none sees none under '{heading}'", n == 0, f"{n} listed")
    check("no meeting link for other people's sessions", page.get_by_role("link", name=re.compile("Join the meeting")).count() == 0)
    goto(page, "/dashboard")
    # the card, not the whole section: "Your profile" beside it has its own list
    card = page.get_by_role("heading", name="Coming up").locator("xpath=..")
    n = card.locator("ul > li").count()
    check("dashboard 'Coming up' lists no strangers' sessions", n == 0 and "No sessions booked yet" in card.inner_text(), f"{n} listed")

    # 2. The reading pages say that admins can read requests, feedback and applications.
    for path, labels in (("/privacy", ("A job application and its message", "Session requests and feedback")),
                         ("/about", ("Session requests",))):
        goto(page, path)
        for label in labels:
            term = page.get_by_text(label, exact=True).first
            text = term.locator("xpath=..").inner_text()
            check(f"{path}: '{label}' mentions admins", "admin" in text.lower(), " ".join(text.split()))

    # 3. A nonsense search is not presented as a match; a real one is.
    goto(page, "/directory?q=zzzzqqq")
    status = page.locator("main p[role=status]").first.inner_text()
    check("nonsense search is not counted as a match", status.startswith("No exact match") or status == "0 members", status)
    goto(page, "/directory?q=python")
    status = page.locator("main p[role=status]").first.inner_text()
    check("a real search still counts its matches", re.match(r"\d+ members?", status) is not None, status)

    # 4. Approving takes an opened document and a second, named step.
    goto(page, "/admin/verifications")
    card = page.locator("main li").filter(has=page.get_by_role("heading", name=APPLICANT))
    card.get_by_role("button", name="Approve", exact=True).click()
    page.wait_for_timeout(2500)
    check("one tap does not approve", card.count() == 1 and "Open the document" in card.inner_text(), " ".join(card.inner_text().split())[:120] if card.count() else "request gone")
    if card.count():
        with ctx.expect_page() as popup:
            card.get_by_role("link", name=re.compile("Student ID card")).click()
        popup.value.close()
        card.get_by_role("button", name="Approve", exact=True).click()
        page.wait_for_timeout(800)
        text = card.inner_text()
        check("after opening it, a confirmation names the member and ID", f"Approve {APPLICANT}" in text and "P1TEST001" in text)
        check("the confirmation offers a way back", card.get_by_role("button", name="Go back").count() == 1)
        if card.get_by_role("button", name="Go back").count():
            card.get_by_role("button", name="Go back").click()
            check("going back leaves the request waiting", card.get_by_role("button", name="Approve", exact=True).count() == 1)

    check("no page errors", not errors, " | ".join(errors[:3]))
    browser.close()

print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
