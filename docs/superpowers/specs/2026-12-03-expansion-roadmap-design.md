# Expansion after the freeze was lifted: build order and first design

3 December 2026 (D-054). Status: build order accepted on 3 December. Times are rough estimates.

Each piece is finished completely before the next starts: schema, row security, pgTAP, server code, screens with loading, empty and error states, browser check, logs.

> 4 December 2026: the order below was replaced from piece 2 on by D-060. See `2026-12-04-verified-groups-design.md`.

## Build order

| # | Piece | What it adds | Estimate |
|---|---|---|---|
| 1 | People filters | Batch, department, graduation year, location, industry, open to mentor | half a day |
| 2 | Profile photos | Upload, crop-free square display, who may see it follows profile visibility, removal | 1 day |
| 3 | Jobs details | Category, work mode (on site, remote, hybrid), salary text, deadline, skills, filters; "Ask about a referral" links to the poster's mentoring times when they mentor | 1 to 1.5 days |
| 4 | Events | Published events, RSVP, capacity, types Reunion, Workshop, Meetup; verified graduates and admins create | 2 days |
| 5 | Safety tools | Report, block, admin removal queue, conduct rules page. Needed before 6 and 7 | 2 days |
| 6 | Community | Posts in Tech, Higher Study, Campus Talk; comments; one "support" reaction | 4 days |
| 7 | Messages | Connection request, then one-to-one text; block and report from the thread | 5 days |

Total about 16 to 17 working days, which leaves time in the month for user testing and the report only if testing starts after piece 4. Recommendation: stop for user testing after piece 4.

Not planned: paid tickets (payments stay future work), a photo gallery before storage limits are checked.

Before designing 2 and 7, check the current free-tier limits for Supabase storage and Realtime.

Menu: the phone bar keeps Home, Network, Mentoring, Jobs, Profile until Community exists. Then Profile moves to the top bar, Community takes its place, and Events is reached from Home and the desktop menu.

## Piece 1: People filters

Status: built on 3 December (D-055). One point below is not met: the pages are streamed, so nothing in the page body is shown with JavaScript off.

The plan (Master File 6.4) lists these filters; only All, Students and Graduates were built.

- **Screen:** the search box and the three pills stay. A "Filters" panel below them holds department, batch, graduation year, location, industry and an "Open to mentor" tick box. Filters live in the address, work without JavaScript, show as removable chips, and have a "Clear filters" link. Choices are offered only for values that listed members actually have.
- **Database:** new optional arguments on `search_members` and `search_members_hybrid`, applied before ranking, so word and meaning matches are filtered the same way and counts stay right. A small function returns the available choices under the viewer's own row security.
- **Tests:** pgTAP for each filter, combinations, and that filters never reveal private or unverified profiles; unit tests for reading the address; a browser check; the search evaluation rerun with no filters to show ranking is unchanged.
