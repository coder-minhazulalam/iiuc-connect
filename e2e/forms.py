"""The forms (D-057): what they send is unchanged, and how they are laid out.

    FORMS_PASSWORD=... python e2e/forms.py main      # against a server on :3000
    FORMS_PASSWORD=... python e2e/forms.py feedback  # after the SQL below
    ... FORMS_OUT=<dir> saves a field inventory (inventory_<stage>.json) and screenshots there.

Needs three temporary accounts tmp-forms-1, -2 and -3 @example.com with one password, seeded into
auth.users already confirmed: 1 "Tmp Mentor" (verified alumni, listed to verified members),
2 "Tmp Student" (verified student), 3 "Tmp Newcomer" (confirmed email only). Before the feedback
stage, turn the accepted session into a completed one:

  alter table public.sessions disable trigger sessions_before_update;
  update public.sessions set starts_at = now() - interval '2 hours', status = 'completed'
   where mentor_id = (select id from auth.users where email = 'tmp-forms-1@example.com');
  alter table public.sessions enable trigger sessions_before_update;

Delete the three accounts afterwards, and the job they posted goes with them.
"""
import json
import os
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
PASSWORD = os.environ["FORMS_PASSWORD"]
STAGE = sys.argv[1] if len(sys.argv) > 1 else "main"
OUT = pathlib.Path(os.environ["FORMS_OUT"]) if os.environ.get("FORMS_OUT") else None
AXE = pathlib.Path(__file__).resolve().parents[1] / "node_modules" / "axe-core" / "axe.min.js"
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
TITLE = "Tmp forms test role"
failed, inventory = [], {}


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""), flush=True)
    if not ok:
        failed.append(name)


def step(name, fn):
    """A broken step is reported and the rest still runs."""
    try:
        fn()
    except Exception as e:  # noqa: BLE001
        check(f"step '{name}' ran", False, str(e).splitlines()[0][:200])


def settle(page, ms=1500):
    page.wait_for_load_state("networkidle")
    page.get_by_role("heading", level=1).first.wait_for(timeout=30000)
    page.wait_for_timeout(ms)


def goto(page, path):
    page.goto(BASE + path)
    settle(page)


# What each visible form would send and what its controls are called.
INVENTORY = """() => {
  const squash = (s) => (s || "").replace(/\\s+/g, "");
  return [...document.querySelectorAll("main form")]
    .filter((f) => f.getClientRects().length)
    .map((f) => [...f.querySelectorAll("input, select, textarea, button")]
      .filter((c) => !(c.name || "").startsWith("$ACTION"))
      .map((c) => [
        c.type === "select-one" ? "select" : c.type,
        c.name || "",
        c.required ? "required" : "",
        ["radio", "checkbox", "submit"].includes(c.type) ? c.value : "",
        c.tagName === "BUTTON" ? squash(c.getAttribute("aria-label") || c.textContent)
          : c.type === "hidden" ? "" : squash(c.getAttribute("aria-label") || (c.labels?.[0] || {}).textContent),
        c.tagName === "SELECT" ? [...c.options].map((o) => o.value).join(",") : "",
      ].join("|")));
}"""


def record(page, name):
    inventory[name] = page.evaluate(INVENTORY)


def audit(page, name):
    """Overflow, touch targets and axe at phone and desktop width, with screenshots."""
    for width in (375, 1280):
        page.set_viewport_size({"width": width, "height": 900})
        page.wait_for_timeout(900)
        over = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check(f"{name} fits at {width} px", over <= 0, f"{over}px over")
        small = page.evaluate(
            """() => [...document.querySelectorAll("main form input, main form select, main form textarea, main form button")]
              .filter((c) => c.getClientRects().length && c.type !== "hidden")
              .map((c) => (["radio", "checkbox"].includes(c.type) ? c.closest("label") : c) || c)
              .filter((c) => c.getBoundingClientRect().height < 43.5)
              .map((c) => (c.getAttribute("name") || c.textContent.trim()).slice(0, 30))"""
        )
        check(f"{name} controls are at least 44 px tall at {width}", not small, ", ".join(small))
        rules = page.evaluate(
            """() => [...document.querySelectorAll("main form")]
              .filter((f) => f.getClientRects().length && f.querySelector(".form-section"))
              .map((f) => [...f.querySelectorAll(".form-section")].map((e) => parseFloat(getComputedStyle(e).borderTopWidth)))"""
        )
        if rules:
            check(f"{name}: a rule between sections and none above the first at {width}",
                  all(r == [0] + [1] * (len(r) - 1) for r in rules), str(rules))
        if not page.evaluate("!!window.axe"):
            page.add_script_tag(path=str(AXE))
        bad = page.evaluate("t => axe.run(document, {runOnly: {type: 'tag', values: t}})", TAGS)["violations"]
        check(f"{name} passes axe at {width}", not bad, "; ".join(f"{v['id']} {v['nodes'][0]['target']}" for v in bad))
        if OUT:
            page.screenshot(path=str(OUT / f"form_{name}_{width}.png"), full_page=True)
    page.set_viewport_size({"width": 1280, "height": 900})


# Where each section's title sits against the first control of that section.
SIDES = """() => [...document.querySelectorAll("main form .form-section")]
  .filter((s) => s.getClientRects().length)
  .map((s) => {
    const t = s.querySelector(".form-title").getBoundingClientRect();
    const c = s.querySelector("input, select, textarea").closest("label, .drop, input, select, textarea").getBoundingClientRect();
    return t.right <= c.left ? "beside" : t.bottom <= c.top ? "above" : "overlap";
  })"""

# The boards' card: one border around the form, none around that, and a tinted footer.
CARD = """() => {
  const form = [...document.querySelectorAll("main form")].find((f) => f.getClientRects().length && f.querySelector(".form-footer"));
  let around = 0;
  for (let e = form.parentElement; e && e.tagName !== "MAIN"; e = e.parentElement)
    if (parseFloat(getComputedStyle(e).borderTopWidth) > 0) around++;
  const own = parseFloat(getComputedStyle(form).borderTopWidth);
  const tint = getComputedStyle(form.querySelector(".form-footer")).backgroundColor;
  return {own, around, tinted: tint !== "rgba(0, 0, 0, 0)"};
}"""


def card(page, name):
    got = page.evaluate(CARD)
    check(f"{name}: one card with a tinted footer", got["own"] >= 1 and got["around"] == 0 and got["tinted"], str(got))


def sides(page, name):
    for width, want in ((1280, "beside"), (375, "above")):
        page.set_viewport_size({"width": width, "height": 900})
        page.wait_for_timeout(700)
        got = page.evaluate(SIDES)
        check(f"{name}: section titles are {want} their fields at {width}", bool(got) and set(got) == {want}, str(got))
    page.set_viewport_size({"width": 1280, "height": 900})


def pinned(page, name, submit, field):
    """On a phone the buttons stay in reach above the tab bar, and never cover a focused field."""
    page.set_viewport_size({"width": 375, "height": 740})
    page.wait_for_timeout(700)
    form = page.locator("main form:visible").filter(has=page.locator(".form-footer")).first
    form.evaluate("f => window.scrollTo({top: f.getBoundingClientRect().top + scrollY, behavior: 'instant'})")
    page.wait_for_timeout(900)
    button = form.get_by_role("button", name=submit).bounding_box()
    bar = page.locator('nav[aria-label="Main"]:visible').last.bounding_box()
    check(f"{name}: on a phone the button is pinned above the tab bar",
          button["y"] > 370 and button["y"] + button["height"] <= bar["y"] + 0.5, f"button {button['y']:.0f}-{button['y'] + button['height']:.0f}, bar {bar['y']:.0f}")
    if OUT:
        page.screenshot(path=str(OUT / f"pinned_{name}_375.png"))
    page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
    page.wait_for_timeout(500)
    target = form.get_by_label(field, exact=True)
    target.evaluate("e => e.focus()")
    page.wait_for_timeout(900)
    box = target.bounding_box()
    foot = form.locator(".form-footer").bounding_box()
    check(f"{name}: a focused field is not under the pinned buttons", box["y"] + box["height"] <= foot["y"] + 0.5,
          f"field ends {box['y'] + box['height']:.0f}, buttons start {foot['y']:.0f}")
    page.set_viewport_size({"width": 1280, "height": 900})
    page.wait_for_timeout(500)
    position = form.locator(".form-footer").evaluate("e => getComputedStyle(e).position")
    check(f"{name}: nothing is pinned on a wide screen", position != "sticky", position)


def cancel(page, name, href):
    links = page.locator("main form:visible .form-footer").get_by_role("link", name="Cancel", exact=True)
    ok = links.count() == 1 and links.get_attribute("href") == href and links.bounding_box()["height"] >= 43.5
    check(f"{name}: Cancel in the footer goes back", ok, str(links.count()))


def tags(page, name, count):
    got = page.locator("main form:visible").get_by_text("Optional", exact=True).count()
    check(f"{name}: optional fields carry a tag", got == count, f"{got}, wanted {count}")


def sign_in(browser, number):
    context = browser.new_context(viewport={"width": 1280, "height": 900})
    page = context.new_page()
    page.errors = []
    page.on("pageerror", lambda e: page.errors.append(str(e)))
    page.goto(f"{BASE}/sign-in")
    page.wait_for_timeout(1500)
    form = page.locator("main form:visible").first
    form.locator('input[type="email"]').fill(f"tmp-forms-{number}@example.com")
    form.locator('input[name="password"]').fill(PASSWORD)
    form.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile(r"/dashboard"), timeout=30000)
    return page


def form_with(page, label):
    return page.locator("main form:visible").filter(has=page.get_by_label(label, exact=True)).first


def summary_jump(page, name, link, field):
    """The one alert lists the wrong field, and its entry moves focus there."""
    alerts = page.locator("main form:visible [role=alert]")
    check(f"{name}: a failed send shows one summary", alerts.count() == 1, str(alerts.count()))
    item = alerts.first.get_by_role("link", name=re.compile(link))
    check(f"{name}: the summary names the field", item.count() == 1)
    if item.count():
        item.click()
        page.wait_for_timeout(600)
        focused = page.evaluate("document.activeElement.getAttribute('name')")
        check(f"{name}: choosing it moves to the field", focused == field, str(focused))


def drop(page, selector, filename, mime):
    return page.evaluate(
        """([selector, filename, mime]) => {
          const input = document.querySelector(selector);
          const zone = input.closest("[data-drop]");
          if (!zone) return null;
          const data = new DataTransfer();
          data.items.add(new File([new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10])], filename, { type: mime }));
          for (const type of ["dragover", "drop"])
            zone.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }));
          return input.files[0]?.name ?? "";
        }""",
        [selector, filename, mime],
    )


def signed_out(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    for path in ("sign-in", "sign-up", "forgot-password"):
        goto(page, f"/{path}")
        record(page, path)
        audit(page, path)
    goto(page, "/sign-in")
    page.locator("main form:visible input[name=password]").fill("abc")
    page.get_by_role("button", name="Show password").click()
    check("the password can still be shown", page.locator("main form:visible input[name=password]").get_attribute("type") == "text")


def profile(m):
    goto(m, "/profile?edit=1")
    record(m, "profile")
    audit(m, "profile")
    form = form_with(m, "Headline")
    heads = [h.strip() for h in form.get_by_role("heading").all_inner_texts()]
    check("profile: the form is in named sections", all(h in heads for h in ("Work", "About you", "Links")), ", ".join(heads))
    check("profile: visibility is a fourth section", "Who can find you" in heads, ", ".join(heads))
    card(m, "profile")
    sides(m, "profile")
    cancel(m, "profile", "/profile")
    check("profile: only one way to cancel", m.get_by_role("link", name="Cancel and go back to your profile").count() == 0)
    tags(m, "profile", 3)
    said = form_with(m, "Headline").get_by_label("GitHub address", exact=True).evaluate("e => document.getElementById(e.getAttribute('aria-describedby').split(' ').pop()).textContent")
    check("profile: a link field is still said to be optional", said.startswith("Optional."), said)
    pinned(m, "profile", "Save profile", "GitHub address")
    form = form_with(m, "Headline")
    form.get_by_label("Headline", exact=True).fill("Forms tester")
    form.get_by_label("GitHub address", exact=True).fill("https://gitlab.com/x")
    form.get_by_role("button", name="Save profile").click()
    m.locator("main form:visible p[id$='-error']").first.wait_for(timeout=30000)
    check("profile: typed values survive an error", form_with(m, "Headline").get_by_label("Headline", exact=True).input_value() == "Forms tester")
    summary_jump(m, "profile", "GitHub address", "githubUrl")
    audit(m, "profile-error")
    form = form_with(m, "Headline")
    form.get_by_label("GitHub address", exact=True).fill("https://github.com/tmp-forms")
    form.get_by_role("button", name="Save profile").click()
    m.wait_for_url(re.compile(r"saved=1"), timeout=30000)
    settle(m)
    check("profile: a corrected form saves", "Forms tester" in m.inner_text("main"))


def mentoring(m):
    goto(m, "/sessions")
    settings = form_with(m, "Most sessions per week")
    settings.get_by_label("Areas you can help with").fill("backend, career")
    settings.get_by_label("Most sessions per week").select_option("3")
    settings.get_by_role("button", name="Save mentor profile").click()
    m.wait_for_timeout(5000)
    goto(m, "/sessions")
    check("mentor settings save", form_with(m, "Most sessions per week").get_by_label("Areas you can help with").input_value() == "backend, career")
    for day in ("1", "3", "5"):
        rule = form_with(m, "Day")
        rule.get_by_label("Day").select_option(day)
        rule.get_by_label("From").select_option("09:00")
        rule.get_by_label("To").select_option("11:00")
        rule.get_by_role("button", name="Add this window").click()
        m.wait_for_timeout(4000)
    goto(m, "/sessions")
    check("weekly windows are added", m.get_by_role("button", name="Remove").count() == 3, str(m.get_by_role("button", name="Remove").count()))
    record(m, "mentoring")
    audit(m, "mentoring")
    bottoms = [form_with(m, "Day").get_by_label(n).bounding_box() for n in ("Day", "From", "To")]
    ends = [round(b["y"] + b["height"]) for b in bottoms]
    check("day, from and to line up", max(ends) - min(ends) <= 1, str(ends))
    button = form_with(m, "Day").get_by_role("button", name="Add this window").bounding_box()
    check("the add button is level with them, on one line", abs(button["y"] + button["height"] - max(ends)) <= 1 and button["height"] <= 50, str(button))
    tint = form_with(m, "Most sessions per week").locator(".form-footer").evaluate("e => getComputedStyle(e).backgroundColor")
    check("mentoring: the settings footer is tinted", tint != "rgba(0, 0, 0, 0)", tint)
    arrow = form_with(m, "Day").get_by_label("Day").evaluate("e => getComputedStyle(e).appearance")
    check("dropdowns use the matching arrow", arrow == "none", arrow)


def job(m):
    goto(m, "/jobs/new")
    record(m, "job")
    audit(m, "job")
    card(m, "job")
    sides(m, "job")
    cancel(m, "job", "/jobs")
    tags(m, "job", 1)
    check("job: the location label reads as before", m.get_by_label("Location (optional)", exact=True).count() == 1)
    pinned(m, "job", "Post this job", "About the job")
    radios = m.locator("main form:visible input[type=radio][name=jobType]")
    check("job: the four types are buttons", radios.count() == 4, str(radios.count()))
    form = form_with(m, "Job title")
    form.get_by_label("Job title").fill(TITLE)
    form.get_by_label("Company").fill("Tmp Co")
    if radios.count():
        radios.nth(2).check()
    form.get_by_label("About the job").fill("Too short")
    check("job: the description is counted", form.get_by_text("9 of 3000", exact=True).count() == 1)
    form.get_by_role("button", name="Post this job").click()
    m.locator("main form:visible p[id$='-error']").first.wait_for(timeout=30000)
    if radios.count():
        check("job: the chosen type survives an error", m.locator("main form:visible input[name=jobType][value=internship]").is_checked())
    check("job: the count survives an error", form_with(m, "Job title").get_by_text("9 of 3000", exact=True).count() == 1)
    summary_jump(m, "job", "About the job", "description")
    audit(m, "job-error")
    form = form_with(m, "Job title")
    form.get_by_label("About the job").fill("A temporary job used to check the form. It is deleted afterwards.")
    form.get_by_role("button", name="Post this job").click()
    m.wait_for_url(re.compile(r"/jobs/[0-9a-f-]{36}"), timeout=30000)
    settle(m)
    text = m.inner_text("main")
    check("job: a corrected form posts", TITLE in text)
    if radios.count() or "Internship" in text:
        check("job: the chosen type is saved", "Internship" in text)
    return m.url.split("?")[0].replace(BASE, "")


def claim(n):
    goto(n, "/verify")
    record(n, "verify")
    form = form_with(n, "Student ID")
    check("verify: a student is not asked for a year", form.get_by_label("Year you graduated").count() == 0)
    form.locator("input[name=affiliation][value=alumni]").check()
    check("verify: a graduate is asked for a year", form.get_by_label("Year you graduated").count() == 1)
    form.locator("input[name=affiliation][value=student]").check()
    audit(n, "verify")
    card(n, "verify")
    for label, words in (("Full name", "As it appears"), ("Photo or scan", "admins can see it")):
        said = n.get_by_label(label, exact=True).evaluate("e => (e.getAttribute('aria-describedby') || '').split(' ').map((i) => document.getElementById(i)?.textContent).join(' ')")
        check(f"verify: {label} is still described to screen readers", words in said, said)
    sides(n, "verify")
    pinned(n, "verify", "Send for review", "Batch")
    got = drop(n, "main form input[name=document]", "dropped.pdf", "application/pdf")
    check("verify: a dropped file is taken", got == "dropped.pdf", str(got))
    form = form_with(n, "Student ID")
    form.get_by_label("Student ID").fill("C201999")
    form.get_by_label("Department").fill("CSE")
    form.get_by_label("Batch").fill("45")
    form.get_by_label("Photo or scan").set_input_files(
        {"name": "id.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4\n" + b"0" * 200}
    )
    form.get_by_role("button", name="Send for review").click()
    n.get_by_role("button", name=re.compile("Withdraw")).first.wait_for(timeout=40000)
    check("verify: the request is sent", True)
    n.get_by_role("button", name=re.compile("Withdraw")).first.click()
    n.wait_for_timeout(5000)


def apply_and_request(s, job_path, mentor_path):
    goto(s, job_path)
    record(s, "apply")
    audit(s, "apply")
    tags(s, "apply", 2)
    got = drop(s, "main form input[name=cv]", "cv.pdf", "application/pdf")
    check("apply: a dropped file is taken", got == "cv.pdf", str(got))
    s.get_by_label("A short message (optional)").fill("Please consider me.")
    s.get_by_label("A CV (optional)").set_input_files(
        {"name": "cv.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4\n" + b"0" * 200}
    )
    s.get_by_role("button", name="Apply to this job").click()
    s.wait_for_timeout(6000)
    goto(s, job_path)
    check("apply: the application is sent", s.get_by_role("button", name="Apply to this job").count() == 0)

    goto(s, mentor_path)
    slot = s.locator('section[aria-labelledby="request-heading"] li:has(summary)').first
    slot.locator("summary").click()
    s.wait_for_timeout(1200)
    record(s, "request")
    audit(s, "request")
    slot.get_by_label("What do you want from this session?").fill("short")
    slot.get_by_label("Your first question").fill("How did you start?")
    slot.get_by_role("button", name="Request this session").click()
    slot.locator("p[id$='-error']").first.wait_for(timeout=30000)
    summary_jump(s, "request", "What do you want", "goal")
    slot.get_by_label("What do you want from this session?").fill("I want advice on backend work.")
    slot.get_by_role("button", name="Request this session").click()
    s.wait_for_timeout(6000)
    goto(s, "/sessions")
    check("request: it is sent", "Tmp Mentor" in s.inner_text("main"))


def respond(m):
    goto(m, "/sessions")
    record(m, "respond")
    audit(m, "respond")
    form = form_with(m, "Meeting link")
    form.get_by_label("Meeting link").fill("https://meet.example.com/tmp-forms")
    form.get_by_role("button", name="Accept").click()
    m.wait_for_timeout(6000)
    goto(m, "/sessions")
    check("respond: the request is accepted", m.get_by_label("Meeting link").count() == 0)


def feedback(s):
    goto(s, "/sessions")
    record(s, "feedback")
    audit(s, "feedback")
    form = s.locator("main form:visible").filter(has=s.get_by_role("button", name="Send rating")).first
    boxes = [form.locator("label").filter(has=s.locator(f"input[value='{n}']")).bounding_box() for n in "12345"]
    widths = [round(b["width"]) for b in boxes]
    check("feedback: five equal rating buttons", max(widths) - min(widths) <= 1 and min(widths) >= 48, str(widths))
    form.get_by_label("4", exact=True).check()
    form.get_by_role("button", name="Send rating").click()
    s.wait_for_timeout(6000)
    goto(s, "/sessions")
    check("feedback: the rating is sent", s.get_by_role("button", name="Send rating").count() == 0)


with sync_playwright() as p:
    browser = p.chromium.launch()
    pages = []
    if STAGE == "main":
        step("signed-out forms", lambda: signed_out(browser))
        mentor = sign_in(browser, 1)
        student = sign_in(browser, 2)
        newcomer = sign_in(browser, 3)
        pages = [mentor, student, newcomer]
        step("profile", lambda: profile(mentor))
        step("mentoring", lambda: mentoring(mentor))
        posted = {}
        step("job", lambda: posted.update(path=job(mentor)))
        step("verify", lambda: claim(newcomer))
        mentor_path = "/members/e2ef4000-0000-4000-8000-000000000001"
        step("apply and request", lambda: apply_and_request(student, posted["path"], mentor_path))
        step("respond", lambda: respond(mentor))
    else:
        student = sign_in(browser, 2)
        pages = [student]
        step("feedback", lambda: feedback(student))
    errors = [e for page in pages for e in page.errors]
    check("no page errors", not errors, " | ".join(errors[:3]))
    browser.close()

if OUT:
    (OUT / f"inventory_{STAGE}.json").write_text(json.dumps(inventory, indent=1), encoding="utf-8")
print(f"{len(failed)} failed")
sys.exit(1 if failed else 0)
