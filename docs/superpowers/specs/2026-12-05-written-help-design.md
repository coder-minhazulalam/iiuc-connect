# Written help: design on one page (task B2)

**Status: proposed on 5 December 2026. Not approved, nothing built.** It rests on section 4 of the product blueprint, which is judgment and not research. The ten talks (O3) have not happened.

## Problem
A student who needs ten minutes of advice can only book a session. A graduate with two minutes after work can only accept or decline it.

## The student sends
- From the graduate's member page: **Ask for help**.
- A kind: look at my CV · practise an interview · career advice · higher study · project or thesis · something else.
- Two short questions that belong to the kind (the first required), one https link if wanted, and whether an answer in writing is enough or they would like to talk.

## The graduate answers with one of four
| Answer | What happens |
|---|---|
| Answer in writing | The text is saved and the student is told. The request is done |
| Offer a time | The student is sent to the graduate's open times. Booking works as today, with its own limits |
| Suggest someone else | The graduate picks another graduate who takes requests. The student gets the name and decides |
| Not now | No reason asked. The student reads one fixed kind sentence and a link to others |

One question, one answer. No thread, no attachments, no asking without a name.

## Limits, all held by the database
- Verified members only. Only graduates who switched written help on can be asked; it starts off.
- A student has at most 3 open requests, and one per graduate.
- A graduate sets a number per month (1 to 20, starting at 4). When it is reached the button reads "Full this month".
- Unanswered requests end after 7 days. A suspended member neither sends, answers nor reads.
- Question 10 to 500 characters, answer 10 to 2,000.

## Database change (needs the yes)
- Two new tables: `help_settings` (graduate, on or off, monthly number) and `help_requests` (the two people, kind, questions, link, wish to talk, status, answer, suggested graduate, "was this useful?", times).
- Status: `open` → `answered`, `time_offered`, `suggested`, `declined`, `expired` or `withdrawn`. Nothing leaves a final status.
- New notification kinds, an hourly expiry job, rules and column grants, pgTAP written first.
- No change to the mentoring tables, so mentoring file 005 passes unchanged and the thesis claim about booking stays as it is.

## Screens
The form (B4), the graduate's answer screen (B5), both sides' lists on Mentoring, notices and email (B6), and on Home what waits for your answer comes first (B7).

## For the thesis
Stored for each request: kind, wish to talk, which answer, time to answer, useful or not. That counts what graduates do. It does not show that students are better off, and the report must not say so.

## Yours to decide
1. **Build before the talks?** The talks may show that calls are wanted more than writing. Then only the order on the form changes; the tables stay.
2. **Who can read a request?** Proposed: only the two people. An admin acts on a report about the member and does not read the text.
3. **Time.** My estimate is that B3 to B8 take most of the days left before the features stop on 25 December. Dropping it keeps those days for the user tests and the report.
