# Invitation Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the guest invitation in Supnik's section order (hero, dates, countdown, story, celebrations, venue, sign-off, Ahmedabad guide, bottom bar, save as image) as a calm, luxurious cherry-blossom page, with two server-decided tiers: full experience and invite only.

**Architecture:** The server's `buildView` gains `experience: 'full' | 'invite'` and, only for full invitations, the story, guide and countdown data; the client renders one page whose sections come from that view, so invite-only guests never receive full content. A new `Blossoms` layer (Web Animations, transform/opacity only) sits under all content. The quality gate's rules that encoded the old first-seconds layout are rewritten to the new structure first, so every later task is checked against the new design.

**Tech Stack:** Next.js 16.5.3 (App Router), React 19.3.1, TypeScript 5.9.3, Vitest 5.1.2, Playwright (gate), self-hosted WOFF2 fonts, WebP art layers.

**Spec:** `docs/superpowers/specs/2026-12-19-invitation-redesign-design.md`

## Global Constraints

- Palette: paper `#FCF5E9`, ink `#302638`, cherry `#E9ABAE`, iris `#66518B`, twilight `#343451`, luminous `#FFFCF4`, plus new gold `#86672F` (4.85:1 on paper, 5.13:1 on luminous). No other colour literals in code.
- Fonts: Noto Serif Gujarati 500 (Gujarati names), Cormorant Garamond 600 (names, headings, numerals), Source Sans 3 400/600 (practical text). No new font files.
- Sizes: dates, addresses and buttons ≥ 16 px; body ≈ 18 px.
- Banned copy (gate `COPY-NO-SLOGANS`): "save the date", "counting down", "two families", "a new chapter", "join us as we", "love story", etc. Do not change this rule.
- Only Rutu's cherry blossom, iris and cereus art (`ART-ONLY-SUBJECTS` unchanged). No photographs, no scenic images, no stock icon libraries, no `backdrop-filter`.
- No opening question anywhere (removed by Malav, 19 Dec).
- Venue names, addresses and map links come from each venue's Google Maps listing; links only, never an embedded map or a Maps request on load.
- Invite-only responses must not contain story, guide or countdown data, and non-visiting responses must not contain the places plan (server-side, not hidden in the browser).
- Places: no opening hours or prices stated; each place links to its Google Maps listing.
- Guest-facing new copy is `"status": "draft"` in `site/content/*.json` until Rutu & Malav approve.
- Security model unchanged: fragment secret → POST `/api/session` → `__Host-rm_session` cookie; every existing test keeps passing.
- Real guest data never enters git, previews, chat or logs. Demo data only (`DATA_MODE=demo`).
- Gate files (`.claude/quality/**`) change only in Tasks 1 and 2; each edit triggers the guard's approval prompt.
- Demo tiers: RM001 full, RM002 full, RM003 invite, RM004 invite, TEST-LONG full (its long name tests the sign-off and saved image). Visiting (from outside Ahmedabad): RM001, RM003, TEST-LONG yes; RM002, RM004 no.

### Page contract (data-testid), used by the gate and every UI task

| testid | where | meaning |
|---|---|---|
| `names` | both | the Gujarati→English names block (existing behaviour) |
| `salutation` | both | verbatim salutation, e.g. "Dear Mira," |
| `welcome` | both | welcome line |
| `when-where` | both | "16 · 17 · 18 February 2027 · Ahmedabad" (only permitted days) |
| `dates` | full | large numerals section |
| `countdown` | full | twilight band; children `[data-unit="days|hours|minutes|seconds"]` |
| `story` | full | carousel; cards `story-card`; last card holds `[data-art="cereus"][data-state]` |
| `events` | both | section; one `event-card` per permitted function, in time order |
| `event-card` children | both | `[data-role="day"]` weekday+date, `[data-role="time"]`, `[data-role="venue"]`, `event-calendar` (Apple Calendar .ics) link, `event-google` (Google Calendar) link, `event-directions` link (absent when venue is null) |
| `venues` | both | one `venue-card` per distinct non-null venue, with `venue-maps` link |
| `save-image` | both | "Save as image" button |
| `signoff` | both | closing lines |
| `guide` | full | Ahmedabad guide |
| `visit` | visiting guests, both tiers | "Your days in Ahmedabad"; one `visit-day` per day, each with `[data-role="anchor"]` (that day's functions) and 1–2 `visit-place` with a `visit-maps` link |
| `nav` | full | bottom bar links Home · Story · Events · Venue |
| `pause-flowers` | both | persistent control (existing) |
| `demo-banner` | both | "Sample invitation · fictional guests" (existing) |
| `[data-petal]` | both | each falling petal/blossom element, inside `[data-layer="blossoms"]` |

## Review Focus

1. Same phone opens an invite-only link (RM003) and then a full link (RM001): RM001's story must appear, and no RM003 content may flash. → test in Task 3 (`T-NEW-LINK-CLEARS-PREVIOUS-PARTY` extension) and Task 2 (R-TIERS).
2. A very long name in "See you in Ahmedabad, {name}." and in the saved image at 320 px and 200% zoom. → TEST-LONG is full; Task 2's R-REFLOW covers `signoff`, Task 5's `cardLines` test wraps it.
3. A guest whose only function has no venue yet (Sangeet): card says "Venue to be announced", no Directions, Venue section omits it, countdown still targets it. → test in Task 3 (`venuesFor`).
4. Opening the link on or after the first function's start: countdown must not show negative numbers. → test in Task 3 (`countdownTarget` returns the next future start, or null; section hides when null).
5. Phones without the share sheet for files (most Android browsers, desktop): Save as image must still give a PNG download. → test in Task 5 (`saveTarget`).

---

### Task 1: Rewrite the static gate rules for the new structure

**Files:**
- Modify: `.claude/quality/lib.mjs` (PALETTE)
- Modify: `.claude/quality/static-rules.mjs` (`FIRST-SECONDS-NO-GATE`, `DESIGN-NO-GLASS-PANELS-ICONS`)
- Modify: `.claude/quality/required-tests.json`
- Modify: `.claude/quality/selftest/selftest.mjs`
- Modify: `.claude/quality/README.md` (one row: what changed and why, dated 19 Dec 2026, quoting Malav's new direction)

**Interfaces:**
- Produces: `PALETTE.gold = '86672f'`; required test IDs `T-TIER-INVITE-ONLY` and `T-TIER-FULL` with `"when": ["src/server/view.ts"]`; `T-SAVE-IMAGE-PERMITTED` with `"when": ["src/app/i/saveImage.ts"]`.

- [ ] **Step 1: Change the self-tests first.** In `selftest.mjs`: replace the bad case `['FIRST-SECONDS-NO-GATE', 'src/app/z4.tsx', '<div className="countdown" />']` with `['FIRST-SECONDS-NO-GATE', 'src/app/z4.tsx', 'export const X = () => <div className="splash" />;\n']`; delete the bad case `['DESIGN-NO-GLASS-PANELS-ICONS', 'src/app/x.css', '.event-card { border-radius: 16px; }\n']`; add good-site files `src/app/card.css` = `.event-card { border-radius: 28px; color: #86672F; }\n` and `src/app/c.tsx` = `export const C = () => <section data-testid="countdown" className="countdown" />;\n`.
- [ ] **Step 2: Run** `node .claude/quality/selftest/selftest.mjs`. Expected: FAIL — the clean site now fails `DESIGN-PALETTE`, `DESIGN-NO-GLASS-PANELS-ICONS` and `FIRST-SECONDS-NO-GATE`.
- [ ] **Step 3: Implement.** Add `gold: '86672f'` to `PALETTE` and change its comment to "The six colours in the brief, plus the muted gold Malav approved on 19 Dec 2026." In `FIRST-SECONDS-NO-GATE` drop `'countdown'` and `'envelope'` from the banned identifier list and set the title to "No loading ritual, sound, 'enter' gate or embedded map on load" (keep the quote's other clauses). In `DESIGN-NO-GLASS-PANELS-ICONS` delete the border-radius block; title becomes "No glass effects and no stock icons". Add the two required tests: `T-TIER-INVITE-ONLY` "An invite-only invitation's response holds no story, guide or countdown", `T-TIER-FULL` "A full invitation's response holds the story, guide and countdown", both with quote "If that column is no, you simply give them the invite" / "if that column is yes, you give them the whole spiel"; and `T-VISIT-ONLY-IF-VISITING` "A guest not marked as coming from outside receives no places plan" (quote "we'll let you know if they are coming from outside"), when `src/server/view.ts`.
- [ ] **Step 4: Run** `node .claude/quality/selftest/selftest.mjs`. Expected: "All self-tests passed".
- [ ] **Step 5: Commit** the five files: "Gate: allow countdown, cards and a gold accent for the new invitation".

### Task 2: Rewrite the browser checks to the new page contract

**Files:**
- Modify: `.claude/quality/runtime.mjs` (R-FOLD, R-EVENT-ROWS → R-EVENT-CARDS, R-MID-TRANSITION, R-NAV, R-MOTION, R-REDUCED, R-NO-OVERLAY, new R-TIERS, R-SECOND-VISIT)
- Modify: `.claude/quality/contract.json` (`tiers`, `motion`)
- Modify: `.claude/quality/selftest/selftest.mjs` only if a check name it lists changes

**Interfaces:**
- Consumes: the page contract table above; `contract.json` gains `"tiers": { "RM001": "full", "RM002": "full", "RM003": "invite", "RM004": "invite" }` and `"motion": { "petalsMin": 10, "petalsMax": 28, "maxAnimations": 60 }`.
- Produces: check IDs used by `gate.mjs` summaries; no site code.

Checks to write (each replaces the old one with the same ID unless noted):
- **R-FOLD** — RM003 (invite) and RM001 (full) at 390×844 after 3.5 s: `names`, `salutation`, `welcome` fully in view; for RM003 the first `event-card` top is within 1.5 × 844 px of the page top.
- **R-EVENT-CARDS** (replaces R-EVENT-ROWS) — RM001 cards read `contract.events.RM001` in order; each card's `[data-role="day"]` matches a weekday and `[data-role="time"]` matches a time; each has `event-calendar` (href ends `.ics`) and `event-google` (href starts `https://calendar.google.com/`); `event-directions` (href starts `https://www.google.com/maps/`) present iff `[data-role="venue"]` is not "Venue to be announced". RM002 shows exactly one card.
- **R-MID-TRANSITION** — RM003: 400 ms after the first card becomes visible, `event-calendar` on card 1 is clickable (`elementFromPoint` hits it) and its href ends `.ics`.
- **R-NAV** — RM001: `nav` reads exactly Home · Story · Events · Venue; clicking "Events" brings `events` into view within 1.2 s without changing `location.hash`; Back from an `event-calendar` Google link opened in the same tab returns with scroll within 8 px. RM003: no `nav`.
- **R-MOTION** — keep pause, hidden-tab, transform/opacity, 10–22 s, no infinite loop, iris ≤ 2°. Change density to `motion.petalsMin`–`motion.petalsMax` visible at 390×844 (max over 20 one-second samples ≥ min, ≤ max); replace "petals crossed text" with "petals never above text": at the centre of every `names`, `salutation`, `welcome`, `when-where`, `event-card` box, `elementFromPoint` is never inside `[data-layer="blossoms"]`; `maxAnimations` from contract; drop the "calm while reading details" sub-check (no detail view any more).
- **R-REDUCED** — keep the name checks and "no running animations"; cereus: on RM001 scroll `story` into view and require the last `story-card`'s `[data-art="cereus"]` `data-state="open"`; drop the `/story` route visit.
- **R-NO-OVERLAY** — run on RM001 and RM003: no dialog, overlay or question before the invitation.
- **R-TIERS** (new) — RM003 page and every `/api/session`/`/api/view` response body: no `story`, `countdown`, `guide`, `nav` testids and no `"story"`, `"guide"`, `"countdownTo"` JSON keys. RM001: all present. `visit` present for RM001 and RM003, absent (testid and `"visit":{` JSON) for RM002 and RM004; no `visit-place` slot overlaps one of that day's functions. Then RM003 → RM001 in one context: `story` appears and no RM003 salutation text is ever visible during the switch (sample every 50 ms).
- **R-SAVE-IMAGE** (new) — RM002 at 390×844: clicking `save-image` (no `navigator.share` in headless Chromium) fires a download named `rutu-malav-invitation.png` of at least 1080×1350 px whose bytes start with the PNG signature; no request leaves the origin.

- [ ] **Step 1:** Make the contract.json edits.
- [ ] **Step 2:** Rewrite the checks above in `runtime.mjs`, reusing `ctx()`, `openInvite()`, `watch()`, `add()`.
- [ ] **Step 3: Run** `node .claude/quality/selftest/selftest.mjs` — Expected: "All self-tests passed". Then `node .claude/quality/gate.mjs` — Expected: the new checks FAIL against the old site (that is the red step); static rules and tests PASS.
- [ ] **Step 4: Commit** "Gate: browser checks for the two-tier, card-based invitation".

### Task 3: Server tiers, content and view model

**Files:**
- Modify: `site/src/server/store.ts` (`Invitation.experience`, `Invitation.name`)
- Modify: `site/scripts/seed.mjs` (read `experience` and `name` from `fixtures/demo-extras.json`)
- Modify: `site/fixtures/demo-extras.json` (`"tiers"` and `"names"` maps for RM001–RM004, TEST-LONG)
- Modify: `site/src/server/view.ts`, `site/src/lib/types.ts`
- Create: `site/src/server/content.ts`; `site/content/guide.json`; `site/content/places.json` (draft; each place checked against its Google Maps listing); reshape `site/content/story.json`
- Modify: `site/fixtures/events.json` (venue `name`, `address`, `map` from each venue's Google Maps listing; `map` becomes the Maps search query "<name>, <address>")
- Modify: `site/src/app/story/page.tsx`, `site/src/app/trivia/page.tsx` → `redirect('/')`
- Test: `site/tests/tiers.test.ts`; extend `site/tests/controller.test.ts`

**Interfaces:**
- Produces (types.ts):
  - `InvitationView` adds `experience: 'full' | 'invite'`, `name: string`, `venues: VenueCard[]`, `full: FullContent | null` (null for invite), and `visit: VisitPlan | null` (null unless visiting).
  - `VisitPlan = { days: { date: string; label: string; anchors: string[]; places: { slot: 'Morning' | 'Afternoon' | 'Evening'; name: string; area: string; text: string; maps: string }[] }[] }`
  - `VenueCard = { name: string; address: string; confirmed: boolean; maps: string; events: string[] }`
  - `FullContent = { days: string[]; month: string; countdownTo: string | null; story: StoryCard[]; guide: { phrases: { gu: string; say: string; means: string }[]; rules: { title: string; text: string }[] } }`
  - `StoryCard = { label: string; heading: string; text: string; art: 'cereus' | 'blossom' | 'twig' | 'branch-left' | 'branch-right'; placeholder: boolean }`
- Produces (view.ts): `venuesFor(events: EventDef[]): VenueCard[]`; `countdownTarget(events: EventDef[], tz: string, now: Date): string | null` (ISO with offset of the first start after `now`).
- Produces (content.ts): `loadFull(events: EventDef[], tz: string, now: Date): FullContent` — `story` items with `status: 'fixture'` get `placeholder: true`. `planVisit(events: EventDef[], tz: string, places: Place[]): VisitPlan` — days = distinct dates of the guest's functions; slots Morning 08:00–11:00, Afternoon 14:00–17:00, Evening 19:00–23:00; a slot is free when none of that day's functions (open-ended ones count 4 h) overlaps it; at most two places per day, no place repeated, picked in list order from `content/places.json` by slot.
- `name` default: the salutation with a leading "Dear " and trailing "," removed.

- [ ] **Step 1: Write failing tests** in `tests/tiers.test.ts`:
  - `T-TIER-INVITE-ONLY`: exchange RM003's secret; response JSON has `experience === 'invite'`, `full === null`, and `JSON.stringify(body)` contains none of `"story"`, `"guide"`, `"countdownTo"`, nor the story heading strings from `content/story.json`.
  - `T-TIER-FULL`: exchange RM001's secret; `experience === 'full'`, `name === 'Mehta family'`, `full.days` equals `['16', '17', '18']`, `full.month === 'February 2027'`, `full.story.length` between 4 and 5, last story card `art === 'cereus'`.
  - `venuesFor`: RM004 (Sangeet + Wedding) returns exactly one venue, "Evara Greens", with `events: ['Wedding']`.
  - `countdownTarget`: with `now = 2027-02-17T12:00+05:30` and RM001's events it returns `2027-02-17T19:30:00+05:30`; with `now = 2027-02-19T00:00+05:30` it returns `null`.
  - `T-VISIT-ONLY-IF-VISITING`: RM002's response has `visit === null` and no `"places"` key; RM001's `visit.days` has three days, Tue 16 has no Evening place, Thu 18 has no Afternoon or Evening place, and no place repeats.
  - In `controller.test.ts`: exchanging RM003 then RM001 clears RM003's view before RM001 renders (extend the existing `T-NEW-LINK-CLEARS-PREVIOUS-PARTY` pattern).
- [ ] **Step 2: Run** `cd site && npx vitest run tests/tiers.test.ts` — Expected: FAIL (`experience` undefined).
- [ ] **Step 3: Implement** store/seed/extras fields, `content.ts`, `venuesFor`, `countdownTarget`, and `buildView` (sets `full` only when `inv.experience === 'full'`). Look up each venue on Google Maps (web search for its Maps listing) and record the listing's name and address. Content drafts (all `"status": "draft"` except story items, which stay `"fixture"` placeholders):
  - guide phrases: કેમ છો (Kem cho, "How are you?"), મજામાં (Majama, "All good"), જમવા ચાલો (Jamva chalo, "Let's eat"), આવજો (Aavjo, "Goodbye, come again"). Rules: "February" — "Warm afternoons, cool nights. Bring a light shawl for the evenings."; "The food" — "Everything is a little sweet. This is not a mistake."; "The dhol" — "When it starts, you dance. Resistance has never worked."
  - story placeholders: five cards labelled "Chapter one" … "Chapter five", heading "Your words here", text "This passage comes from a short interview with each of us.", arts `twig, blossom, branch-left, branch-right, cereus`.
  - `/story` and `/trivia`: `redirect('/')` from `next/navigation`.
- [ ] **Step 4: Run** `cd site && npx vitest run` — Expected: all tests PASS (13 existing + new).
- [ ] **Step 5: Commit** "Two tiers on the server: full content only for full invitations".

### Task 4: The blossom layer

**Files:**
- Create: `site/src/components/Blossoms.tsx` (replaces petal logic in `Motion.tsx`; keep `Motion.tsx` only for the pause control and `html[data-motion]` state, or fold both into `Blossoms.tsx` and delete `Motion.tsx`)
- Copy art from `main`: `assets/art/petal-1…8.webp` → `site/public/art/fuji-petal-1…8.webp`; `assets/art/branch-left.webp`, `branch-right.webp` → `site/public/art/branch-left.webp`, `branch-right.webp` (`git show origin/main:assets/art/<f> > site/public/art/<new>`)
- Test: covered by gate R-MOTION / R-REDUCED (browser), plus `tests/blossoms.test.ts` for the pure scheduler

**Interfaces:**
- Produces: `<Blossoms density={number} />` rendering `<div data-layer="blossoms" aria-hidden="true">` with `position: fixed; inset: 0; z-index: 0; pointer-events: none`; all content sits in `z-index: 1`. `planFlight(rand: () => number, width: number, height: number): Flight` in `site/src/components/blossomPlan.ts` returning `{ x0, x1, delay, duration, rotate, flutter, scale, depth, art }` with `duration` in 10 000–22 000 ms and `delay` staggered 0–duration.
- Density: `Math.round(16 * Math.min(1.6, innerWidth / 390))`; about 1 in 6 flights uses `blossom-turn.webp` (a whole blossom), the rest the eleven petal images; on the `countdown` band opacity × 0.6.

- [ ] **Step 1: Write failing test** `tests/blossoms.test.ts`: 500 `planFlight` calls with a seeded RNG → every duration within [10000, 22000], delays not all equal (≥ 20 distinct), whole-blossom share between 10% and 25%, `x1 - x0` varies in sign.
- [ ] **Step 2: Run** `npx vitest run tests/blossoms.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `blossomPlan.ts` and `Blossoms.tsx` with Web Animations (`el.animate`, transform/opacity only, `iterations: 1`, re-plan on `finish`), pause via `html[data-motion="paused"]`, stop on `visibilitychange`, IntersectionObserver lowering opacity over `countdown`, none under `prefers-reduced-motion: reduce`.
- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS.
- [ ] **Step 5: Commit** "A fuller blossom fall behind the text".

### Task 5: The page — design system and sections

**Files:**
- Rewrite: `site/src/app/globals.css` (keep @font-face blocks; new tokens incl. `--gold: #86672F`, type scale, `.section`, `.eyebrow`, `.card`, `.band-twilight`, `.bottom-bar`)
- Rewrite: `site/src/app/i/Invitation.tsx` (exchange/revalidate logic kept from today; renders sections from the view)
- Create: `site/src/app/i/sections/{Hero,Dates,Countdown,Story,Events,Venues,SignOff,Guide,Visit,BottomBar}.tsx`
- Delete: `site/src/app/i/EventView.tsx`, `site/src/app/i/Arrow.tsx`, `site/src/components/TopBar.tsx` (move `demo-banner` into `Hero`'s top line), old petal markup in `site/src/app/i/page.tsx`
- Modify: `site/src/app/page.tsx` (calling card restyled to the same system; text unchanged)
- Create: `site/src/app/i/saveImage.ts`, `site/src/app/i/sections/SaveImage.tsx`
- Test: `site/tests/saveImage.test.ts`, gate browser checks

**Interfaces:**
- Consumes: `InvitationView` (Task 3), `<Blossoms>` (Task 4), `Names` (existing, unchanged behaviour).
- Produces: in `site/src/app/i/saveImage.ts`: `cardLines(view: InvitationView): { title: string; salutation: string; whenWhere: string; events: { day: string; name: string; time: string; venue: string }[]; footnote: string }` (only the view's own events; footnote "Saved copies do not update. Your invitation link always has the latest."), `drawCard(lines, art: CanvasImageSource): HTMLCanvasElement` (1080×1350, paper background, branch top-left, Cormorant names, Source Sans details, wraps long lines), and `saveTarget(nav: { canShare?: (d: ShareData) => boolean } | null, file: File): 'share' | 'download'`. `SaveImage.tsx` button (`data-testid="save-image"`, label "Save as image") calls `navigator.share({ files: [file] })` for 'share', otherwise clicks a temporary `<a download="rutu-malav-invitation.png">`.

Section rules (from the spec; exact copy where fixed):
- Order for full: Hero → Dates → Countdown → Story → Events → Venues → Save as image → SignOff → Guide → Visit; BottomBar fixed. Invite: Hero → Events → Venues → Visit → Save as image → SignOff. Visit only when `view.visit`.
- Hero: eyebrow "The wedding of", names, `when-where`, `salutation`, `welcome` (invite: the existing welcome line; full: "{name}, we're so glad you're here."), optional note, a text link "Open the invitation" that scrolls to the next section.
- Dates: eyebrow "The dates", heading "Ahmedabad, this February.", numerals `days.join(' · ')` in gold, `month` beneath.
- Countdown: eyebrow "Until we see you", four units with labels Days · Hours · Minutes · Seconds; hidden when `countdownTo` is null; ticks every second with `setInterval`, cleared on unmount.
- Story: eyebrow "Our story", heading "How we got here.", hint "Swipe sideways", horizontal scroll-snap track with dots and prev/next buttons (keyboard reachable); placeholder cards carry a small "Placeholder" label.
- Events: eyebrow "The celebrations", heading count-aware ("One evening to dress up for." / "Four reasons to dress up." — map 1–4 to One/Two/Three/Four), cards numbered 01…, actions "Apple Calendar" (`.ics`), "Google Calendar" and "Directions".
- Venues: eyebrow "The venue" / "The venues", card per venue, "Open in Google Maps".
- SignOff: "See you in Ahmedabad, {name}." then "Rutu & Malav".
- Guide: eyebrow "Before you arrive", heading "An Ahmedabad survival guide.", phrases list (Gujarati with `lang="gu"`, transliteration, meaning), rules cards.
- Visit: eyebrow "Travelling in", heading "Your days in Ahmedabad.", one card per day (weekday + date, anchor line, places with slot label, name, area, line, "Open in Google Maps"), footnote "Check timings on Google Maps before you go."
- Back to top: a small round button bottom-right (above `pause-flowers`), shown after the first screen, full tier only.
- BottomBar: four text buttons using `scrollIntoView({ behavior: 'smooth' })` (instant under reduced motion), active state from IntersectionObserver; never changes `location.hash`.
- Reveal: `.reveal` fades up 12 px once via IntersectionObserver; none under reduced motion.

- [ ] **Step 1: Write failing test** `tests/saveImage.test.ts` named `T-SAVE-IMAGE-PERMITTED …`: `cardLines` of RM002's view has exactly one event, "Wedding", and its text contains no other function name; `saveTarget(null, f) === 'download'`; `saveTarget({ canShare: () => true }, f) === 'share'`; `saveTarget({ canShare: () => false }, f) === 'download'`; `saveTarget({}, f) === 'download'`.
- [ ] **Step 2: Run** `npx vitest run tests/saveImage.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `saveImage.ts`, `SaveImage.tsx`, the sections, CSS and the rewired `Invitation.tsx`.
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit && npm run build` — Expected: all PASS, build succeeds.
- [ ] **Step 5: Run** `node ../.claude/quality/gate.mjs` — Expected: 0 failing (waiting/not-built counts may remain).
- [ ] **Step 6: Commit** "Redesigned invitation: Supnik structure, quieter and in Rutu's cherry blossom".

### Task 6: Visual proof and the open sample address

**Files:**
- Create: `/tmp/claude-0/s/994054311612/scratchpad/shots/redesign.cjs` (screenshot script, not committed)

- [ ] **Step 1:** Screenshot at 390×844 (deviceScaleFactor 2) and 1440×900: RM001 hero, dates, countdown, story, events, venue, sign-off, guide; RM003 full page; RM001 with reduced motion; plus the saved image for RM001 and TEST-LONG. Look at every image; fix clipped text, petals over text, awkward gaps, repeated art in one view. Re-run the gate after fixes.
- [ ] **Step 2:** Push the branch (`git push origin claude/invitation`).
- [ ] **Step 3:** Seed, copy `site/.demo-links.json` to the scratchpad, then from `site/` run the pinned CLI `vercel deploy --prod --yes --token proxyinjected --env DATA_MODE=demo --build-env DATA_MODE=demo --build-env NEXT_TELEMETRY_DISABLED=1` (guard asks). Expected: READY, `https://rutuwedsmalav-invitation.vercel.app`.
- [ ] **Step 4:** Open RM001 and RM003 on the live address in a phone browser; confirm tiers and no console errors.
- [ ] **Step 5:** Send Malav the screenshots and the four new links (which are full, which are invite only).
