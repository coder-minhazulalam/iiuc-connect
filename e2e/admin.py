"""The admin overview and the admin record (task C4b), on a phone.

Runs against the throwaway database of .github/workflows/browser.yml, filled with e2e/ci_seed.sql and
then e2e/admin_seed.sql. 1 is the admin, 3 a student who was suspended and let back, 4 stays suspended,
5 never asked to be verified, 6 was approved and then refused as a graduate, 7 left, 8 waits.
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
failed = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""), flush=True)
    if not ok:
        failed.append(name)


def settle(page):
    page.wait_for_load_state("networkidle")
    page.get_by_role("heading", level=1).first.wait_for(timeout=30000)
    page.wait_for_timeout(1200)


def goto(page, path):
    page.goto(BASE + path)
    settle(page)


def text(page):
    return page.inner_text("main")


def text_of(page, path):
    goto(page, path)
    return text(page)


def sign_in(page, n):
    goto(page, "/sign-in")
    form = page.locator("main form:visible").first
    form.locator('input[type="email"]').fill(f"tmp-forms-{n}@example.com")
    form.locator('input[name="password"]').fill(PASSWORD)
    form.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile("/dashboard"), timeout=30000)
    settle(page)


def audit(page, name):
    page.wait_for_timeout(1500)  # a page that is still fading in fails on contrast
    page.add_script_tag(content=AXE.read_text(encoding="utf-8"))
    found = page.evaluate("tags => axe.run(document, {runOnly: {type: 'tag', values: tags}}).then(r => r.violations.map(v => v.id))", TAGS)
    check(f"{name}: no accessibility violations", not found, ", ".join(found))
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(f"{name}: nothing wider than the phone", wide <= 0, str(wide))
    page.screenshot(path=str(SHOTS / f"admin-{name}.png"), full_page=True)


def follow(page, name, path):
    page.locator("main").get_by_role("link", name=name, exact=True).first.click()
    page.wait_for_url(re.compile(re.escape(path) + "$"), timeout=30000)
    settle(page)


def view(page, name):
    goto(page, "/admin/audit" + ("" if name == "decisions" else f"?view={name}"))
    return text(page)


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    def person(n=None):
        page = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        if n:
            sign_in(page, n)
        return page

    adm = person(1)

    # 1. The overview counts as Home does, and every link opens.
    home = text(adm)
    on_home = {
        "Members to verify": re.search(r"Members to verify \((\d+)\)", home),
        "Events to check": re.search(r"Events to check \((\d+)\)", home),
        "Open reports": re.search(r"Reports \((\d+)\)", home),
        "Suspended members": re.search(r"Suspended members \((\d+)\)", home),
    }
    follow(adm, "Admin overview", "/admin")
    for label, found in on_home.items():
        tile = adm.locator("main li", has=adm.get_by_role("link", name=label, exact=True)).inner_text()
        shown = re.search(r"\d+", tile)
        check(f"{label}: the same number as on Home, and not nothing", bool(found and shown) and found[1] == shown[0] != "0",
              f"{found and found[1]} / {tile!r}")
    body = text(adm)
    check("the latest decisions are there", "Check Applicant: refused as a graduate" in body and "See the whole record" in body, body[:600])
    audit(adm, "overview")
    for label, path, title in [("Members to verify", "/admin/verifications", "Verification requests"),
                               ("Events to check", "/admin/events", "Events to check"), ("Open reports", "/admin/reports", "Reports"),
                               ("Suspended members", "/admin/suspended", "Suspended members"),
                               ("Student directory", "/admin/directory", "Student directory"),
                               ("See the whole record", "/admin/audit", "Admin record")]:
        goto(adm, "/admin")
        follow(adm, label, path)
        heading = adm.get_by_role("heading", level=1).first.inner_text()
        check(f"{label} opens", " ".join(heading.split()) == title and "We could not load" not in text(adm), f"{heading!r}")

    # 2 and 3. Each thing that happened, in its view.
    body = view(adm, "decisions")
    check("an approval, with the admin", "Check Applicant: approved as a student" in body and "By Check Admin" in body, body[:600])
    check("a refused graduate claim of a verified student, with its note",
          "Check Applicant: refused as a graduate" in body and "The certificate is not readable." in body)
    check("the decision about someone who left is gone", "The leaver card" not in body)
    audit(adm, "decisions")
    body = view(adm, "status")
    check("the log shows a verification", "Check Applicant: verified as a student" in body, body[:600])
    check("a refusal stays without the name", "A member who has left: claim refused" in body and "The leaver card is not readable." in body
          and "Check Leaver" not in body)
    check("a suspension and its lifting, pointing to Suspensions",
          "Check Student: suspended" in body and "Check Student: suspension lifted" in body and "Who and why: see Suspensions" in body)
    check("without confirmations and claims sent", "confirmed their email" not in body and "sent a claim" not in body)
    audit(adm, "status")
    body = view(adm, "suspensions")
    check("suspensions with the admin and the reason",
          all(s in body for s in ["Check Student: suspension lifted", "Check Hidden: suspended", "By Check Admin",
                                  "Sent the same message to many members."]), body[:600])
    audit(adm, "suspensions")
    body = view(adm, "events")
    check("an event decision, without who decided", "Check get-together: approved" in body and "By " not in body, body[:600])
    audit(adm, "events")

    # 4. Thirty rows of one moment, 25 to a page.
    first = re.findall(r"Tie \d\d", view(adm, "sections"))
    check("the first page holds 25", len(first) == 25, str(len(first)))
    audit(adm, "sections")
    adm.locator("main").get_by_role("link", name="Older", exact=True).click()
    adm.wait_for_url(re.compile("before="), timeout=30000)
    settle(adm)
    second = re.findall(r"Tie \d\d", text(adm))
    check("Older shows the other five, none lost or repeated", len(second) == 5 and len(set(first + second)) == 30, f"{len(second)}, {len(set(first + second))}")
    check("and ends there", adm.locator("main").get_by_role("link", name="Older", exact=True).count() == 0)
    follow(adm, "Back to the newest", "/admin/audit?view=sections")
    check("back to the newest", len(re.findall(r"Tie \d\d", text(adm))) == 25)
    body = text_of(adm, "/admin/audit?view=sections&before=nonsense")
    check("a made-up place in the list opens the newest", len(re.findall(r"Tie \d\d", body)) == 25 and "could not load" not in body)

    # 5. Nobody else.
    for n, who in [(3, "a student"), (5, "an unverified member")]:
        page = person(n)
        check(f"{who} has no link on Home", page.get_by_role("link", name="Admin overview").count() == 0)
        for path in ["/admin", "/admin/audit", "/admin/audit?view=suspensions"]:
            goto(page, path)
            check(f"{who} is sent away from {path}", "/dashboard" in page.url, page.url)
    visitor = person()
    for path in ["/admin", "/admin/audit"]:
        goto(visitor, path)
        check(f"a visitor is sent to sign in from {path}", "/sign-in" in visitor.url, visitor.url)

    check("no errors in the pages", not errors, "; ".join(errors[:3]))
    browser.close()

print(f"\n{len(failed)} failed")
sys.exit(1 if failed else 0)
