# Invitation redesign: Supnik's structure, quieter and more luxurious

Date: 19 Dec 2026. Approved by Malav in conversation (design as described, plus the two-tier answer below).

## Why

Every guest should open their private link and feel the invitation was made for them, by people
with taste. The current sample (`site/`, branch `claude/invitation`) works securely but reads as
"vanilla": one short page, two or three petals, almost no structure. Malav sent 13 screenshots of
supnik.in as the **structural** reference and the lowest bar for quality. Take its architecture,
not its words, images or design files.

## What Malav asked for (his words, paraphrased only where noted)

- Supnik's architecture as the skeleton, but "more subtle, classy, luxury looking. It has to be
  minimal." "I don't like too many busy pictures." "I love cherry blossom."
- Far more falling blossoms than the sample ("they are too less").
- Private links he controls. Per guest he changes only: **the name**, **which functions** they are
  invited to, and **one yes/no column**:
  - **yes = full experience**: "the whole spiel", the story and the fun sections.
  - **no = invite only**: "just basically the page where we are inviting them, and then for the
    functions they've been invited to, the location and everything". Mostly for business
    associates and colleagues. They do not go through the fun pages.
- He will provide the guest list later.

## Goals

1. Rebuild the guest page in Supnik's order (below), in the existing palette, fonts and cherry
   blossom art, so it looks expensive and calm on a 390 × 844 phone first, then laptop.
2. Two tiers decided by the server per invitation; an invite-only guest never receives the
   full-experience content in the page or the network response.
3. A much fuller, beautiful blossom fall that never covers text.
4. Keep everything the current build already guarantees: private fragment links, sessions, only
   permitted functions in every response, calendar files, Directions, Back, Pause flowers,
   reduced motion, Gujarati-then-English names.

## Non-goals (this round)

- RSVP (Supnik's floating envelope). Comes later; leave room for a floating button.
- The host page and database for uploading the real list (next round, see "Later").
- Real story, trivia or guide facts. Placeholders are clearly marked until Rutu & Malav supply them.

## Anti-goals (a failure even if it works)

- Busy scenic pictures, AI-looking resort scenes, photo collages. Supnik's images are the thing to
  leave behind.
- Looking like a game: heavy purple, cartoon flowers, bouncy motion, confetti.
- Invented personal facts, memories or relationships in guest-facing words.
- Real guest names in git, previews, chat or logs.
- Petals drawn over text, or motion that makes reading harder.

## Guest experience, in order

Shared look: cotton-paper background (#FCF5E9) with a faint paper grain; Rutu's painted cherry
branch (existing layers in `public/art/`) entering from the upper left; ink (#302638) text;
Cormorant Garamond Semibold for names and headings, set in spaced capitals for section titles;
Source Sans 3 for practical text; one new **muted gold** accent for small labels, hairlines and
numerals; luminous white (#FFFCF4) cards with a hairline border and soft shadow; twilight
(#343451) for the one dark band. Generous margins. One idea per screen.

### Full experience ("yes")

1. *(Removed 19 Dec, Malav: no "How do you know us?" question. Each guest's link already carries
   their name and content, so the page opens straight onto the hero.)*
2. **Hero.** "The wedding of" / RUTU & MALAV / the guest's dates and city
   ("16 · 17 · 18 February 2027 · Ahmedabad", only the days they are invited to) / "Mira, we're so
   glad you're here." / a quiet "Open the invitation ↓" that scrolls on.
3. **Save the date.** Eyebrow label, one heading, two short lines, then very large gold numerals of
   their days (e.g. 16 · 17 · 18) with "February 2027" beneath.
4. **Countdown** on the twilight band: days, hours, minutes, seconds to the guest's first
   function, in large thin numerals. Blossoms keep falling here, lighter.
5. **Our Story.** "Swipe sideways" carousel of 4–5 numbered cards (01–05). Each card: paper wash,
   one painted bloom or sprig, a place/year label, a heading and one or two lines. Works without
   swiping (dots + arrows; keyboard). Placeholder text is labelled as such.
6. **Celebrations.** One tall card per permitted function, numbered: weekday and date, function
   name, time, venue, a line of description if we have one, and three actions: **Apple Calendar**
   (time-zone-aware .ics, which iPhone opens straight into Calendar), **Google Calendar**, and
   **Directions** (Google Maps). No photographs; a single painted sprig per card.
7. **Venue(s).** A calm card per distinct venue with the address and "Open in Google Maps".
   Venue names, addresses and map links are taken from each venue's Google Maps listing (Malav,
   19 Dec). The exact entrance pin still needs confirming on the day of the visit.
7b. **Save as image** (both tiers). A button that makes a portrait image of this guest's
   invitation (painted branch, names, salutation, their dates, each of their functions with day,
   time and venue) and opens the phone's share sheet so it can be saved to Photos; elsewhere it
   downloads a PNG. The image holds no link. A line says saved copies don't update themselves.
8. **Sign-off.** "See you in Ahmedabad, Mira." Two lines from Rutu & Malav, the optional personal
   line, then "Rutu & Malav" in script-like Cormorant.
9. **Ahmedabad survival guide** (draft, needs their approval before launch): four Gujarati phrases
   with meanings, then three or four gentle "house rules" cards (February weather, food, dhol).
9b. **Your days in Ahmedabad** (only for guests marked as coming from outside Ahmedabad; Malav,
   19 Dec; both tiers, since colleagues fly in too). One card per day of their stay (the days of
   their own functions). Each card names that day's function as its anchor ("Evening: Engagement
   and Reception") and suggests one or two places for the free part of the day, picked so they
   never clash with that guest's functions: a morning in the old city before an evening function,
   a stepwell or the riverfront between the Mehndi and the Sangeet. Each place: name, area, one
   line, "Open in Google Maps". Places and facts are checked against their Google Maps listings;
   no opening hours are stated (the card says to check them on Maps). Draft until approved.
10. **Bottom bar**, text only, no icons: Home · Story · Events · Venue. Highlights the section in
    view. A small back-to-top button appears after the first screen.

### Invite only ("no")

One page: paper, branch, names (Gujarati then English), the greeting, the dates and city that
apply, a short welcome, then the function cards (as in 6), the venue card(s) (as in 7), Save as
image (7b), then a short sign-off. Guests marked as coming from outside also get "Your days in
Ahmedabad" (9b) before the sign-off. No countdown, story, guide or bottom bar. Same blossoms.

## Motion

- **Blossoms:** about 15–20 petals and the occasional whole small blossom on a phone at any moment
  (scaled up on wider screens), drawn from Rutu's petal/blossom layers. Varied depth, size,
  rotation and drift on a shared gentle breeze; staggered so there is no visible loop. Always
  **behind** text and controls (layer order), never above them. Lighter on the twilight band.
- Section reveals: short fade-and-rise (opacity/transform only), once.
- "Pause flowers" stays, and reduced motion shows still art and no reveals.
- Stops when the tab is hidden; transforms and opacity only.

## Data

Per invitation the server knows: the stable ID, the **name** used in personal lines ("Mira",
"Mehta family"), the salutation (default "Dear {name},"), party size (default 1; only changes
"you" to "you all"), an optional personal note, the permitted functions, and
**experience: full | invite**, and **visiting: yes | no** (coming from outside Ahmedabad). The demo data keeps the brief's exact demo CSV and adds the
experience flag (and any extra demo guests needed to show both tiers) in the demo extras file. The
future upload template gets `full_experience` and `from_outside_ahmedabad` yes/no columns.

## Approaches considered

1. **One page, server picks the sections per invitation (chosen).** The view model gains
   `experience` and, only for full invitations, the story/guide/countdown data. One codebase, one
   design system; invite-only guests never receive the extra content.
2. Two separate pages for the two tiers. Simpler per page, but duplicates the hero, cards and
   motion, and they would drift apart.
3. Send everything and hide sections in the browser. Rejected: the brief forbids shipping content
   a guest isn't meant to have.

## Quality gate changes needed (each change asks Malav for OK)

The gate enforces the earlier brief, which ruled out parts of this design. Change only these:

- Countdown: allowed on full invitations (the brief's "no countdown" was about the first seconds).
- `DESIGN-NO-GLASS-PANELS-ICONS`: allow rounded cards (cards are now the structure); keep the bans
  on glass/blur panels and stock icon libraries.
- `DESIGN-PALETTE`: add one muted gold accent.
- Motion density: 15–20 petals instead of 2–5; the runtime check changes from "petals never cross
  text" to "petals are always layered behind text and controls".
- `ART-ONLY-SUBJECTS`: unchanged (cherry blossom, iris, cereus only).
- `CONTENT-APPROVAL`: extend to the survival guide and the places list.
- Required tests: add "invite-only response contains no story, guide or countdown", "full
  response contains them" and "a guest not marked as visiting receives no places plan"; keep every
  existing security test.

## Builder check: answers and calls

- **Other gate checks built for the old first-seconds layout** (`R-FOLD`, `R-MID-TRANSITION`,
  `R-NO-OVERLAY`, `R-EVENT-ROWS`, `R-NAV` in `runtime.mjs`): Malav's new direction supersedes that
  part of the brief, so the design wins and these checks are rewritten to the new structure
  (my call, each change still asks Malav). Intent kept: invite-only shows its first function card
  without a gate and with Add to calendar/Directions usable at once; full opens straight onto
  the hero; one-function guests get one full card; Back keeps scroll; the bottom
  bar replaces the top text menu for full invitations; invite-only has no menu.
- **Trivia and the old `/story`, `/trivia` pages** (my call): Story becomes a section of the full
  invitation, delivered by the server only to full invitations. `/story` and `/trivia` stop being
  public pages (redirect to `/`). Trivia is hidden until Rutu & Malav supply answers (the brief's
  "hide unfinished sections"); it returns later as a full-experience section. The reduced-motion
  "fully open cereus" check moves to the story's last card.
- **Art source** (my call): only Rutu's own cherry blossom painting, from two of her works already
  in the repo: the portrait watercolour layers in `site/public/art/` and the branches and eight
  petals cut from her Fuji painting (`assets/art/branch-left.webp`, `branch-right.webp`,
  `petal-1…8.webp` on `main`). Minimal means most cards are typographic; art appears once per
  section (hero branch, a sprig on the story cards in varied crops and orientations, a single
  petal motif on event cards), never the same crop twice in one view. If Rutu paints a few more
  sprigs later they drop straight in.

## Left to the builder

Exact copy drafts (marked draft), spacing, type scale, card proportions, carousel mechanics,
petal physics, which painted layer sits on which card, desktop composition, the demo guests used
to show both tiers, and the visual QA screenshots to send.

## Later (next round)

Host page for Rutu & Malav: upload the list (name, functions, full_experience yes/no), preview a
guest, copy each WhatsApp message with its link, revoke/reissue. Needs a free Supabase database
connected inside Vercel. RSVP after that.
