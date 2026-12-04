"""Reports, closing a job, suspending, lifting, deleting an account and the rules (D-064, tasks A4 to A11), on a phone.

It changes what people are, so it runs against a throwaway database and not the hosted one:
.github/workflows/browser.yml starts one, fills it with e2e/ci_seed.sql and runs this.
1 is the admin, 2 a graduate with two jobs, an event and a coming session, 3 a student, 4 a student seen by
nobody who asked the graduate for a time.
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
JOB = "/jobs/e2ef4000-0000-4000-8000-0000000000b2"
EVENT = "/events/e2ef4000-0000-4000-8000-0000000000c1"
WHY_CLOSED = "It asks applicants for money before an interview."
DONE = "Closed the job and wrote to the poster."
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


def text_of(page, path):
    goto(page, path)
    return text(page)


def member(n):
    return f"/members/e2ef4000-0000-4000-8000-00000000000{n}"


def report(page, reason, note=""):
    """Fills the form that is open and sends it."""
    page.get_by_role("heading", level=1, name=re.compile("^Report this")).wait_for(timeout=30000)
    page.wait_for_timeout(1000)
    page.get_by_label(reason).check()
    page.get_by_label("What happened").fill(note)
    page.get_by_role("button", name="Send report").click()


def delete(page, password, says):
    """Sends the delete form and waits for the answer."""
    page.get_by_label("Your password").fill(password)
    page.get_by_role("button", name="Delete my account").click()
    page.wait_for_timeout(300)
    page.get_by_role("button", name="Delete my account").wait_for(timeout=30000)  # not "Deleting…" any more
    error = page.locator("p[id$='-password-error']", has_text=says)
    error.wait_for(timeout=30000)
    return error.count() == 1


def sent(page):
    page.get_by_text("Your report was sent.").wait_for(timeout=30000)
    return page.get_by_role("button", name="Send report").count() == 0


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

    # 2. Reports
    check("Home counts reports", "Reports (0)" in text_of(adm, "/dashboard"))
    goto(adm, "/admin/reports")
    check("an empty queue says so", "No reports are waiting" in text(adm))
    audit(adm, "reports-empty")
    goto(student, "/admin/reports")
    check("a member cannot open the queue", "/dashboard" in student.url, student.url)

    goto(student, JOB)
    check("a member has no button to close someone's job", student.locator("summary", has_text="Close this job").count() == 0)
    student.get_by_role("link", name="Report this job").click()
    report(student, "Something else")
    student.locator("p[id$='-note-error']").wait_for(timeout=30000)
    check("something else needs words, and the choice is kept", "Say in a few words" in text(student) and student.get_by_label("Something else").is_checked())
    audit(student, "report-form")
    report(student, "Spam or scam", "They want 500 taka first.")
    check("a job is reported, and the answer takes the form's place", sent(student))
    check("the answer has the keyboard", student.evaluate("document.activeElement.innerText.includes('Your report was sent')"))
    audit(student, "report-sent")
    student.get_by_role("link", name="Back to the job").click()
    student.wait_for_url(re.compile(JOB), timeout=30000)
    goto(student, JOB.replace("/jobs/", "/report/job/"))
    report(student, "Offensive content")
    student.get_by_text("You have already reported this").wait_for(timeout=30000)
    check("a second report is refused in plain words", "has not finished with it yet" in text(student))
    goto(student, EVENT)
    student.get_by_role("link", name="Report this event").click()
    report(student, "False identity")
    check("an event is reported without a word more", sent(student))
    goto(student, member(1))
    student.get_by_role("link", name="Report this member").click()
    report(student, "Harassment or threats", "About the admin.")
    check("a member is reported, here the admin", sent(student))

    goto(graduate, JOB)
    check("nobody is asked to report their own job", graduate.get_by_role("link", name="Report this job").count() == 0)
    goto(graduate, "/sessions")
    graduate.get_by_role("link", name=re.compile("Report this person")).last.click()
    graduate.get_by_role("heading", level=1, name="Report this member").wait_for(timeout=30000)
    check("someone seen by nobody is not named on the form", "Check Hidden" not in text(graduate))
    report(graduate, "Harassment or threats", "Their request was rude.")
    check("but can be reported by who they wrote to", sent(graduate))
    check("the reported graduate is told nothing", "report" not in text_of(graduate, "/notifications").lower())

    check("Home counts three and not the one about the admin", "Reports (3)" in text_of(adm, "/dashboard"), text(adm)[:300])
    check("the admin has a notice", "A report is waiting to be read." in text_of(adm, "/notifications"))
    goto(adm, "/admin/reports")
    check("nor does the queue show it", "About the admin" not in text(adm) and "Waiting (3)" in text(adm))
    check("it shows who sent what", "Check Student" in text(adm) and "They want 500 taka first." in text(adm) and "Their request was rude." in text(adm))
    adm.locator("summary", has_text="What it said").first.click()
    adm.wait_for_timeout(800)  # it glides open
    check("and what the job said", "Send 500 taka before the interview" in text(adm))
    audit(adm, "reports")

    adm.get_by_role("link", name="Open the job").click()
    adm.wait_for_url(re.compile(JOB), timeout=30000)
    adm.locator("summary", has_text="Close this job").click()
    adm.get_by_label("Reason").fill(WHY_CLOSED)
    audit(adm, "job-close-form")
    adm.get_by_role("button", name="Close this job").click()
    adm.wait_for_url(re.compile("takendown"), timeout=30000)
    adm.get_by_text("An admin closed this job.").wait_for(timeout=30000)
    check("the job is closed with the reason", WHY_CLOSED in text(adm) and adm.locator("summary", has_text="Close this job").count() == 0)
    check("members no longer see it", "Check fee collector" not in text_of(student, "/jobs") and "Check engineer" in text(student))
    check("the poster is told", "An admin closed your job." in text_of(graduate, "/notifications"))
    goto(graduate, JOB)
    check("reads why, not who, and cannot open it again", WHY_CLOSED in text(graduate) and "Check Admin" not in text(graduate)
          and graduate.get_by_role("button", name="Reopen this job").count() == 0)
    audit(graduate, "job-closed-poster")

    goto(student, JOB)
    check("others find a closed job gone, inside the app", "page is not here" in text(student) and student.locator("main").count() == 1 and student.get_by_role("link", name="Sign in").count() == 0)
    audit(student, "gone")
    goto(adm, "/admin/reports")
    card = adm.locator("li").filter(has=adm.get_by_role("heading", name="Check fee collector"))
    card.get_by_label("What you did about it").fill("ok   ")
    card.get_by_role("button", name="Close this report").click()
    card.locator("p[id$='-reason-error']").wait_for(timeout=30000)
    check("a report is not closed without a note", "at least 5 characters" in card.inner_text())
    card.get_by_label("What you did about it").fill(DONE)
    card.get_by_role("button", name="Close this report").click()
    adm.wait_for_url(re.compile("done=1"), timeout=30000)
    adm.get_by_role("heading", name="Waiting (2)").wait_for(timeout=30000)
    check("it moves to the closed ones with the note", DONE in text(adm) and "by Check Admin" in text(adm))
    audit(adm, "reports-closed")
    check("the one who sent it is told, without the note", "An admin looked at your report." in text_of(student, "/notifications") and DONE not in text(student))

    # 3. Suspend
    goto(graduate, "/profile?edit=1")  # left open while they are suspended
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

    # 4. What the suspended member gets
    graduate.locator('textarea[name="bio"]').fill("Written while suspended.")
    graduate.locator("main form:visible").first.locator('button[type="submit"]').first.click()
    graduate.wait_for_url(re.compile("/verify"), timeout=30000)
    graduate.get_by_role("heading", name="Your account is suspended").wait_for(timeout=30000)
    check("a form left open saves nothing and leads to the reason", REASON in text(graduate))
    check("they are not told which admin", "Check Admin" not in graduate.inner_text("body"))
    check("they read whom to write to", bool(CONTACT) and graduate.get_by_role("link", name=CONTACT).get_attribute("href") == f"mailto:{CONTACT}")
    audit(graduate, "suspended")
    for path in ("/dashboard", "/directory", "/sessions", "/jobs", "/jobs/new", "/events", "/events/new", "/profile", "/profile?edit=1", member(3), member(2), "/report/member/" + member(3)[9:]):
        goto(graduate, path)
        check(f"{path} leads to the reason", graduate.url.endswith("/verify") and "Your account is suspended" in text(graduate), graduate.url)
    goto(graduate, "/notifications")
    check("their notices say so", "Your account is suspended. Open it to read why." in text(graduate))
    again = browser.new_context(viewport={"width": 375, "height": 812}).new_page()
    sign_in(again, 2, "/verify")
    again.get_by_role("heading", name="Your account is suspended").wait_for(timeout=30000)
    check("signing in again leads there too", REASON in text(again))

    # 5. What others get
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

    # 6. Lift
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

    # 7. The rules
    visitor = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True).new_page()
    visitor.on("pageerror", lambda e: errors.append(str(e)))
    goto(visitor, "/sign-up")
    audit(visitor, "sign-up")
    visitor.get_by_role("link", name="the rules").click()
    visitor.get_by_role("heading", level=1, name="The rules").wait_for(timeout=30000)
    check("a visitor opens the rules from sign-up", "/rules" in visitor.url and "Be who you say you are" in text(visitor))
    visitor.mouse.wheel(0, 4000)
    audit(visitor, "rules")
    check("the footer links to them", visitor.locator("footer").get_by_role("link", name="Rules").get_attribute("href") == "/rules")
    goto(student, "/report/member/" + member(2)[9:])
    check("so does the report form", student.get_by_role("link", name="Read the rules").get_attribute("href") == "/rules")

    # 8. Deleting an account
    goto(visitor, "/profile/delete")
    check("a visitor is asked to sign in first", "/sign-in" in visitor.url, visitor.url)
    goto(adm, "/profile/delete")
    check("the only admin cannot go", delete(adm, PASSWORD, "You are the only admin"))

    goto(student, member(2))
    student.locator("summary, button", has_text="Request this time").first.click()
    student.wait_for_timeout(800)
    student.locator('[name="goal"]:visible').first.fill("A goal for a browser check")
    student.locator('[name="question1"]:visible').first.fill("A question?")
    student.locator("form:visible", has=student.locator('[name="goal"]')).first.locator('button[type="submit"]').click()
    student.wait_for_timeout(4000)
    check("the student has asked the graduate for a time", "Waiting" in text_of(student, "/sessions") or "waiting" in text(student), text(student)[:300])
    before = text_of(graduate, "/notifications").count("cancelled")

    goto(student, "/profile")
    student.get_by_role("link", name="Delete your account").click()
    student.get_by_role("heading", level=1, name="Delete your account").wait_for(timeout=30000)
    check("the page says what goes and what stays", "What goes" in text(student) and "What stays" in text(student))
    check("a wrong password deletes nothing", delete(student, "not the password", "That is not your password"))
    audit(student, "delete-form")
    check("the password is not kept in the form", student.get_by_label("Your password").input_value() == "")
    student.get_by_label("Your password").fill(PASSWORD)
    student.get_by_role("button", name="Delete my account").click()
    student.wait_for_url(re.compile("notice=deleted"), timeout=30000)
    student.get_by_text("Your account is deleted.").wait_for(timeout=30000)
    check("the right one deletes it and says so", "/sign-in" in student.url)
    audit(student, "deleted")
    check("they are signed out", not [c for c in student.context.cookies() if c["name"].startswith("sb-")])
    goto(student, "/dashboard")
    check("and every page asks to sign in", "/sign-in" in student.url, student.url)
    form = student.locator("main form:visible").first
    form.locator('input[type="email"]').fill("tmp-forms-3@example.com")
    form.locator('input[name="password"]').fill(PASSWORD)
    form.locator('button[type="submit"]').click()
    student.locator("p[role=alert]").first.wait_for(timeout=30000)
    check("the old email and password open nothing", "/sign-in" in student.url)
    check("the graduate is told that the request is cancelled", text_of(graduate, "/notifications").count("cancelled") == before + 1)
    check("the report they sent stays without their name", "Check Student" not in text_of(adm, "/admin/reports") and "False identity" in text(adm))

    goto(graduate, "/profile/delete")
    for n in range(4):
        check(f"wrong password {n + 1}", delete(graduate, f"wrong {n}", "That is not your password"))
        graduate.wait_for_timeout(1500)
    check("wrong password 5 makes them wait", delete(graduate, "wrong 4", "Too many wrong passwords"))
    graduate.wait_for_timeout(1500)
    check("after that, the right one is refused too", delete(graduate, PASSWORD, "Too many wrong passwords"))
    check("and the account is still there", "Check Graduate" in text_of(graduate, "/profile"))

    check("no page errors", not errors, "; ".join(errors)[:300])
    browser.close()

print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
