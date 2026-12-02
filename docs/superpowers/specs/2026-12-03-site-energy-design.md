# Landing-page energy on every page (approved by the owner, 3 Dec 2026)

Goal: every page shares the landing page's dark forest, moving dots and glows, route-and-dot motif,
rising headings, staggered arrivals and responsive hover.

Approach: upgrade the shared parts (shells, page header, portrait, empty state, a list entrance),
then per-page touches. Rejected: redesigning each page by hand (too slow); an animation library
(heavier on phones, reverses D-038).

Order, each pushed after checks: 1 shared layer; 2 dashboard, directory, member, sessions, jobs;
3 about, help, privacy, sign-in, sign-up, password pages; 4 profile, verify, notifications, admin,
post a job, job detail.

Limits: inputs and buttons never move or wait for an animation after the page's entrance; no pinned
scroll or globe inside the app; real data only; no blur on long lists; transform and opacity move.

Checks: lint, typecheck, unit tests, production build, landing.py, ui_audit.py on all routes, the
flow scripts for pages whose markup changed.
