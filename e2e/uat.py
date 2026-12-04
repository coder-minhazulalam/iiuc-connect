"""Rehearses docs/uat/UAT_Kit.md: every card, once as a student and once as a graduate, on a phone screen.

    FORMS_PASSWORD=... python e2e/uat.py     # against a server on :3000

Runs in the throwaway database of .github/workflows/browser.yml (git push origin HEAD:check/all), with the
made-up members and events of supabase/demo/ and the accounts of docs/uat/accounts_setup.sql. It starts at Home
and clicks, as a person would. It shows that each card can be finished, not that people will find the way.
"""
import os
import pathlib
import re
import sys
import time

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
PASSWORD = os.environ["FORMS_PASSWORD"]
SHOTS = pathlib.Path(__file__).parent / "shots"
SHOTS.mkdir(exist_ok=True)
PICTURE = {"name": "card.png", "mimeType": "image/png", "buffer": b"\x89PNG\r\n\x1a\n" + b"0" * 300}
EVENT = "CSE alumni and students evening"
PLACE = "Central auditorium lobby"
LINK = "https://meet.example.com/uat"
failed = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""), flush=True)
    if not ok:
        failed.append(name)


def settle(page):
    page.wait_for_load_state("networkidle")
    page.locator("h1:visible").first.wait_for(timeout=30000)
    page.wait_for_timeout(1200)


def home(page):
    page.goto(BASE + "/dashboard")
    settle(page)


def tab(page, name):
    """The bar at the bottom of the phone."""
    page.locator("nav:visible").get_by_role("link", name=name, exact=True).last.click()
    page.wait_for_timeout(1500)
    settle(page)


def shot(page, name):
    page.screenshot(path=str(SHOTS / f"uat-{name}.png"), full_page=True)


def text(page):
    return page.inner_text("main")


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    def person(email):
        page = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True).new_page()
        page.on("pageerror", lambda e: errors.append(f"{email}: {e}"))
        page.goto(BASE + "/sign-in")
        settle(page)
        form = page.locator("main form:visible").first
        form.locator('input[type="email"]').fill(email)
        form.locator('input[name="password"]').fill(PASSWORD)
        form.locator('button[type="submit"]').click()
        page.wait_for_url(re.compile("/dashboard"), timeout=30000)
        settle(page)
        return page

    admin = person("tmp-forms-1@example.com")

    def card1(page, who, n, student):
        shot(page, f"{who}-1-home")
        page.get_by_role("link", name="Verify my IIUC affiliation").first.click()
        page.get_by_label("Student ID").wait_for(timeout=30000)
        page.wait_for_timeout(1000)
        check(f"{who} 1: the name is filled in already", page.get_by_label("Full name").input_value() == f"Test Person {n}")
        page.get_by_label("A current student" if student else "A graduate").check()
        page.get_by_label("Student ID").fill(f"DEMO-UAT-0{n}")
        page.get_by_label("Batch").fill("998")
        if student:
            page.get_by_label("Section").fill("4DM")
        else:
            page.get_by_label("Year you graduated").fill("2022")
        page.get_by_label("Photo or scan").set_input_files(PICTURE)
        shot(page, f"{who}-1-form")
        page.get_by_role("button", name="Send for review").click()
        page.get_by_role("heading", name="Your request is being reviewed").wait_for(timeout=40000)
        check(f"{who} 1: the claim is sent", True)
        # The observer approves it.
        home(admin)
        admin.get_by_role("link", name=re.compile("^Members to verify")).first.click()
        item = admin.locator("li").filter(has=admin.get_by_text(f"DEMO-UAT-0{n}")).first
        item.wait_for(timeout=30000)
        admin.wait_for_timeout(1000)
        with admin.context.expect_page() as doc:
            item.get_by_role("link", name=re.compile("opens in a new tab")).click()
        doc.value.close()
        item.get_by_role("button", name="Approve", exact=True).click()
        item.get_by_role("button", name="Yes, approve").click()
        admin.get_by_text(f"DEMO-UAT-0{n}").first.wait_for(state="detached", timeout=30000)
        home(page)
        check(f"{who} 1: Home no longer asks them to verify", page.get_by_role("link", name="Verify my IIUC affiliation").count() == 0)
        shot(page, f"{who}-1-verified")

    def card2(page, who):
        tab(page, "Network")
        for words in ("python", "pyton", "python software"):
            box = page.get_by_role("searchbox")
            box.fill(words)
            page.get_by_role("button", name="Search").click()
            page.wait_for_url(re.compile("q=" + words.split()[0]), timeout=30000)
            settle(page)
            found = page.locator("main a[href^='/members/']")
            check(f"{who} 2: '{words}' finds someone", found.count() > 0, f"{found.count()} links")
            if words == "python":
                shot(page, f"{who}-2-search")
        found.first.click()
        page.wait_for_url(re.compile("/members/"), timeout=30000)
        settle(page)
        check(f"{who} 2: their page names Python", "python" in text(page).lower())

    def card4(page, who):
        home(page)
        page.get_by_role("link", name="All events").click()
        page.wait_for_url(re.compile("/events"), timeout=30000)
        settle(page)
        shot(page, f"{who}-4-events")
        page.get_by_role("link", name=re.compile(EVENT)).first.click()
        page.get_by_role("heading", level=1, name=EVENT).wait_for(timeout=30000)
        page.wait_for_timeout(1000)
        check(f"{who} 4: the place can be read", PLACE in text(page))
        page.get_by_role("button", name="Going", exact=True).click()
        page.get_by_text("You are going.").first.wait_for(timeout=30000)
        check(f"{who} 4: they are going", True)
        shot(page, f"{who}-4-going")

    def accept(page, name):
        tab(page, "Mentoring")
        form = page.locator("main form").filter(has=page.get_by_label("Meeting link")).first
        form.wait_for(timeout=30000)
        check(f"{name}: the request can be read", "backend" in text(page).lower())
        shot(page, f"{name}-5-request")
        form.get_by_label("Meeting link").fill(LINK)
        form.get_by_role("button", name="Accept").click()
        page.wait_for_url(re.compile("accepted=1"), timeout=30000)

    def ask(page, name, who):
        """From the member page that is open."""
        box = page.locator('section[aria-labelledby="request-heading"] ul > li').filter(has=page.locator("summary")).first
        box.locator("summary").click()
        box.get_by_label("What do you want from this session?").fill("I want to become a backend developer.")
        box.get_by_label("Your first question").fill("What should I learn first?")
        shot(page, f"{who}-3-ask")
        box.get_by_role("button", name="Request this session").click()
        page.wait_for_url(re.compile("requested=1"), timeout=30000)
        check(f"{who}: the request to {name} is sent", True)

    # The student
    s = person("uat-p01@example.com")
    card1(s, "student", 1, True)
    card2(s, "student")
    tab(s, "Mentoring")
    shot(s, "student-3-mentoring")
    s.get_by_role("link", name="Network page").click()
    s.wait_for_url(re.compile("/directory"), timeout=30000)
    settle(s)
    s.locator("main summary:visible", has_text="Filters").first.click()
    s.locator("main input[name=mentoring]:visible").check()
    s.get_by_role("button", name="Apply filters").click()
    s.wait_for_url(re.compile("mentoring=1"), timeout=30000)
    settle(s)
    shot(s, "student-3-graduates")
    names = s.locator("main a[href^='/members/']").all_inner_texts()
    print("INFO graduates offered for mentoring:", [n.split("\n")[0] for n in names][:20], flush=True)
    mentor = s.get_by_role("link", name=re.compile("Rahim Chowdhury")).first
    check("student 3: Mentoring leads to a list with graduates who have times", mentor.count() == 1)
    mentor.click()
    s.get_by_role("heading", level=1, name="Rahim Chowdhury").wait_for(timeout=30000)
    s.wait_for_timeout(1200)
    ask(s, "Rahim Chowdhury", "student")
    card4(s, "student")
    accept(person("demo1@demo.invalid"), "observer")
    home(s)
    shot(s, "student-5-home")
    s.get_by_role("link", name=re.compile("Notifications")).first.click()
    s.get_by_text("A graduate accepted your session request.").first.wait_for(timeout=30000)
    check("student 5: a notice says it was accepted", True)
    tab(s, "Mentoring")
    check("student 5: Mentoring shows the meeting", s.get_by_role("link", name=re.compile("Join the meeting")).count() == 1)
    shot(s, "student-5-mentoring")

    # The graduate
    g = person("uat-p04@example.com")
    card1(g, "graduate", 4, False)
    card2(g, "graduate")
    tab(g, "Mentoring")
    shot(g, "graduate-3-empty")
    form = g.locator("main form").filter(has=g.get_by_label("Most sessions per week")).first
    form.get_by_label(re.compile("^Areas you can help with")).fill("Backend, First job")
    form.get_by_role("button", name="Save mentor profile").click()
    g.wait_for_url(re.compile("saved=1"), timeout=30000)
    settle(g)
    form = g.locator("main form").filter(has=g.get_by_label("Day", exact=True)).first
    form.get_by_label("Day", exact=True).select_option(str((time.gmtime().tm_wday + 3) % 7))  # the day after tomorrow, 0 is Sunday
    form.get_by_label("From").select_option("19:00")
    form.get_by_label("To").select_option("21:00")
    form.get_by_role("button", name="Add this window").click()
    g.wait_for_url(re.compile("rule=1"), timeout=30000)
    settle(g)
    check("graduate 3: an evening is saved", "19:00" in text(g) or "7:00" in text(g))
    shot(g, "graduate-3-saved")
    # The observer asks them, as the helper.
    h = person("uat-helper@example.com")
    tab(h, "Network")
    h.get_by_role("searchbox").fill("Test Person 4")
    h.get_by_role("button", name="Search").click()
    h.get_by_role("link", name=re.compile("Test Person 4")).first.click()
    h.get_by_role("heading", level=1, name="Test Person 4").wait_for(timeout=30000)
    h.wait_for_timeout(1200)
    ask(h, "Test Person 4", "helper")
    card4(g, "graduate")
    home(g)
    shot(g, "graduate-5-home")
    accept(g, "graduate")
    check("graduate 5: the session is arranged", "Request accepted." in text(g))
    shot(g, "graduate-5-accepted")

    check("no page errors", not errors, "; ".join(errors)[:300])
    browser.close()

print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
