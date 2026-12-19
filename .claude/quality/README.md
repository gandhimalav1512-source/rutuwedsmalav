# The quality gate, in plain English

`BRIEF.md` is your brief, word for word. Everything in this folder exists to prove the invitation follows it.

## When it runs

| Moment | What happens | Can Claude carry on? |
|---|---|---|
| Claude edits a file in `site/` | That file is checked against the design, copy, motion, security and data rules | No: the problem is reported straight back and must be fixed first |
| A shell command changes files in `site/` | Every changed file is checked the same way | No, same as above |
| Claude tries to finish a turn | The whole gate runs: file rules, required tests, a real build, and browser checks on a simulated phone | No while anything fails. After 8 attempts at the *same* failure the turn may end, with a warning, so a problem that needs you cannot loop forever |
| Anyone pushes the invitation to `main` (going live) | The **launch** gate runs: everything must pass, nothing may be "not built yet", and every box in `SIGNOFF.md` must be ticked by you on github.com | Blocked if anything fails; if it passes, a person still has to approve |
| Production deploy, DNS, database, messaging guests, GitHub merges | Asks first; production deploys also need the launch gate | Only with approval |
| Updating the open sample address `rutuwedsmalav-invitation.vercel.app` (you agreed to it on 19 Dec 2026) | Allowed only as one plain `vercel deploy --prod` from `site/`, linked to that project, with `DATA_MODE=demo` (fictional guests). The file checks must pass. Domains, aliases and DNS still need the launch gate | Only with approval; never touches rutuwedsmalav.com |
| Redesign, 19 Dec 2026 ("this is like the architecture reference of the website that I want you to take and build on it") | The gate now allows a countdown section, rounded cards and one muted gold accent (#86672F). It requires tests that invite-only guests get no story, guide or countdown, that only guests from outside Ahmedabad get the places plan, and that the saved image holds only the guest's own functions | Same as every other rule |

## Statuses

- **pass**: checked and correct
- **fail**: Claude must fix it
- **waiting**: needs you (a tick in `SIGNOFF.md`)
- **not built yet**: fine while building; at launch this counts as a failure

## What is checked (brief → rule)

- **Only cherry twig, iris and cereus**: no hearts, stars, butterflies, other flowers, arches, glitter or emoji, in file names, class names, alt text or text (ART-ONLY-SUBJECTS); no photos (ART-NO-PHOTOS); never stretched (ART-NO-STRETCH)
- **Six colours only** (DESIGN-PALETTE); **three fonts, self-hosted WOFF2 with licences** (DESIGN-FONTS, DESIGN-FONT-FILES, R-FONTS); **16 px minimum, 18 px body** (DESIGN-MIN-SIZE, R-SIZES); **contrast measured on the painted background** (R-CONTRAST); no glass, rounded panel stacks or stock icons (DESIGN-NO-GLASS-PANELS-ICONS)
- **No generic slogans or invented relationships** (COPY-NO-SLOGANS, COPY-NO-INVENTED-RELATIONSHIPS)
- **First seconds**: Gujarati first, held about 1.7 s, about 800 ms crossfade, never cycles, English on later visits, no layout shift, buttons usable immediately (R-FIRST-SECONDS, R-SECOND-VISIT, R-MID-TRANSITION); no countdown, sound, gate or map on load (FIRST-SECONDS-NO-GATE, R-NO-OVERLAY); fits a 390×844 phone (R-FOLD); ruled event lines with arrow and day/time, "View wedding details" for one event (R-EVENT-ROWS); Gujarati as real text with `lang="gu"` and no letter-spacing (GU-LANG)
- **Motion**: 2–5 petals, 10–22 s, only transform and opacity, a quiet zone around text, pause, hidden-tab stop, calm while reading, reduced-motion mode (MOTION-*, R-MOTION, R-REDUCED)
- **Privacy and security**: secret only in the `#fragment`, removed from history, one same-origin POST, HttpOnly SameSite cookie, nothing in browser storage (SEC-LINK-HANDLING, SEC-FRAGMENT-FLOW, R-FRAGMENT); RM002 never sees another party's details, even in network responses (R-ISOLATION, T-RM002-ONLY-WEDDING); headers (SEC-HEADERS-CONFIG, R-HEADERS); no trackers or third-party requests (SEC-NO-THIRD-PARTY, R-NO-THIRD-PARTY); database row-level security and digests only (SEC-DATABASE, T-RLS-DENY-BY-DEFAULT, T-DIGEST-ONLY); no real guest data (DATA-NO-REAL-GUESTS)
- **Every scenario in "Working proof"** has a required automated test (`required-tests.json`: other event denied, extra seat denied, mixed family, duplicate saves, revoked link, changed venue, expired session, new event private, conflicting reimport, host totals, CSV cases, and more)
- **Your approvals** (`SIGNOFF.md`): exact Gujarati text, hosts, events, story, trivia, FAQ, art proof, device proof, production test, paid services, DNS, publishing

## What it cannot do

- It cannot judge beauty. The art proof is your tick (SO-ART), after you've seen the screenshots.
- It cannot test your real phones, real WhatsApp previews or real entrance pins. That is SO-DEVICE.
- It is a guardrail, not a lock. Someone determined at a terminal could get round any hook; the point is that nothing gets round it by accident.

## Commands

- `node .claude/quality/gate.mjs`: full check while building
- `node .claude/quality/gate.mjs --mode launch`: the publish check
- `node .claude/quality/selftest/selftest.mjs`: proves the gate itself catches what it should
