"""Suspending a member and lifting it (D-064, tasks A4 and A5), on a phone.

It changes what people are, so it runs against a throwaway database and not the hosted one:
.github/workflows/browser.yml starts one, fills it with e2e/ci_seed.sql and runs this.
1 is the admin, 2 a graduate with a job and a coming session, 3 a student, 4 a student seen by nobody.
"""
import os
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
PASSWORD = os.environ["FORMS_PASSWORD"]
CONTACT = os.environ.get("NEXT_PUBLIC_CONTACT_EMAIL", "")
SHOTS = pathlib.Path(__file__).parent / "shots"
SHOTS.mkdir(exist_ok=True)
AXE = pathlib.Path(__file__).resolve().parents[1] / "node_modules" / "axe-core" / "axe.min.js"
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
REASON = "The job asked applicants for money."
NOTE = "The company confirmed that it was a mistake."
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


def sign_in(page, n, lands="/dashboard"):
    goto(page, "/sign-in")
    form = page.locator("main form:visible").first
    form.locator('input[type="email"]').fill(f"tmp-forms-{n}@example.com")
    form.locator('input[name="password"]').fill(PASSWORD)
    form.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile(lands), timeout=30000)


def audit(page, name):
    page.wait_for_timeout(1500)  # a page that is still fading in fails on contrast
    page.add_script_tag(content=AXE.read_text(encoding="utf-8"))
    found = page.evaluate("tags => axe.run(document, {runOnly: {type: 'tag', values: tags}}).then(r => r.violations.map(v => v.id))", TAGS)
    check(f"{name}: no accessibility violations", not found, ", ".join(found))
    wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(f"{name}: nothing wider than the phone", wide <= 0, str(wide))
    page.screenshot(path=str(SHOTS / f"safety-{name}.png"), full_page=True)


def text(page):
    return page.inner_text("main")


def member(n):
    return f"/members/e2ef4000-0000-4000-8000-00000000000{n}"


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    def person(n):
        page = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        sign_in(page, n)
        return page

    adm, graduate, student = person(1), person(2), person(3)

    # 1. Before
    check("Home counts suspended members", "Suspended members (0)" in text(adm), text(adm)[:200])
    goto(adm, "/admin/suspended")
    check("an empty list says so", "Nobody is suspended" in text(adm))
    audit(adm, "list-empty")
    goto(student, member(2))
    check("a member sees the graduate's times", "Request a session" in text(student))
    check("and nothing for admins", "For admins" not in text(student))
    goto(student, "/admin/suspended")
    check("a member cannot open the list", "/dashboard" in student.url, student.url)
    goto(adm, member(1))
    check("an admin has no such button for themselves", "For admins" not in text(adm))
    goto(adm, member(4))
    check("an admin opens a member seen by nobody, and is told", "Only admins see this page" in text(adm) and "Check Hidden" in text(adm))
    goto(graduate, "/profile?edit=1")  # left open while they are suspended

    # 2. Suspend
    stale = adm.context.new_page()
    for page in (stale, adm):
        goto(page, member(2))
        page.locator("summary", has_text="Suspend this member").click()
    button = adm.get_by_role("button", name="Suspend this member")
    adm.get_by_label("Reason").fill("   bad   ")
    button.click()
    adm.locator("p[id$='-reason-error']").wait_for(timeout=30000)
    check("too short a reason is refused, and kept", "at least 5 characters" in adm.locator("p[id$='-reason-error']").inner_text()
          and "bad" in adm.get_by_label("Reason").input_value())
    audit(adm, "suspend-form")
    adm.get_by_label("Reason").fill(REASON)
    button.click()
    adm.wait_for_url(re.compile("done=suspend"), timeout=30000)
    adm.get_by_role("button", name="Lift the suspension").wait_for(timeout=30000)
    check("the page says it is done, and by whom", "Suspended. They can read your reason" in text(adm) and "by Check Admin" in text(adm) and REASON in text(adm))
    audit(adm, "suspended-admin-view")
    stale.get_by_label("Reason").fill("The same thing again.")
    stale.get_by_role("button", name="Suspend this member").click()
    stale.locator("p[id$='-reason-error']").wait_for(timeout=30000)
    check("a second admin with an old page is told", "already suspended" in stale.locator("p[id$='-reason-error']").inner_text())
    goto(adm, "/admin/suspended")
    check("the list names them with the reason", "Check Graduate" in text(adm) and REASON in text(adm))
    audit(adm, "list")
    goto(adm, "/dashboard")
    check("Home counts one", "Suspended members (1)" in text(adm))

    # 3. What the suspended member gets
    graduate.locator('textarea[name="bio"]').fill("Written while suspended.")
    graduate.locator("main form:visible").first.locator('button[type="submit"]').first.click()
    graduate.wait_for_url(re.compile("/verify"), timeout=30000)
    graduate.get_by_role("heading", name="Your account is suspended").wait_for(timeout=30000)
    check("a form left open saves nothing and leads to the reason", REASON in text(graduate))
    check("they are not told which admin", "Check Admin" not in graduate.inner_text("body"))
    check("they read whom to write to", bool(CONTACT) and graduate.get_by_role("link", name=CONTACT).get_attribute("href") == f"mailto:{CONTACT}")
    audit(graduate, "suspended")
    for path in ("/dashboard", "/directory", "/sessions", "/jobs", "/jobs/new", "/events", "/events/new", "/profile", "/profile?edit=1", member(3), member(2)):
        goto(graduate, path)
        check(f"{path} leads to the reason", graduate.url.endswith("/verify") and "Your account is suspended" in text(graduate), graduate.url)
    goto(graduate, "/notifications")
    check("their notices say so", "Your account is suspended. Open it to read why." in text(graduate))
    again = browser.new_context(viewport={"width": 375, "height": 812}).new_page()
    sign_in(again, 2, "/verify")
    again.get_by_role("heading", name="Your account is suspended").wait_for(timeout=30000)
    check("signing in again leads there too", REASON in text(again))

    # 4. What others get
    goto(student, "/notifications")
    check("the student is told that the session is cancelled", "A session was cancelled." in text(student))
    goto(student, "/sessions")
    check("there is nothing left to join", "Join the meeting" not in text(student))
    goto(student, "/jobs")
    check("the job is gone", "Check engineer" not in text(student))
    goto(student, "/directory")
    check("Network does not show them", "Check Graduate" not in text(student))
    student.goto(BASE + member(2))
    student.wait_for_load_state("networkidle")
    check("their page is not found", "Check Graduate" not in student.inner_text("body") and "Suspended" not in student.inner_text("body"))

    # 5. Lift
    goto(adm, member(2))
    adm.get_by_label("Why it is lifted").fill(NOTE)
    adm.get_by_role("button", name="Lift the suspension").click()
    adm.wait_for_url(re.compile("done=lift"), timeout=30000)
    adm.locator("summary", has_text="Suspend this member").wait_for(timeout=30000)
    check("the record keeps both steps", "Suspended on" in text(adm) and "Lifted on" in text(adm) and NOTE in text(adm) and REASON in text(adm))
    audit(adm, "lifted")
    goto(graduate, "/dashboard")
    check("the member is back on Home", graduate.url.endswith("/dashboard") and "Welcome back" in text(graduate), graduate.url)
    goto(graduate, "/notifications")
    check("and was told", "Your account is open again." in text(graduate))
    goto(graduate, "/verify")
    check("and is verified again", "You are verified" in text(graduate))
    goto(graduate, "/profile")
    check("what they wrote while suspended was not saved", "Written while suspended" not in text(graduate))
    goto(student, member(2))
    check("their page and times are back", "Check Graduate" in text(student) and "Request this time" in text(student))

    check("no page errors", not errors, "; ".join(errors)[:300])
    browser.close()

print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
