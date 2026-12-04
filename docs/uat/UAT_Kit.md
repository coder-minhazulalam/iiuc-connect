# IIUC Connect: User Acceptance Test (UAT) Kit

For Report Chapter 6 (usability) and Appendix D. Two tests with the same five cards, so the results can be compared: five people now (T1.3 in `docs/plan/Tasks.md`) and five other people after the fixes (C5). Each time, people from CSE (D-060): three current students and two graduates. Each session takes about 40 minutes.

**Status:** shortened on 4 Dec 2026 (D-069). Every card was walked by a script, as a student and as a graduate (`e2e/uat.py`); no person has done them yet. The consent wording has not been seen by the supervisor, and whether IIUC needs an ethics sign-off is still open (O2). Do not recruit until both are answered.

## 1. What this measures

| Measure | How |
|---|---|
| Task completion | 2 = alone, 1 = after a hint, 0 = failed or gave up |
| Time on task | Stopwatch from when the person starts reading the card until they say "done" or the time is up |
| Errors and confusion | Wrong taps, hesitations over 10 seconds, quotes |
| SUS | 10-item System Usability Scale after the tasks (section 5) |

Limits to state in the report: people recruited by the authors are not a random sample; SUS from five or ten people has a wide margin; the data is made up and the site is on a free plan; the observers built the site, which makes people kinder. Not tested with people: creating an event, the privacy choice, and jobs. They were left out to fit 40 minutes; only scripts check them (`e2e/events.py`, `privacy.py`, `jobs.py`).

## 2. Before the first session (once, 15 minutes)

1. Open `docs/uat/accounts_setup.sql`, copy it into the Supabase SQL editor, put a password of your own in place of `CHANGE-ME` there, and run it. Never save the password in the file: the repository is public. Choose one that is easy to type on a phone, with at least 10 characters.
2. Read the list it shows. There must be 5 participants, made-up graduates with open times, and "CSE alumni and students evening" must be ahead. If the evening has passed, run the first `delete` in `supabase/demo/demo_cleanup.sql` (it removes only the made-up members' events), then `supabase/demo/demo_events.sql`; its dates count from the day you run it.
3. Print the cards, observer sheets, SUS forms and consent forms.
4. Do one practice session with a friend, on `uat-p05`. Correct the times here and in the consent form if they are wrong. Then run `accounts_cleanup.sql` and `accounts_setup.sql` again, so that P05 starts fresh.

| Code | Role | Signs in as | Card 1 details |
|---|---|---|---|
| P01, P02, P03 | student | `uat-p01@example.com` and so on | ID `DEMO-UAT-01` and so on, batch `998`, section `4DM` or `4DF` |
| P04, P05 | graduate | `uat-p04@example.com`, `uat-p05@example.com` | ID `DEMO-UAT-04`, `DEMO-UAT-05`, batch `998`, graduated `2022` |

If the five people are not three students and two graduates, change who gets which card. The accounts are all the same until card 1 is done.

**Before each session (2 minutes):** `https://iiuc-connect.vercel.app` opens. On your own laptop, have two windows ready: one signed in as an admin, and one private window for the other side of the tasks. The participant uses their own phone if they agree, because the site is made for phones; a private tab there keeps the test account apart.

## 3. Script

| | Minutes |
|---|---|
| **Welcome.** "Thank you. We are testing the website, not you. If something is confusing, that is our fault, and it is what we need to find out. You can stop at any time." | 1 |
| **Consent.** Hand over section 6. Wait for a signature. Do not go on without it. | 3 |
| **Background.** Student or graduate; how often they use LinkedIn or Facebook groups to find seniors or jobs. | 1 |
| **Sign in.** Help them sign in with the test account. This is not a task. | 2 |
| **Five cards,** one at a time. "Please think aloud. I will not help at first. If you stay stuck I will give a hint and write it down." Give a hint when half the time is gone; when all of it is gone, say "let's move on" and mark 0. | up to 20 |
| **SUS.** Section 5. "Answer quickly, first reaction." | 3 |
| **Debrief.** Section 7. Thank them. | 4 |

That is 34 minutes, with 6 to spare.

## 4. Cards and observer sheet

Cards use plain words, never the names of buttons. Do them in this order: cards 3 and 4 give you time to answer before card 5. On the sheet the cards are V, D, T1, E1 and T2.

### Cards for students

| Card | Text | Success means | Time |
|---|---|---|---|
| 1 (V) | "You have just joined. The website wants to know that you are from IIUC. Do what it asks. Use these details, not your own: ID `DEMO-UAT-__`, batch `998`, section `____`. Where it asks for a photo, use any photo without a person in it, not a real document." | Sent; the website says it is being reviewed | 5 min |
| 2 (D) | "Find someone who works in software and knows Python. Open their page." | The page of a person who lists Python is open | 3 min |
| 3 (T1) | "You want career advice from a graduate. Ask one of them for a session." | Request sent | 5 min |
| 4 (E1) | "Graduates and students of CSE are going to meet in person one evening soon. Find out where, and let the organiser know you are coming." | Says "Central auditorium lobby", and the event says they are going | 3 min |
| 5 (T2) | "The graduate has had time to answer. Find out what they said, and where you will meet." | Says it was accepted, and finds the link to the meeting | 4 min |

### Cards for graduates

Cards 2 and 4 are the same. Card 1 has "batch `998`, graduated `2022`" instead of the section.

| Card | Text | Success means | Time |
|---|---|---|---|
| 3 (T1) | "You are willing to advise students. Set yourself up so that they can book time with you on a weekday evening." | Mentor profile and one weekday evening saved | 5 min |
| 5 (T2) | "A student has asked you for a session. Reply and make it happen. If you need a link for the meeting, use `https://example.com/meet`." | Request accepted | 4 min |

### What the observer does between the cards

| When | Do this |
|---|---|
| Card 1 is sent | Stop the stopwatch. In the admin window: Home, "Members to verify", open the document, approve. It says the ID is not in the directory; that is expected. Ask the participant to open Home again. If the time ran out, finish the form together and approve it, because the other cards need it. |
| Card 2 is done | Say: "Now search for the same thing again, typing the way you normally do." Write down whether they misspelt it and whether they still found someone. Not timed. |
| Card 3, student | Look which graduate they asked. If that graduate has no open times and they have to look for another, write it down: it is a known weakness. |
| During card 4, student | In the private window, sign in as that graduate (the list from the setup file has the addresses, and the password is the same). Mentoring, the request, meeting link `https://example.com/meet`, accept. If card 3 failed, ask for a session together first. |
| During card 4, graduate | In the private window, sign in as `uat-helper@example.com`, find "Test Person 4" or "5" in Network, and ask for one of their times. If card 3 failed, set it up together first. |

### Observer sheet (one per participant)

```
Participant: P__   Date: ____   Role: student / alumni
Device: phone / laptop   Browser: ______   Observer: ______
Uses LinkedIn/Facebook to find seniors or jobs: never / sometimes / often

Card    | Score (0/1/2) | Seconds | Hint? | Errors / hesitations / quotes
1 (V)   |               |         |       |
2 (D)   |               |         |       |
   second search: misspelt? Y/N    found someone anyway? Y/N
3 (T1)  |               |         |       |
4 (E1)  |               |         |       | where did they look first?
5 (T2)  |               |         |       | where did they look first?

Bugs found (what, where, severity):
Most confusing:
What they liked:
Would use it instead of the groups? Why:
```

Severity: 3 stops the task, 2 slows or confuses, 1 looks only. Between sessions fix only what stops a task, and write down after which participant it was fixed. Log every bug in `Dev_Journal.md`.

### Seen while rehearsing, left as it is

These are not fixed before the first test, so that it shows whether they matter to people. They go into the ranking in T1.4.

- On a phone, a person's own requests and sessions, and a graduate's settings, are far down the Mentoring page, below the workshops and the four steps.
- Half of the graduates marked "Open to mentor" have no open times (6 of 12 on 4 December, made-up data). This shows only after opening their page.
- An accepted session is shown twice on the same page, under "Your requests" and "Your sessions".
- Events are reached from Home and not from the bar at the bottom.
- Two swapped letters together with a second word ("phyton developer") find nobody by spelling; "pyton" and "python software" do.

## 5. SUS questionnaire

Hand this over with the word "system" replaced by "website". Each item is 1 (strongly disagree) to 5 (strongly agree).

1. I think that I would like to use this website frequently.
2. I found the website unnecessarily complex.
3. I thought the website was easy to use.
4. I think that I would need the support of a technical person to be able to use this website.
5. I found the various functions in this website were well integrated.
6. I thought there was too much inconsistency in this website.
7. I would imagine that most people would learn to use this website very quickly.
8. I found the website very cumbersome to use.
9. I felt very confident using the website.
10. I needed to learn a lot of things before I could get going with this website.

Scoring is in `sus_score.py`: odd items score minus 1, even items 5 minus the answer, sum times 2.5, giving 0 to 100. A score near 68 is the commonly cited average; report the mean, the range and n, and do not call the result "good" or "bad" from five or ten people.

## 6. Consent form

> **Title:** Usability study of IIUC Connect
> **Researchers:** Maruf Khan and Md Minhajul Alam, Department of CSE, International Islamic University Chittagong. Supervisor: Jamil As-ad.
>
> **What this is.** We built a website for IIUC students and alumni to find each other, arrange mentoring sessions and meet at events. For our undergraduate thesis we want to see whether people can use it. You will do five short tasks on the website, fill in a 10-question form, and answer three questions. It takes about 40 minutes.
>
> **What we record.** Your role (student or alumni), how long each task took, whether you finished it, what you said while doing it, and your answers on the form. We give you a code (for example P03) and do not write your name on any of these. This signature page is the only place your name appears, and it is kept apart from the results.
>
> **The website.** You will use a test account and fictional data. Please do not type any real personal details, password or ID number into the website.
>
> **Your choice.** Taking part is voluntary. You can stop at any time or skip any question, without giving a reason and without any effect on your studies or standing. If you stop, we delete your results.
>
> **Use of results.** Combined results and short unnamed quotes may appear in our thesis, and the thesis may be kept in the university library. We will not publish anything that identifies you. We do not audio or video record unless you tick the box below.
>
> **Data.** Paper forms are kept by the researchers and typed into a spreadsheet by participant code. The test accounts are deleted after the last session. Results are kept until the thesis is assessed, then deleted unless the university requires otherwise. *(Retention wording to be confirmed with the supervisor.)*
>
> **Questions.** Ask the researchers now, or later at the address on the thesis cover page. *(Insert a contact the researchers are happy to publish; do not use a personal email without checking.)*
>
> ☐ I have read this form and understand it. I agree to take part.
> ☐ I agree to a screen recording of my session (optional; tick only if you agree).
>
> Name: ________________  Signature: ____________  Date: ________
> Researcher: ____________  Signature: ____________  Participant code: P__

Offer a Bangla version if a participant prefers one; the authors translate and the supervisor checks it before use (not yet written).

## 7. Debrief questions

1. What was the most confusing part?
2. What did you like?
3. Would you use this instead of the Facebook or WhatsApp groups you use now? Why or why not?

## 8. After the sessions

1. Type the sheets into a copy of `results_template.csv` called `results.csv`. Keep it out of git until the supervisor has said what may be stored.
2. Run `python docs/uat/sus_score.py docs/uat/results.csv`.
3. On the day of the last session, after typing the results, run `docs/uat/accounts_cleanup.sql` in the Supabase SQL editor. It deletes the test accounts with everything they did, frees the times they took and locks the made-up graduates again. `left_over` must be 0. Until then every participant knows a password that also opens the made-up graduates' accounts.
4. Report: completion per task (share scored 2, share scored 1 or 2), median time per task, mean and range of SUS, bugs by severity with what was fixed, quotes, and how many were students and graduates.
5. Save the evidence in `docs/evidence/` and update `Requirements.md` (R-VER-01, R-MEN-01, R-MEN-02, R-EVT-01) and `Tasks.md`.
