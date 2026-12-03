"""Events (D-061): create, approve, join, wait, change, cancel, reject and send again.

    FORMS_PASSWORD=... python e2e/events.py     # against a server on :3000

Uses the lasting accounts, all in the made-up batch 999. Run the two events blocks of
e2e/test_accounts.sql, before and after. 2 organises, 1 is the admin, 3 joins.
"""
import datetime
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
LINK = "https://meet.example.com/e2e"
DHAKA = datetime.timezone(datetime.timedelta(hours=6))
failed = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""), flush=True)
    if not ok:
        failed.append(name)


def at(days, hour):
    day = datetime.datetime.now(DHAKA) + datetime.timedelta(days=days)
    return day.replace(hour=hour, minute=0).strftime("%Y-%m-%dT%H:%M")


def soon(hours):
    return (datetime.datetime.now(DHAKA) + datetime.timedelta(hours=hours)).strftime("%Y-%m-%dT%H:%M")


def goto(page, path):
    page.goto(path if path.startswith("http") else BASE + path)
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
    page.screenshot(path=str(SHOTS / f"events-{name}.png"), full_page=True)


def text(page):
    return page.inner_text("main")


def fill(page, title, audience, days=3, place="Central field", link="", seats=""):
    page.get_by_label("Title").fill(title)
    page.get_by_label("What will happen").fill("A made-up event for a browser check. Nobody should come.")
    page.get_by_label("Starts", exact=True).fill(at(days, 18))
    page.get_by_label("Ends", exact=True).fill(at(days, 20))
    page.get_by_label(re.compile("^Place")).fill(place)
    page.get_by_label(re.compile("^Online link")).fill(link)
    page.get_by_label(re.compile("^Seats")).fill(seats)
    page.get_by_label(re.compile(audience)).check()


def send(page, button="Send for approval"):
    page.get_by_role("button", name=button).click()


def decide(adm, title, button, note=""):
    goto(adm, "/admin/events")
    card = adm.locator("li").filter(has=adm.get_by_role("heading", name=title)).first
    card.get_by_label("Reason").fill(note)
    card.get_by_role("button", name=re.compile(f"^{button}")).click()
    return card


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    def person(n):
        page = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        sign_in(page, n)
        return page

    adm, org, new = person(1), person(2), person(3)

    # 1. Create
    goto(org, "/events/new")
    check("topic and speaker are only for a workshop", org.get_by_label("Topic").count() == 0)
    org.get_by_label("Workshop").check()
    check("a workshop asks for them", org.get_by_label("Topic").is_visible() and org.get_by_label("Speaker").is_visible())
    audit(org, "create")
    org.get_by_label("Get-together").check()
    fill(org, "E2E section evening", "^My section", place="", link="", seats="1")
    send(org)
    org.locator("p[id$='-place-error']").wait_for(timeout=30000)
    check("a place or a link is needed", "place" in org.locator("p[id$='-place-error']").inner_text())
    check("what was typed is kept", org.get_by_label("Title").input_value() == "E2E section evening")
    fill(org, "E2E section evening", "^My section", days=0, link=LINK, seats="1")
    org.get_by_label("Starts", exact=True).fill(soon(2))
    org.get_by_label("Ends", exact=True).fill(soon(3))
    send(org)
    org.get_by_text("It must start at least 24 hours from now").first.wait_for(timeout=30000)
    check("a start too soon is refused in plain words", "It must start at least 24 hours from now" in org.locator("main form [role=alert]").first.inner_text())
    fill(org, "E2E section evening", "^My section", link=LINK, seats="1")
    send(org)
    org.wait_for_url(re.compile("created=1"), timeout=30000)
    org.get_by_role("heading", level=1).wait_for()
    url = org.url.split("?")[0]
    check("the organiser is told it waits", "Waiting for approval" in text(org) and "An admin will check it" in text(org))

    # 2. Hidden until approved
    goto(new, "/events")
    check("a waiting event is not in the list", "E2E section evening" not in text(new))
    new.goto(url)
    new.wait_for_timeout(2000)
    check("nor at its address", "E2E section evening" not in new.inner_text("body"))
    goto(new, "/admin/events")
    check("a member is sent away from the queue", "/dashboard" in new.url, new.url)

    # 3. The queue
    goto(adm, "/admin/events")
    audit(adm, "queue")
    check("the queue names the audience and shows the link", "Batch 999, Section Z (female)" in text(adm) and LINK in text(adm))
    card = decide(adm, "E2E section evening", "Reject")
    card.locator("p[id$='-note-error']").wait_for(timeout=30000)
    check("rejecting needs a reason", "Write a reason" in card.inner_text())
    decide(adm, "E2E section evening", "Approve")
    adm.get_by_text("Approved. Its audience can see it now").wait_for(timeout=30000)

    # 4. Join, wait, move up
    goto(new, "/events")
    check("the section sees it once approved", "E2E section evening" in text(new))
    audit(new, "list")
    goto(new, url)
    check("the link is hidden before joining", LINK not in new.content() and "People who are going see the online link" in text(new))
    audit(new, "event")
    new.get_by_role("button", name="Going").click()
    new.get_by_text("You are going.").first.wait_for(timeout=30000)
    check("the link shows after joining", new.locator(f'a[href="{LINK}"]').count() == 1)
    check("names are not shown to someone going", new.get_by_role("heading", name="Names").count() == 0)
    goto(adm, url)
    adm.get_by_role("button", name="Join the waiting list").click()
    adm.get_by_text("You are number 1 in the waiting list.").wait_for(timeout=30000)
    goto(new, url)
    new.get_by_role("button", name="I cannot go").click()
    new.get_by_text("You are no longer on the list.").wait_for(timeout=30000)
    goto(adm, url)
    check("the next in line moves up", "You are going." in text(adm))
    goto(adm, "/notifications")
    check("and is told", "A seat opened up" in text(adm))
    goto(new, "/notifications")
    check("the section heard of the new event", "new event for your batch or section" in text(new))

    # 5. Change and cancel
    goto(org, url)
    check("the organiser sees the name", org.get_by_role("heading", name="Names").count() == 1 and "Tmp Mentor" in text(org))
    org.get_by_text("Change the time, place or seats").click()
    org.get_by_label(re.compile("^Place")).fill("Auditorium")
    audit(org, "manage")
    org.get_by_role("button", name="Save changes").click()
    org.wait_for_url(re.compile("changed=1"), timeout=30000)
    org.wait_for_timeout(1000)
    check("the new place is shown", "Auditorium" in text(org))
    goto(adm, "/notifications")
    check("those going hear of the change", "new time or place" in text(adm))
    goto(org, url)
    org.get_by_text("Cancel this event", exact=True).click()
    org.get_by_role("button", name="Yes, cancel this event").click()
    org.wait_for_url(re.compile("cancelled=1"), timeout=30000)
    goto(new, url)
    check("its audience sees that it is cancelled", "This event was cancelled." in text(new))
    check("and cannot join", new.get_by_role("button", name="Going").count() == 0)

    # 6. Rejected, and sent again
    goto(org, "/events/new")
    fill(org, "E2E batch walk", "^My batch")
    send(org)
    org.wait_for_url(re.compile("created=1"), timeout=30000)
    second = org.url.split("?")[0]
    decide(adm, "E2E batch walk", "Reject", "The date is an exam day.")
    adm.get_by_text("Rejected. The organiser can read your reason.").wait_for(timeout=30000)
    goto(org, second)
    check("the organiser reads the reason", "The date is an exam day." in text(org))
    audit(org, "rejected")
    org.get_by_role("link", name="Use these details again").click()
    org.wait_for_url(re.compile("/events/new"), timeout=30000)
    org.get_by_label("Title").wait_for()
    check("the details are filled in again", org.get_by_label("Title").input_value() == "E2E batch walk")

    # 7. An admin's workshop is published at once and shows on Mentoring and Home
    goto(adm, "/events/new")
    adm.get_by_label("Workshop").check()
    fill(adm, "E2E workshop", "^My batch")
    adm.get_by_label("Topic").fill("Testing")
    adm.get_by_label("Speaker").fill("Tmp Mentor")
    send(adm, "Publish")
    adm.wait_for_url(re.compile("created=1"), timeout=30000)
    adm.get_by_role("heading", level=1).wait_for()
    check("an admin's event is published at once", "Published." in text(adm))
    goto(new, "/sessions")
    check("Mentoring lists the workshop", "E2E workshop" in text(new))
    audit(new, "mentoring")
    goto(new, "/dashboard")
    check("Home lists it and links to all events", "E2E workshop" in text(new) and new.get_by_role("link", name="All events").count() == 1)
    audit(new, "home")

    # 8. Every choice of the list loads, with something in it and with nothing
    for who, page in (("admin", adm), ("member", new)):
        for show, wanted in (("workshops", "E2E workshop"), ("going", None), ("mine", "E2E workshop" if who == "admin" else None), ("past", None)):
            goto(page, f"/events?show={show}")
            body = text(page)
            check(f"{who}: {show} loads", "could not load" not in body and (wanted is None or wanted in body))
    goto(new, "/events?show=workshops")
    new.get_by_role("link", name="E2E workshop").click()
    new.get_by_role("button", name="Going").click()
    new.get_by_text("You are going.").first.wait_for(timeout=30000)
    goto(new, "/events?show=going")
    check("an event someone joined is under Going", "E2E workshop" in text(new))

    check("no page errors", not errors, "; ".join(errors)[:300])
    browser.close()

print(f"\n{len(failed)} failed")
sys.exit(1 if failed else 0)
