# IIUC Connect: impeccable audit and design review, all pages (3 December 2026)

22 routes, desktop and phone. Nothing in this report is fixed by it. IDs F are from the design review, B from the browser review.

Not tested: screen readers, Firefox, Safari, real phones, 768px, INP or Lighthouse, the live site, form error states, unverified, pending or rejected accounts, a graduate mentor, the job poster view, and an admin queue with requests waiting.

## Part 1: Technical audit

### Audit Health Score

| # | Dimension | Score | Key finding |
|---|-----------|-------|-------------|
| 1 | Accessibility | 2/4 | axe finds no serious or critical violation, but motion cannot be stopped (WCAG 2.2.2, level A) and 200% text clips controls on phones |
| 2 | Performance | 2/4 | Dashboard largest paint 3.3 s on Slow 4G with 4x CPU (1.8 s on 25 Nov) |
| 3 | Theming | 3/4 | Tokens are used, with 92 white/black utilities in 21 files bypassing them |
| 4 | Responsive design | 2/4 | No page overflow at normal text size; header and pagination clip at 200% |
| 5 | Implementation integrity | 2/4 | Admins see other members' sessions as their own; privacy copy understates admin access |
| **Total** | | **11/20** | **Acceptable: significant work needed** |

### Implementation integrity verdict
**Partial fail.** The source detector found one advisory item (the bouncing chevron on the landing page), so there is little mechanical drift. The failures are about truth: what Sessions, the dashboard and the privacy page say does not match what the database returns to an admin, and a search for nonsense can return a person. Detector false positives: low contrast on the decorative "404", the dashed connector read as stripes, content hidden at rest on /help (a scan without scrolling, though printing is really affected). Glow, font and hero-size warnings are deliberate design choices.

Source scan is of commit 7e9d9ae and browser results are from the build running before D-051.

### Detailed findings

| ID | P | Category | Where | Finding and effect | Fix | Command |
|---|---|---|---|---|---|---|
| F1 | P1 | Integrity | dashboard, sessions pages | Queries rely on row security, which lets admins read every row, so an admin sees others' sessions with a join button and rating form | Filter by the signed-in user | /impeccable harden |
| F2 | P1 | Integrity | privacy, about pages | Says applications and session requests are visible to two people; select policies also allow admins | Say "and admins", or remove admin read | /impeccable clarify |
| F3 | P1 | Integrity | directory search | Nonsense queries can return one member as a match | Similarity floor, or label as related by meaning | /impeccable harden |
| B1 | P1 | Responsive (WCAG 1.4.4) | app header, directory pagination | At a 32px browser font on a 375px phone, Sign out and Next page are clipped and unreachable | Let both wrap; do not rely on clipping | /impeccable adapt |
| B5 | P1 | Accessibility (WCAG 2.2.2 A) | every route | Under reduced motion, drifting dots, glows, photo zoom and the globe keep running with no pause. Owner decision D-043 | A pause-motion control, or honour the setting for loops | /impeccable animate |
| B6 | P1 | Performance | /dashboard on phone | Largest paint median 3,312 ms; the zooming campus photo is now the largest element. Caveat: demo members rose from 9 to 79 and the wait differs from the baseline | Drop, defer or preload the photo on phones | /impeccable optimize |
| B2 | P2 | Responsive | tab bar, headings | At 200% tab labels overlap and headings break mid-word | Wrap or icon-only tabs; capped heading size | /impeccable adapt |
| B3 | P2 | Responsive (1.4.10) | /directory at 320px | Next page is clipped by 9px | Wrap pagination | /impeccable adapt |
| B4 | P2 | Accessibility (2.4.11) | /directory, /jobs | Focused filter pills hide under the sticky header or tab bar | scroll-padding on html | /impeccable harden |
| B7 | P2 | Performance | title and page entrances | Entrance animation appears to delay the largest paint (3 runs, directional only) | Do not animate the largest text from hidden | /impeccable optimize |
| B8 | P2 | Performance | landing on phone | About 1.3 s blocking at 4x CPU, about 30 fps scripted scroll, scroll layout shift 0.105 (headless, software rendering) | Replace max-height animation; idle the globe | /impeccable optimize |
| B10 | P2 | Performance | globals.css, app nav | Layout and filter properties animate; backdrop blur over a moving background | Transform and opacity only | /impeccable optimize |
| B11 | P2 | Performance | campus photo | 429 kB of 703 kB on the desktop landing; hidden photo still downloads on phone sign-in | Recompress; skip hidden image | /impeccable optimize |
| F27 | P2 | Theming | badge tones | Graduate and Student badges look identical | Distinct fill or icon | /impeccable colorize |
| F39 | P2 | Integrity | signed-in 404 | Two shells nest: three headers, two main landmarks | An app-level not-found page | /impeccable harden |
| F43 | P2 | Accessibility | landing privacy demo | A radio group changes itself every 2.6 s and rewrites a status line | Play once; native radios | /impeccable animate |
| B9 | P3 | Integrity | scroll reveals | Printing without scrolling leaves blank blocks | Print stylesheet override | /impeccable harden |
| B12 | P3 | Performance | /reset-password, no token | Page assets load twice | Redirect on the server | /impeccable optimize |
| B13 | P3 | Accessibility | member page | h2 comes before the h1 | Reorder | /impeccable harden |
| B14 | P3 | Accessibility | landing, auth on phone | Content outside landmarks (only axe finding at any severity) | Move inside main or header | /impeccable harden |
| B15 | P3 | Accessibility | public pages | No skip link; vague 404 title | Add both | /impeccable harden |
| B16 | P3 | Responsive | text links | 25 to 32px high: passes 24px, below 44px | min height | /impeccable adapt |
| B17 | P3 | Theming | app, components | 8 hex values, 27 rgb() and 92 white/black utilities outside tokens | Add hairline and wash tokens | /impeccable extract |
| B18 | P3 | Theming | scripts/contrast.py | Passes 24/24 but omits avatar colours; gradient contrast unverified | Add pairs | /impeccable colorize |
| F69 | P3 | Accessibility | job and member pages | Generic tab titles; loading states not announced | Dynamic titles; polite status | /impeccable harden |

Counts: P0 0, P1 6, P2 10, P3 9.

### Systemic patterns
- Row security is used as the only filter, which breaks for the one role that can read everything.
- Layouts are checked at normal text size only.
- Motion is added globally with no way to stop it, and the same photo and entrances cost paint time.

### What works
- No serious, critical or minor axe violation on 22 routes at two sizes.
- Every keyboard stop checked on five routes showed a visible outline; no traps; skip link in the app.
- One main and one visible h1 per view; no horizontal page overflow at 375 or 1280.
- Layout shift 0 at load; landing largest paint 364 ms on phone at 4x CPU; signed-in scroll holds 16.7 ms median.

### Recommended actions
1. [P1] /impeccable harden: filter sessions by user, search floor, focus padding, 404.
2. [P1] /impeccable clarify: correct the privacy and about wording.
3. [P1] /impeccable adapt: header and pagination at large text.
4. [P1] /impeccable optimize: dashboard photo, entrances, image weight.
5. [P1] /impeccable animate: a pause control (reopens D-043).
6. /impeccable polish

## Part 2: Design review

Method: dual-agent (a design reviewer and a detector/browser reviewer, isolated from each other). The design review is of the build before D-051, which replaced the repeated curve; F52 is addressed by it and F53 partly (Privacy yes, About now uses a different connector).

## Design-specificity verdict
Half grounded. Specific: the crest and real campus photo, verification states, "Bangladesh time", the honest "what the check proves, and what it does not", the who-can-see-what tables, plain copy. Interchangeable: dark-green SaaS skin, glass pill nav, dotted globe, bento tiles, "Connect with ... Build what's next.", and one squiggle stamped on every heading, card and empty state. The app pages' giant initials tiles carry no information. The writing is IIUC's; most of the visuals could sit on any network product. The newly applied motif dilutes it further: a route line meaning "progress/connection" on the landing page means nothing under "Post a job".

Design health: **22/40, Acceptable**.

## Nielsen heuristics
| # | Heuristic | Score | Fixes that earn the next point (P0/P1 first) |
|---|---|---|---|
| 1 | Visibility of system status | 2 | F1, F3, F12 -> 3 (then F9, F46, F60, F69) |
| 2 | Match with real world | 3 | F2, F11 -> 4 (then F15, F58, F59) |
| 3 | User control and freedom | 2 | F4, F5, F36 -> 3 (then F6, F7, F44, F53, F66) |
| 4 | Consistency and standards | 2 | F26, F38, F39 -> 3 (then F27, F40, F57, F58, F59) |
| 5 | Error prevention | 2 | F1, F4, F5, F8 -> 3 (then F7, F26, F63) |
| 6 | Recognition over recall | 3 | F12, F22 -> 4 (then F18, F23, F57, F61, F62) |
| 7 | Flexibility and efficiency | 1 | F22 -> 2 (then F23, F31, F68) |
| 8 | Aesthetic and minimalist | 2 | F10, F20, F48, F50 -> 3 (then F17, F24, F25, F52) |
| 9 | Error recovery | 3 | F11, F3 -> 4 (then F44, F63, F64, F65) |
| 10 | Help and documentation | 2 | F35, F36 -> 3 (then F71, F72) |
| | **Total** | **22/40** | |

## Cognitive load: 5 of 8 fail (high)
Fail: single focus (dashboard, phone job page); chunking (20 jobs, 16 slots, 10-field profile form, 23 FAQ questions); visual hierarchy (phone primary actions buried: F10, F13, F14, F17); minimal choices; working memory (anonymous notifications F18, admin compares document in another tab F62).
Pass: grouping; one thing at a time (mostly); progressive disclosure (FAQ, slot disclosures), though Sessions' how-it-works never collapses (F50).
Decision points over 4 visible options: dashboard hero 5 (2 buttons + 3 links); desktop app header 7; phone tab bar 5; directory before results about 10 (search, 3 role pills, 5 "Try" chips, disclosure); jobs list 20; mentor slots 16; profile view about 11 (edit, preview, 6 strength tiles, 3 card links); edit profile 10 fields + 3 visibility choices; help 5 topics and up to 6 questions per group; session rating 5 (a plain scale, acceptable).

## Emotional journey
Landing opens with pride (campus, crest), then a full screen of globe with no words and a long pinned section before the product appears. Sign-up reassures well ("What happens next"). Verification is the high-stakes valley: copy is honest but gives no time frame. "You are verified" is a good peak. Dashboard is warm, then asks for 10 profile fields. The mentorship peak is undercut: the request area sits below the profile, then notifications cannot say who answered. Endings are weak: shortlisted applicants and posters get no next step (F9... see F15/F16), withdrawals are one tap and final. For the examiner, test rows and an admin seeing other people's meetings under "Your sessions" are the likeliest trust breaks.

## Strengths
1. Trust copy is unusually honest and plain: sign-up "What happens next", About's "what it does not [prove]", per-field visibility consequences, 72-hour rule.
2. Solid basics: bottom tab bar with labels, 48px buttons, persistent labels, no horizontal scroll at 320px on six app routes [live], skip link in the app shell, native details, search keeps results while loading, failed forms mostly keep typed values, delete-job is guarded.
3. Empty and gate states usually offer a next action (notifications, verification gate, 404, no-result directory).

## Findings
| ID | P | H | Where | What | Fix |
|---|---|---|---|---|---|
| F1 | P1 (most urgent) | 1,5 | /dashboard, /sessions; app/(app)/dashboard/page.tsx:159-166, sessions/page.tsx:123-136 | [live+DB] Admin sees other people's sessions as "Coming up"/"Your sessions", with "Join the meeting" and a rating form. The test admin is in 0 of the 3 sessions in the database yet all are listed, while "Your requests" says none. Queries rely on RLS, which lets admins read all. The 50-row cross-user limit can also hide an admin's own requests. | Filter by mentor_id/mentee_id = user.id in both pages (sessions, requests, feedback). |
| F2 | P1 | 2 | app/privacy/page.tsx:35,37; app/about/page.tsx:40; migrations 20261123175114:384-433, 20261124100000_jobs.sql:173 | [src] Privacy/About say session requests, feedback and job applications are visible only to the two parties; select policies also allow admins. The interface claims more privacy than the database enforces (product principle 1). | Add "and admins" to each row, or remove admin read from the policies. |
| F3 | P1 | 1,9 | /directory; lib/search/directory.ts, semantic migrations | [live] "zzzzqqq" returns "1 member: Abir Hasan"; "qwxkjv" returns Arman Hossain ("asdfgh" returns 0). Meaning matches look like real hits, so "Nobody found" can fail to appear. | Add a similarity floor, or show them under "No exact match. Related by meaning". |
| F4 | P1 | 3,5 | sessions/page.tsx:70-79,263,392 | [src] Cancel request / Cancel session is one tap, no confirm, no undo, no reason; the other person loses a booked meeting. | Confirm step naming person and time. |
| F5 | P1 | 3,5 | jobs/page.tsx "Withdraw"; jobs/[id]/page.tsx:305-328 | [src] Withdraw is one tap and permanent: the panel then shows "Withdrawn" with no way to apply again. | Confirm and say it is final, or allow re-applying. |
| F6 | P2 | 3 | jobs/[id]/page.tsx:268-286 | [src] "Not this time" rejects in one tap; no button exists to reverse it, and the applicant is notified. | Confirm, or short undo window. |
| F7 | P2 | 3,5 | sessions/page.tsx:316-330 | [src] "Mark completed" and "Mark no-show" sit side by side, one tap, irreversible; no-show is accusatory. | Confirm no-show; separate visually. |
| F8 | P1 | 5 | admin/verifications/decision-form.tsx:48-69 | [src] Approve grants verified identity in one tap, even with the document never opened; no confirm or undo. This is the product's trust gate. | Confirm showing name, ID and document; require the document opened. |
| F9 | P3 | 3 | sessions/page.tsx:434-439; notifications/page.tsx:160-165; verify/page.tsx:140-143; app-shell.tsx:54 | [src] Remove availability window, delete notification, withdraw verification request and sign out are single taps with no undo; these plain server forms also show no pending state, nor do mark-read, close job, decide or outcome buttons. | useFormStatus pending label; undo or confirm for window removal and request withdrawal. |
| F10 | P1 | 8,6 | /jobs/[id] phone; components/ui/browse.tsx:139-147, jobs/[id]/page.tsx:346-373 | [live] Apply starts at y=1253px (375x812), after description, "Other open jobs" and "Back to jobs". | Put Apply right after the description on phones, or a sticky Apply button. |
| F11 | P1 | 2,9 | /jobs/new; jobs/new/page.tsx:54-59 | [live] A verified student reads "Only verified graduates can post jobs. Check your verification to see what is left to do." Nothing is left; the button leads to "You are verified". | Branch copy: verified student gets "Posting is for graduates" and "Browse jobs". |
| F12 | P1 | 1,6 | sessions/page.tsx:360-399; dashboard/page.tsx | [src] A mentor's incoming requests (72-hour deadline) are the third block on Sessions, below four how-it-works cards and two lists; the dashboard has no "requests waiting" card. | Pending requests first on both pages, with expiry countdown. |
| F13 | P1 | 8,6 | members/[id]/page.tsx "Request a session" section | [live] The core action sits after About, Skills, Links and "Back to the directory": y=778px desktop, 1484px phone. No button near the name. | "Request a session" button in the header jumping to the section; move the section above links. |
| F14 | P2 | 8 | /jobs phone; browse.tsx | [live] "Your applications" is at y=4053px, after all jobs, so status is practically hidden. | Compact "Your applications (n)" link or tab at top. |
| F15 | P1 | 2,3 | jobs/[id]/page.tsx:239-286 | [src] After shortlisting, the poster has name, message, CV and (if visible) a profile; no email or contact action. The applicant is told "shortlisted" with no next step. | Add a contact step: poster message/meeting link, or applicant opts in to share email. |
| F16 | P2 | 6 | members/[id]/page.tsx | [live] A student or non-mentor profile with no links ends in "Back to the directory"; there is nothing to do with the person found. | State how to reach them or offer "similar people who mentor". |
| F17 | P2 | 8 | /members/[id] phone; members/[id]/page.tsx grid | [live] Large initials block then "At a glance" come first; the person's name is at y=692px. | Name and headline first on phones; shrink portrait; drop duplicate facts. |
| F18 | P2 | 6 | lib/notifications/text.ts; notifications/page.tsx:146-151 | [src] "A graduate accepted your session request." has no name, session time or job title; with several, users must open each (which marks it read). | Resolve the related name/title at render time under RLS. |
| F19 | P2 | 2,8 | /notifications; notifications/page.tsx:102-123 | [live] Under "Nothing yet." seven sample messages ("You have a new session request.", "You were shortlisted") sit in tiles that read as real notifications. | Remove, or one sentence listing the event types. |
| F20 | P2 | 8 | /dashboard phone; dashboard/page.tsx:230-262 | [live] Hero, photo and three stacked stats push "Coming up" to y=1145px. | Upcoming/pending first; hide photo on phones; stats in one row. |
| F21 | P2 | 7 | dashboard/page.tsx "Coming up" list | [src] Upcoming sessions are not links and carry no Join button. | Link each row; show Join near start time. |
| F22 | P1 | 6,7 | /directory; directory/page.tsx:140-167; dashboard/page.tsx:376-378 | [live+src] No "Open to mentor" filter. "See everyone" beside "Mentors with open times" opens the unfiltered, 4-page list; finding a mentor means scanning for a pill. | Add an "Open to mentor" filter and link to it from dashboard, sessions and profile. |
| F23 | P2 | 7 | /directory | [live] No department, batch or city filter; only free text and example chips. | Add selects fed from existing values. |
| F24 | P2 | 8 | /directory; member-card.tsx:381-392, components/ui/avatar.tsx | [live] Initials tiles (repeated AH, AI) take most of each card; on phone the first name appears at y=880px, about two people per screen. Colour is random but looks meaningful. | Use the compact row card (already built) on phones; smaller avatar. |
| F25 | P2 | 8 | /directory; directory/page.tsx:151-196 | [live] Search, 3 pills, 5 chips and "How search works" disclosure all precede results. | Show chips only on focus/empty; move explanation to Help. |
| F26 | P2 | 4,5 | verify/claim-form.tsx:110-141; lib/verification/claim.ts; cards vs member page | [live+src] Department and batch are free text: cards show "cse · batch 42", member page "EEE", own profile "CSE · batch 2022". Hurts search and trust. | Department select; batch with format hint and validation; normalise display. |
| F27 | P2 | 4 | components/ui/badge.tsx:13-14 | [live+src] "accent" and "ink" tones are identical, so Graduate and Student badges look the same. | Give them different fill/icon. |
| F28 | P3 | 4 | sessions/page.tsx:48-55 | [live] Scheduled and Completed share the same solid green pill. | Distinct treatment for upcoming vs past. |
| F29 | P3 | 6 | directory/search-form.tsx:282 | [live] Phone placeholder cuts off: "Name, skill, company o". | Shorter placeholder or icon-only button. |
| F30 | P2 | 7 | /jobs; jobs/page.tsx | [live] 20 jobs, type filter only; no keyword or location filter. | Add search and location. |
| F31 | P3 | 7,1 | jobs/page.tsx:64-70 | [src] List silently stops at 50 and the count says "n open". | Paginate or say "showing 50 of n". |
| F32 | P3 | 6 | jobs/[id]/page.tsx:137-140 | [live] "Posted by Ashraful Islam" is not a link; the verified graduate behind the job is the trust signal. | Link to profile when visible. |
| F33 | P1 (before 5 Dec) | 2 | /directory, /dashboard, /jobs (data) | [live] Test rows are visible: "Hello World", "Ayesha Audit", "Mia Mentor" (empty, featured on dashboard), "E2E Notification Role / Acme" twice, "devops / boonec / ctg". | Owner to remove or close these; not a code change. Not removed by this review. |
| F34 | P2 | 6 | dashboard/page.tsx mentors block | [live] A mentor with no headline, work or skills is featured under "Mentors with open times". | Rank complete profiles first. |
| F35 | P1 | 10 | components/shell/app-shell.tsx | [live] Dashboard, directory, profile and jobs have 0 links to Help, Privacy or About (only /verify links Help). | Add Help/Privacy in a profile menu or compact app footer. |
| F36 | P1 | 10,3 | faq-data.tsx; privacy "Your choices"; footer | [live] No contact address or report route anywhere seen; privacy says there is no self-service account deletion but gives no way to ask. Nobody to tell about a fake member or wrong rejection. | Publish a contact for help, reporting and deletion. |
| F37 | P2 | 3 | /profile | [live+src] No account settings: no change password or email, no deletion request. | Add an Account section. |
| F38 | P2 | 4 | site-header.tsx; /about, /help, /privacy signed in | [live] Signed-in members get the signed-out header with "Sign in" and lose the tab bar and notifications. | Make header session-aware or render inside the app shell. |
| F39 | P2 | 4 | app/not-found.tsx inside (app) layout; /members/[bad id] | [live] Signed-in 404 nests two shells: app bar over public "Sign in" header (3 headers, 2 mains), boxed background. | Add app/(app)/not-found.tsx without InfoPage. |
| F40 | P3 | 4 | nav-links.tsx:12-19; app-shell.tsx:43-53 | [live] Desktop /profile, /verify and /notifications show no active location; bell and person are icon-only. | aria-current and active style on icons. |
| F41 | P2 | 5,8 | app-shell.tsx:42-60 | [live] Phone header: unlabeled sign-out arrow beside a Profile icon that duplicates the tab bar; easy mis-tap. | Move sign out into Profile. |
| F42 | P1 | 8 (a11y) | globals.css:942; primitives.tsx:28-34; globe, ambient, ken-burns, demos | [live] With reduced motion requested, infinite bounce, swap-a/b, badge-pop and notice animations still run (plus globe and glows per source); no pause control. Fails WCAG 2.2.2 (level A) while PRODUCT.md targets AA. Owner decisions D-036/D-041/D-043 record this; examiner risk. | Restore the reduced-motion rule, or an on-site "Pause motion" toggle (keeps motion for the owner's laptop). |
| F43 | P2 | 4 (a11y) | components/landing/demos.tsx:278-322 | [live] Privacy radiogroup changes its own selection every 2.6s and rewrites a role=status line, so a screen reader would keep announcing (not tested with one). [src] No arrow-key radio behaviour. Looks like it is changing your setting. | Cycle once or not at all; native radios. |
| F44 | P2 | 1,2 | demos.tsx:198-206 | [live] Mentorship demo "sends" a request by itself and shows "Request sent. Press to undo". | Stop at selected time; let the visitor send. |
| F45 | P3 | 8 | demos.tsx:76-92,160 | [live] Search demo can show a large empty box with a half-typed "pythn" until its timer finishes. | Start with results; replay on request. |
| F46 | P2 | 8 | globe-hero.tsx:229; page.tsx:142 | [live] Phone page is 11,919px; one full screen is globe with no words and "How it works" is pinned for about 2.6 screens. | Cut the globe track and pin length sharply on phones. |
| F47 | P2 | 6 | globals.css:411-430 | [live] On phones only the current step shows its text; the three can never be read together and require scroll position. | Stack all three expanded below md, no pin. |
| F48 | P2 | 3,8 | app/page.tsx:98; site-header.tsx; footer | [live] "Create an account" appears only in the hero; after reading 14 phone screens there is no CTA (FAQ and footer offer none). | Add a closing CTA, or header button after scroll. |
| F49 | P2 | 6 (a11y) | site-header.tsx:55-71 | [live] Phone public header has only "Sign in"; Directory/Sessions/Jobs hidden with no menu, About/Help only in footer. | Compact menu with About and Help. |
| F50 | P2 | 8 | sessions/page.tsx:192-218 | [live] Four explanatory cards are permanent and fill the first phone screen and more. | Collapse after first session. |
| F51 | P2 | 1,2 | site-header.tsx:7-11; sign-in | [src] Public "Directory/Sessions/Jobs" lead signed-out visitors to Sign in with no sentence explaining why. | Notice: "Sign in to see the directory", or mark as members only. |
| F52 | P2 | 8 | rising.tsx RouteMark; page-header.tsx:170; feedback.tsx:30; auth-layout.tsx:33,66; info-page.tsx:32 | [live] The squiggle sits under every h1, in every empty state, twice on desktop auth pages; on app pages it separates title from description and signals nothing. | Reserve it for landing, and for real progress (verification). |
| F53 | P3 | 8 | about, privacy RouteLink dividers | [live] Decorative 200px route gaps (plus padding) split reference text; at rest they read as broken space. | Remove on Read pages. |
| F54 | P2 | a11y | site-header.tsx; info-page.tsx; app/page.tsx:85,136 | [live] No skip link on landing/read pages; landing h1 is outside main. | Add skip link; wrap hero in main. |
| F55 | P3 | perf | globe-hero.tsx hero Image | [live, desktop 1280] Landing transferred about 703KB, 429KB of it the campus photo shown at 30% opacity. Phone weight not measured. | Lower quality/width; measure on 375px. |
| F56 | P3 | specificity | app/page.tsx:85-90 | [live] "Connect with IIUC alumni. Build what's next." says nothing about verification, the differentiator; "alumni" also excludes the student audience. | Lead with the verified claim. |
| F57 | P3 | 4 | nav-links.tsx:13 | [live] Same place is "Dashboard" on desktop and "Home" on phone. | One name. |
| F58 | P3 | 4,2 | decision-form.tsx:60-68; jobs/[id]/page.tsx:282; admin checklist | [src] "Reject", "decline", "Not this time", "Not taken forward", "not approved" for the same idea. | Pick one verb per object. |
| F59 | P3 | 4 | landing vs app | [live] "alumni", "graduate"; "IIUC members" vs "Verified IIUC members". | Use "graduate" and "Verified IIUC members". |
| F60 | P2 | 1,7 | dashboard/page.tsx:74-80; app-shell.tsx | [live] Admin queue has no nav entry or pending count; only a small text link in the dashboard hero. | Admin nav item with count. |
| F61 | P2 | 6 | admin/verifications/page.tsx:49,124-132 | [src] created_at is fetched but never shown; admin cannot see how long someone has waited. | Show "sent n days ago". |
| F62 | P2 | 6,9 | admin/verifications/page.tsx:27,141-150 | [src] Document opens in a new tab, away from the claimed details; signed links die after 300s with no warning or refresh. | Inline preview beside details; regenerate on click. |
| F63 | P2 | 5,9 | decision-form.tsx:30-52; actions.ts:302-315 | [src, not reproduced] The note textarea has no defaultValue, so React 19's form reset is likely to wipe it after a failed save. | Return and re-seed the note. |
| F64 | P3 | 9 | jobs/apply-form.tsx:62-76 | [src] After a field error the chosen CV is lost and the form does not say so (the verify form does). | Add "Choose the file again". |
| F65 | P3 | 9 | sessions/page.tsx:190 | [src] Generic "That did not work. Reload the page and try again." for failed cancel/outcome; no cause. Same on jobs and notifications. | Say what failed and why. |
| F66 | P2 | 3 | verify/page.tsx:151-186 | [src] A verified student has no visible path to become a graduate after graduating. | Add "I have graduated" claim. |
| F67 | P3 | 3 | verify/page.tsx:63-72 | [src] "Confirm your email first" offers no resend. | Include ResendConfirmation. |
| F68 | P3 | 7 | admin queue, notifications | [src] No bulk delete, sort or keyboard path for repeat work. | Bulk actions where repetition is real. |
| F69 | P3 | 1 | jobs/[id]/page.tsx:23; members/[id]/page.tsx:24; feedback.tsx:9 | [live+src] Tab titles are just "Member"/"Job"; skeletons are aria-hidden with no loading announcement. | Dynamic titles; polite "Loading". |
| F70 | P2 | 5,8 | profile/profile-form.tsx; profile/page.tsx:54-86,155 | [live+src] Ten ungrouped fields, Save and Cancel only at the bottom, no unsaved-change guard (tab bar discards edits); every "Add your X" and "Change this" opens the top of the form. Raised under H3/H5. | Section the form, deep-link and focus fields, sticky save. |
| F71 | P3 | 10 | app/help/page.tsx:18 | [live] "Pick a topic on the left" is wrong on phones (chips are above). | "Pick a topic". |
| F72 | P3 | 10 | /help | [live] 23 questions, no search. | Filter box. |
| F73 | P3 | 2 | app/privacy/page.tsx:17 | [live] "No ads, no trackers" uses a link icon. | Eye-off or shield icon. |
| F74 | P3 | 2 | forgot-password?notice=expired via reset-password/page.tsx:32-34 | [live] Simply visiting /reset-password signed out says "That link has expired or was already used". | Softer wording: "Ask for a reset link below". |
| F75 | P3 | a11y | dashboard, profile, jobs "Back to" links | [live] Standalone text links are about 25px high: passes WCAG 2.5.8 (24px), below the 44px phone guideline. (13-16px radios sit in 44px labels and are fine.) | Add min-h-11. |
| F76 | P3 | a11y | member-card.tsx:342; members/[id]/page.tsx glance card | [live] Heading order: "At a glance" h2 precedes the h1; dashboard person names are h2 level with section headings. | h3 in lists; plain label for the card. |
| F77 | P3 | docs | PRODUCT.md vs app/layout.tsx | [live] PRODUCT.md says system fonts only; Plus Jakarta Sans (28KB) ships by a later decision. | Update PRODUCT.md. |

F70 also counts toward H3 and H5.

Counts: P0 0, P1 16, P2 36, P3 25.

## Persona red flags
- Jordan (first-timer): wordless globe screen; public nav links bounce to Sign in unexplained (F51); fake-looking notifications (F19); demo claims it sent a request (F44); nobody to contact (F36).
- Riley (stress tester): gibberish returns a person (F3); signed-in 404 double header (F39); "check what is left to do" with nothing left (F11); withdraw then cannot reapply (F5); mixed department/batch formats (F26).
- Casey (distracted phone): Apply, applications, name, upcoming session and mentor request all far down (F10, F14, F17, F20, F13); 11,919px landing (F46); sign-out beside profile (F41); unsaved profile edits lost (F70).
- Sam (keyboard/screen reader): motion cannot be stopped (F42); self-changing radiogroup (F43); no public skip link, h1 outside main (F54); identical badges rely on small text (F27). Keyboard focus rings were visible on the landing and app tabs sampled.
- Alex (power user/dashboard): no mentor or department filter (F22, F23); admin has no queue count or batch path (F60, F68).
- Rafi, IIUC student on a cheap phone: two directory cards per screen of initials (F24); mentor request at 1484px (F13); anonymous answer notification (F18).
- Alumni mentor [src only]: incoming requests buried with a 72h clock (F12); one-tap no-show (F7); no contact after shortlisting (F15).
- Admin verifier: other members' meetings shown as own (F1); one-tap approve (F8); no age, expiring links, tab switching (F61, F62); note likely lost on failure (F63).

## Provocative questions
1. If verification is the product, why is the globe the largest thing on the landing page and Approve a single unconfirmed tap?
2. Should an admin account be a member account at all, or a separate surface that never mixes other people's rows into "yours"?
3. With no photos allowed, why build the directory around portrait slots?
4. If every page gets the route line, what does it still mean?

## Route verdicts
| Route | Verdict |
|---|---|
| / | Most distinctive page; too long and self-playing, motion unstoppable (F42-F49). |
| /sign-in | Clean and clear; decorative motif doubled. |
| /sign-up | Best onboarding screen; "What happens next" works. |
| /forgot-password | Clear, focused, safe wording. |
| /reset-password | Redirect works; claims "expired" even on a plain visit (F74). |
| /about | Honest and specific; decorative gaps (F53); signed-in header wrong (F38). |
| /help | Well grouped; no contact or search; phone intro wrong (F36, F71, F72). |
| /privacy | Very readable; admin-access claims wrong, no deletion route (F2, F36). |
| /no-such-page | Helpful signed out; broken nesting for signed-in 404s (F39). |
| /dashboard | Warm; wrong sessions for admin, upcoming buried on phone (F1, F20). |
| /directory | Works; no mentor filter, oversized tiles (F22, F24). |
| /directory?q=python | Good relevant results; the no-match behaviour is not trustworthy (F3). |
| /jobs | Scannable; no search, applications buried on phone (F14, F30). |
| /jobs/new | Wrong guidance for a verified student (F11). |
| /sessions | Shows others' sessions to admin; explainer outranks content (F1, F50). |
| /notifications | Empty state imitates real items (F19). |
| /profile | Clear strength guidance; no account settings (F37). |
| /profile?edit=1 | Good labels and privacy choices; long, ungrouped (F70). |
| /verify | Strong success state; no graduate upgrade path (F66). |
| /admin/verifications | Calm empty state; queue itself unreviewed live; decision safety weak [src] (F8, F61-F63). |
| /members/[id] | Clear identity; phone order poor, non-mentors dead-end (F16, F17). |
| /jobs/[id] | Good content; Apply buried on phone, poster unlinked (F10, F32). |
