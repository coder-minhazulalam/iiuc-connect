> Set aside on 4 December 2026 by D-064. The list of work is `docs/plan/Tasks.md`.

# One merged plan: Minhajul's ideas and what is built

4 December 2026. **Proposed, not approved. Nothing here is built.** The order, and the mentoring, jobs and group-chat parts, are replaced by `2026-12-04-product-blueprint.md`. It would replace the order in `2026-12-04-verified-groups-design.md` and steps 3 to 7 of the plan review. Sources: Minhajul's messages and the "IIUC Connect — Full Project Plan" screenshots (sections 8 to 16 seen, not the whole document).

## What each idea becomes

| Idea | Verdict | What we build |
|---|---|---|
| Connect: request, accept, reject | **Take it** | Minhajul's five button states, with two changes below. Being connected opens one-to-one messages; without that the button does nothing useful |
| Connect and mentoring are separate | **Take it** | Either works without the other |
| Request mentorship from the profile | **Mostly built; take the missing half** | Today it works only when a graduate has open times. Add: ask without a time, and the graduate offers one |
| Topic, reason, goals, way to talk | **Merge** | The form already has the goal and questions. Add topic and way to talk (video, phone, in person). "Reason" and "goals" ask the same thing, so one box |
| Active mentorship, completed | **Take it, on top of sessions** | Accepting starts a mentorship: one page for the pair with their sessions, the next step agreed, "Book again" and "Finish" |
| Feed with like, comment, save, share | **Take it, smaller** | Five kinds of post, like, comment, save, report. Share copies a link that only members can open. Jobs and events appear in the feed by themselves |
| Batch and section groups | **Take it, without a second approval** | An admin has already checked the person's ID and batch. They are in their batch and section chat from the start. A join request would make the admin do the same work twice |
| Men and women separate | **Already decided** | Section chats are separate, because sections are. The batch chat is combined, as the owner said on 4 December. Minhajul's note may mean the batch too: **the two should agree** |
| Alerts on the phone itself | **Take it, early** | Real phone notifications. Details below |
| Job alert by matching skills | **Take it** | Jobs get skills and a closing date. A new job that matches a member's skills alerts them; saved jobs remind before closing |
| Mentor alert | **Take it, at most weekly** | "A new mentor in something you listed" |
| Photo | **Take it** | Optional, small, follows the profile's privacy |
| Cover image | **Leave out** | Decoration, storage and one more thing to moderate |
| Experience, education, projects, publications, achievements | **Take it as one list** | One "Add to profile" form with a kind, not five separate sections. Empty kinds are hidden |
| Seminars, reunions, career sessions and so on | **Mostly built** | Events and workshops are live. More names for types, not more features |
| Event attendance and feedback | **Take it, later** | The organiser marks who came; those people give one rating and a comment |
| Admin: verify, reports, disable, records | **Built or in step 2** | Verification, batch correction and event checks exist; reports and suspension are step 2 |
| Admin: statistics | **Take it, small** | One page of counts. The thesis needs them too |
| Register, approval, then a registration number by email to sign in | **Leave out** | People sign in with the email they know. A student ID is printed on cards and known to classmates, so it is a poor sign-in name |
| Separate `/student/...` and `/alumni/...` pages | **Leave out** | One set of pages already changes with who is looking. Two sets means building and testing everything twice, and a student who graduates would move house |
| Public mentor profile | **Leave out** | Step 2 closes profiles to visitors |
| Department management | **Leave out for now** | CSE only |

## Rules that make the ideas safe

- **Connect.** After a "no", the sender is not told and cannot ask the same person again for 30 days. Minhajul's table shows "Connect" again at once, which lets someone press it every day. At most 10 requests a day. Either side can disconnect or block at any time.
- **Messages.** Only between connected people, or the two in an active mentorship. Text and links, no files at first. Block and report are in every chat and come in the same release. Protected by access rules, not end-to-end encryption, so that a reported message can be checked. Admins read only what is reported.
- **Batch and section chats.** Membership comes from the verified record and changes with it. One person can mute a chat. Section chats stay closed until the official directory is loaded, as with section events.
- **Feed.** Five kinds: Question, Advice and experience, Research, Scholarship, Achievement. Questions come first and the asker can mark the best answer; this is the "helpline" the owner asked for. Newest first, no hidden ranking.

## Phone notifications: what is possible

- They do not go to "the phone where this Gmail is signed in"; no website can do that. The member opens the site on their phone, signs in and presses **Turn on notifications**, once on each phone. From then on they arrive like any app's, also when the site is closed.
- Android: works in Chrome; adding it to the home screen is better but not required.
- iPhone: only after adding the site to the home screen, on iOS 16.4 or newer ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)).
- Free, with no app store. Notices use the same fixed sentences as today, so no private text shows on a locked screen. Members choose which kinds they want. Email stays for those who do not turn it on.
- Signing out on a phone stops them there.

## Order

| # | Piece | Why here | Rough size |
|---|---|---|---|
| 1 | **Safe to open** (`2026-12-04-safe-to-open-design.md`) | Nothing social is safe without reports and suspension | 4 to 5 days |
| 2 | **Phone notifications and job alerts** | Everything after this needs people to come back | 2 to 3 days |
| 3 | **Mentoring, finished**: ask without a time, topic, the pair's page. Home and the member page get their new order here | Thesis claim 4; fixes today's dead end | 2 to 3 days |
| 4 | **Connect and one-to-one messages**, with block | | 4 to 5 days |
| 5 | **Batch and section chats** | Same code as 4 | 2 days |
| | **Stop: 10 to 15 real graduates, then user testing** | At least a week, not optional: the thesis needs results | 1 week or more |
| 6 | **Feed with Questions** | Last of the big ones: an empty feed looks dead, so it needs people first | 4 days |
| 7 | **Fuller profiles and photo, event feedback, statistics page** | | 4 to 5 days |

Pieces 1 to 5 are 14 to 18 working days by these estimates, and the pre-defense is in early January. That leaves too little for testing and the report, so there is a **cut line: testing starts by 21 December with whatever is finished.** If time is short, batch and section chats wait first, then messages. Recruiting graduates starts as soon as piece 1 is live and runs beside the building. The estimates have been too high so far, but testing and the owner's own steps do not get faster.

## Limits to keep in mind

- Supabase's free plan allows 200 people connected live at once, 2 million live messages a month, 1 GB of files and 5 GB of traffic, shared by the real and the test site ([limits](https://supabase.com/docs/guides/realtime/limits), [pricing](https://supabase.com/pricing)). Enough for a pilot, not for all of CSE chatting at once. Photos must be shrunk before upload.
- The report must be amended: the Master File lists the feed as future work and does not plan messages.
- The flash-mentorship rules the thesis claims (limits, expiry, double-blind feedback) stay as they are; the pair's page is added around them.
