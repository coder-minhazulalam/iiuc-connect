"""Verified groups (D-060): claim with a section, wait, be confirmed by the directory, settle a difference.

    FORMS_PASSWORD=... python e2e/groups.py     # against a server on :3000

Uses the lasting accounts. Run the two groups blocks of e2e/test_accounts.sql, before and after.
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
ID = "DEMO-E2E-1"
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
    page.screenshot(path=str(SHOTS / f"groups-{name}.png"), full_page=True)


def upload(page, text):
    goto(page, "/admin/directory")
    page.get_by_label("CSV file").set_input_files({"name": "list.csv", "mimeType": "text/csv", "buffer": text.encode()})
    page.get_by_role("button", name="Upload the directory").click()
    box = page.locator("main form").filter(has=page.get_by_label("CSV file")).locator('[role="status"], [role="alert"]').first
    box.wait_for(timeout=30000)
    return box.inner_text()


def csv(section, batch="55"):
    return f'student_id,full_name,batch,section\n{ID},"Newcomer, Tmp",{batch},{section}\n'


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []

    def person(n):
        page = browser.new_context(viewport={"width": 375, "height": 812}, is_mobile=True).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        sign_in(page, n)
        return page

    new, adm = person(3), person(1)

    # 1. The claim
    goto(new, "/verify")
    form = new.locator("main form").filter(has=new.get_by_label("Student ID"))
    check("there is no department box", form.locator("[name=department]").count() == 0)
    check("the form says CSE only", "open to CSE" in form.inner_text())
    check("a student must give a section", form.locator("[name=section]").get_attribute("required") is not None)
    form.get_by_label("A graduate").check()
    check("a graduate need not", form.locator("[name=section]").get_attribute("required") is None)
    form.get_by_label("A current student").check()
    audit(new, "claim")
    form.get_by_label("Full name").fill("Tmp Newcomer")
    form.get_by_label("Student ID").fill(ID.lower())
    form.get_by_label("Batch").fill("55")
    form.get_by_label("Section").fill("4D")
    form.get_by_label("Photo or scan").set_input_files({"name": "id.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4\n" + b"0" * 200})
    form.get_by_role("button", name="Send for review").click()
    fault = form.locator("p[id$='-section-error']")
    fault.wait_for(timeout=30000)
    check("a section without M or F is refused", "4DM" in fault.inner_text())
    form.get_by_label("Section").fill("4dm")
    form.get_by_label("Photo or scan").set_input_files({"name": "id.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4\n" + b"0" * 200})
    form.get_by_role("button", name="Send for review").click()
    new.get_by_role("heading", name="Your request is being reviewed").wait_for(timeout=40000)
    check("the sent claim shows the section without the semester", re.search(r"Section\s+DM", new.inner_text("main")) is not None)

    # 2. Approved while the directory does not hold the ID
    goto(new, "/admin/directory")
    check("a member is sent away from the directory page", "/dashboard" in new.url, new.url)
    goto(adm, "/admin/verifications")
    card = adm.locator("li").filter(has=adm.get_by_text(ID)).first
    check("the queue says the ID is not in the directory", "Not in the directory" in card.inner_text())
    with adm.context.expect_page() as doc:
        card.get_by_role("link", name=re.compile("opens in a new tab")).click()
    doc.value.close()
    card.get_by_role("button", name="Approve", exact=True).click()
    card.get_by_role("button", name="Yes, approve").click()
    adm.get_by_text("Request approved.").wait_for(timeout=30000)
    goto(new, "/profile")
    text = new.inner_text("main")
    check("the member has the community and the batch", "CSE community" in text and "Batch 55" in text)
    check("their section waits", "Waiting for confirmation" in text and "Section D" not in text)
    audit(new, "waiting")

    # 3. The directory
    said = upload(adm, csv("4DM", "2022"))
    check("a faulty file is refused with its line", "Line 2" in said and "Nothing was saved" in said, said)
    said = upload(adm, csv("4DM"))
    check("a good file confirms the member", "1 added" in said and "Sections confirmed: 1" in said, said)
    audit(adm, "directory")
    goto(new, "/profile")
    check("the member sees their section", "Section D (male)" in new.inner_text("main"))

    # 4. A difference
    upload(adm, csv("4EM"))
    goto(new, "/profile")
    check("an upload does not move a confirmed member", "Section D (male)" in new.inner_text("main"))
    goto(adm, "/admin/directory")
    row = adm.locator("li").filter(has=adm.get_by_text(ID)).first
    check("the difference is listed", "section DM" in row.inner_text() and "section EM" in row.inner_text(), row.inner_text())
    audit(adm, "difference")
    row.get_by_role("button", name=re.compile("Use the directory's details")).click()
    adm.locator("li").filter(has=adm.get_by_text(ID)).first.wait_for(state="detached", timeout=30000)
    goto(new, "/profile")
    check("the directory's section is used", "Section E (male)" in new.inner_text("main"))
    audit(new, "confirmed")

    # 5. Not shown to others
    link = new.get_by_role("link", name=re.compile("as other members see it")).get_attribute("href")
    goto(adm, link)
    check("the member's page does not show the section", "Section E" not in adm.inner_text("main"))

    check("no page errors", not errors, "; ".join(errors)[:300])
    browser.close()

print(f"\n{len(failed)} failed")
sys.exit(1 if failed else 0)
