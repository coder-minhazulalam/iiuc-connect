"""Closing the loop (D-062): a student graduates, and either person closes a session.

    FORMS_PASSWORD=... python e2e/loop.py     # against a server on :3000

Uses the lasting accounts. Run the two loop blocks of e2e/test_accounts.sql, before and after.
1 is the admin and the mentor, 2 the mentee, 3 the student who graduated.
"""
import os
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
PASSWORD = os.environ["FORMS_PASSWORD"]
SHOTS = pathlib.Path(__file__).parent / "shots"
SHOTS.mkdir(exist_ok=True)
AXE = pathlib.Path(__file__).resolve().parents[1] / "node_modules" / "axe-core" / "axe.min.js"
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
ID = "DEMO-E2E-9"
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


def sign_in(page, n):
    goto(page, "/sign-in")
    form = page.locator("main form:visible").first
    form.locator('input[type="email"]').fill(f"tmp-forms-{n}@example.com")
    form.locator('input[name="password"]').fill(PASSWORD)
    form.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile("/dashboard"), timeout=30000)


def audit(page, name):
    page.add_script_tag(content=AXE.read_text(encoding="utf-8"))
    found = page.evaluate("tags => axe.run(document, {runOnly: {type: 'tag', values: tags}}).then(r => r.violations.map(v => v.id))", TAGS)
    check(f"{name}: no accessibility violations", not found, ", ".join(found))
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(f"{name}: nothing wider than the phone", wide <= 0, str(wide))
    page.screenshot(path=str(SHOTS / f"loop-{name}.png"), full_page=True)


def text(page):
    return page.inner_text("main")


def certificate(page, year):
    form = page.locator("main form").filter(has=page.get_by_label("Photo or scan"))
    form.get_by_label(re.compile("^Year you graduated")).fill(year)
    form.get_by_label("Photo or scan").set_input_files({"name": "c.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4\n" + b"0" * 200})
    form.get_by_role("button", name="Send for review").click()
    return form


def answer(page, starts_with, button):
    page.get_by_role("button", name=button, exact=True).first.click()
    page.get_by_text(starts_with).first.wait_for(timeout=30000)


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    def person(n):
        page = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        sign_in(page, n)
        return page

    new, adm, mentee = person(3), person(1), person(2)

    # 1. A verified student says they graduated
    goto(new, "/verify")
    check("a verified student is asked whether they graduated", new.get_by_role("link", name="I have graduated").count() == 1)
    audit(new, "verified")
    new.get_by_role("link", name="I have graduated").click()
    new.get_by_role("heading", name="Tell us you graduated").wait_for(timeout=30000)
    new.wait_for_timeout(1000)
    for name in ("fullName", "affiliation", "studentId", "batch", "section"):
        check(f"{name} is not asked again", new.locator(f"main [name={name}]").count() == 0)
    check("an ID card is not offered as proof", "Student ID card" not in new.locator("[name=documentKind]").inner_text())
    audit(new, "graduating")
    certificate(new, "1900")
    new.locator("p[id$='-year-error']").wait_for(timeout=30000)
    check("a wrong year is refused", "year you graduated" in new.locator("p[id$='-year-error']").inner_text())
    certificate(new, "2026")
    new.get_by_role("heading", name="Your graduation is being checked").wait_for(timeout=40000)
    check("what was sent holds the recorded ID, batch and section", ID in text(new) and "999" in text(new) and "ZF" in text(new), text(new)[:300])
    audit(new, "waiting")
    goto(new, "/directory")
    check("they are still let in as a verified student", "/directory" in new.url and "Verify" not in new.locator("h1").inner_text(), new.url)

    # 2. The admin is told, and refuses, then approves
    goto(adm, "/dashboard")
    check("Home counts members to verify", re.search(r"Members to verify \([1-9]", text(adm)) is not None)
    goto(adm, "/notifications")
    check("the admin has a notice", "verif" in text(adm).lower())
    audit(adm, "admin-notices")

    def decide(button, note=""):
        goto(adm, "/admin/verifications")
        card = adm.locator("li").filter(has=adm.get_by_text(ID)).first
        check("the queue says they are already a student", "Already verified as a student" in card.inner_text())
        if button == "Reject":
            audit(adm, "queue")
        if note:
            card.get_by_label("Note to the member").fill(note)
        if button == "Approve":
            with adm.context.expect_page() as doc:
                card.get_by_role("link", name=re.compile("opens in a new tab")).click()
            doc.value.close()
        card.get_by_role("button", name=button, exact=True).click()
        if button == "Approve":
            card.get_by_role("button", name="Yes, approve").click()
        adm.get_by_text(ID).first.wait_for(state="detached", timeout=30000)

    decide("Reject", "The scan is too blurred.")
    goto(new, "/notifications")
    check("the refusal reaches them", "not approved" in text(new), text(new)[:300])
    goto(new, "/verify")
    check("they read why and are still verified", "too blurred" in text(new) and "You are verified" in text(new))
    audit(new, "refused")
    goto(new, "/verify?graduated=1")
    certificate(new, "2026")
    new.get_by_role("heading", name="Your graduation is being checked").wait_for(timeout=40000)
    new.get_by_role("button", name="Withdraw this request").click()
    new.get_by_role("heading", name="You are verified").wait_for(timeout=30000)
    check("withdrawing leaves them verified", "Have you graduated?" in text(new))
    goto(new, "/verify?graduated=1")
    certificate(new, "2026")
    new.get_by_role("heading", name="Your graduation is being checked").wait_for(timeout=40000)
    decide("Approve")
    goto(new, "/verify")
    check("approved: a graduate, not asked again", "You are verified" in text(new) and "Have you graduated?" not in text(new))
    goto(new, "/jobs/new")
    check("a graduate can post a job", "/jobs/new" in new.url and new.get_by_label("Title").count() >= 1, new.url)

    # 3. Closing a session from either side
    goto(mentee, "/sessions")
    goto(adm, "/sessions")  # opened before the mentee answers
    check("both people are asked", mentee.get_by_role("button", name="It took place").count() == 2 and adm.get_by_role("button", name="It took place").count() == 2)
    for who, page in (("mentee", mentee), ("mentor", adm)):
        check(f"nothing is left to join or cancel: {who}", page.get_by_role("button", name="Cancel session").count() == 0 and "Join the meeting" not in text(page))
    audit(mentee, "ended")
    answer(mentee, "Saved. Thank you", "It took place")
    check("the mentee's answer closes it", mentee.get_by_role("button", name="It took place").count() == 1 and "Completed" in text(mentee))
    answer(adm, "This session was already closed", "It did not take place")
    check("the first answer stands", adm.get_by_role("button", name="It took place").count() == 1 and "Completed" in text(adm))
    answer(adm, "Saved. Thank you", "It did not take place")
    check("the mentor is named as the one who said so", "You said it did not take place" in text(adm))
    goto(mentee, "/sessions")
    check("the mentee reads who said so", "said it did not take place" in text(mentee) and "You said" not in text(mentee))
    audit(mentee, "closed")

    check("no page errors", not errors, "; ".join(errors)[:300])
    browser.close()

print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
