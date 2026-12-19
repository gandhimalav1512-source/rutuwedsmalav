# Decisions made while building the invitation redesign (19 Dec 2026)

## Rulings I made

- Task 1: Ruling: added T-VISIT-ONLY-IF-VISITING and T-SAVE-IMAGE-PERMITTED required tests (user's mid-turn request for a visitors' section) — spec 9b — cost if wrong: one extra required test
- Task 2: Ruling: R-FIRST-SECONDS and R-SECOND-VISIT run on RM003 (invite-only), not RM001 — on a full invitation the first function card sits several screens down, so "event buttons usable promptly/never shift" belongs to the tier where it sits under the names — cost if wrong: the full tier's first seconds are covered only by R-FOLD/R-REDUCED.
- Task 2: Ruling: R-NAV's "Back keeps scroll" sub-check replaced by "outside links open a new tab with noreferrer" — the bottom bar no longer navigates, so there is no in-site page to go Back from — cost if wrong: none found.
- Task 2: Ruling: R-CONTRAST hides the blossom layer while measuring — petals drift past text and never rest; with 10-28 petals a paused frame would grade a passing petal, not the page — cost if wrong: a petal could briefly lower contrast under small text.
- Task 2: Ruling: "petals never above text" is tested by making the blossom layer hittable for one frame and hit-testing text boxes (elementFromPoint skips pointer-events:none) — plan's literal method could never fail — cost if wrong: none.
- Task 2: Ruling: R-TIERS also checks visit slots against contract.visitForbidden and Google Maps hrefs — spec 9b — cost if wrong: none.
- Task 3: Ruling: visit days run from the guest's first to last function date, including free days in between (plan said only function days) — a guest at Tue and Thu functions is in town on Wed — cost if wrong: one extra card.
- Task 3: Ruling: names are derived from the salutation only (no "names" map in demo-extras) — gives the same demo names; YAGNI — cost if wrong: an override field later.
- Task 3: Ruling: dropped `single` from the view and its assertion in T-RM002-ONLY-WEDDING (replaced by a venues assertion) — the "View wedding details" action no longer exists in the card design — cost if wrong: none.
- Task 3: Ruling: no new controller test for RM003→RM001; the existing T-NEW-LINK-CLEARS-PREVIOUS-PARTY is tier-agnostic and R-TIERS checks the switch in a browser — cost if wrong: none.
- Task 3: Ruling: venues marked confirmed=true because they now match Google Maps listings (place IDs); @Mango PIN 380059 per Google (venue site says 380054) — Malav asked for Google Maps as the source — cost if wrong: one PIN digit.
- Task 4: Ruling: the falling petals use only Rutu's three pale portrait petals and the whole blossom; the eight Fuji petal cut-outs were left out — at petal size they read as dark magenta blots, against "subtle, classy" — cost if wrong: less variety of petal shapes.
- Task 4: Ruling: "Pause flowers" keeps one label and toggles aria-pressed (toggle-button pattern), hidden under reduced motion where nothing moves — cost if wrong: none.
- Task 4: Ruling: first round of each petal starts mid-flight (currentTime = delay) so the page opens with petals already falling — cost if wrong: none.
- Task 5: Ruling: opening screen reads exactly "Dear {name}, / We are pleased to invite you to the wedding of / Rutu & Malav", the same for one person, a couple or a family (Malav, 19 Dec); the "The wedding of" eyebrow, the date line and the "{name}, we're so glad you're here" welcome are gone from it — cost if wrong: the dates first appear one scroll down (Dates section and event cards).
- Task 5: Ruling: closing line is "See you in Ahmedabad." without the name — the name appears once, on the opening screen, after Malav objected to it repeating — cost if wrong: a slightly less personal close.
- Task 5: Ruling: type scale by role — names clamp(26px,13.5vw,92px) > section headings 32–52px > guest's name 29–44px (Source Sans 3, as R-FONTS requires) > card titles > body 17–20px > eyebrows 16px caps; lead-in line 18–22px in iris — cost if wrong: Malav re-ranks sizes.
- Task 5: Ruling: greeting sits in a fixed 150px bottom-aligned slot above the names so the names never move when the view arrives (R-FIRST-SECONDS) — cost if wrong: a very long salutation overflows upward into the branch.
- Task 5: Ruling: petal sizes raised (blossoms 28–42px, petals 15–27px) after visual review; hero twig moved to the bottom-right corner on phones; "Open the invitation" lifted (has-bar hero padding-bottom 132px) because the pressed "Pause flowers" pill sat on its box — cost if wrong: none.
- Task 5: Ruling: gold token is named --accent; the static gate's named-colour rule matches "gold" inside var(--gold) — cost if wrong: none.
- Task 5: Ruling: Visit days with no suggestion read "A free day between celebrations" — draft copy for approval — cost if wrong: copy change.
- Task 6: Ruling: the saved image follows the opening screen's order (guest, invitation line, names) instead of "THE WEDDING OF" first, and its type was enlarged (nothing under 26px; function names 64px) because it is viewed at about a third of its size on a phone — cost if wrong: Malav prefers the old card.
- Task 6: Ruling: greetings over 40 characters step down to clamp(22px,5.4vw,32px) so the very long test name stays clear of the branch; verified by screenshot rather than a unit test (presentational only) — cost if wrong: a 41-character name looks slightly smaller than a 40-character one.
- Final: Ruling: long greeting pushed off the top at 200% zoom — fixed by .address min-height (names move down for over-long greetings instead); verified by screenshot and gate R-FIRST-SECONDS/R-FOLD, no unit test (CSS) — cost if wrong: a regression is caught only by screenshot.
- Final: Ruling: review focus 2 has no vertical R-REFLOW check — not added, gate files change only with Malav's approval outside Tasks 1–2; cardHeight test covers the saved image — cost if wrong: a hero long-name regression slips past the gate.
- Final: Ruling: Ruling 14 (venues marked confirmed hide "(to be confirmed)") stands for the sample; the couple must confirm addresses and entrance pins before launch (SO-EVENTS) — cost if wrong: an unconfirmed address shown as final.
- Final: Ruling: declined-to-judge items (visual quality, gate-relaxation consent, real devices, place facts, @Mango PIN, draft content served in demo, sample computed twice, Gujarati salutations in image, performance, RSVP/host page, no "sample" label on the saved image) — all stand as stated: either launch-gate sign-offs cover them or the spec makes them non-goals; the sample label on the saved image is the one a reasonable person might expect, deferred as minor — cost if wrong: a sample image forwarded as if real.
- Final: Ruling: Rutu could not open a forwarded link — logs showed her phone loaded /i with no secret (forwarded after opening, address bar holds no secret by design). Kept the security rule; the bare page and a forwarded calendar link now explain how to open the original link — test "a forwarded calendar link explains…" RED→GREEN — cost if wrong: none.

## Deferred minors

- Final: minor (deferred): saved image truncates any line wider than 860px (wrap()[0]) and never breaks inside one long word.
- Final: minor (deferred): "One evening to dress up for." is wrong for a guest invited only to the Mehndi (daytime).
- Final: minor (deferred): visit plan treats a window as free if it merely touches a function (no travel buffer).
- Final: minor (deferred): invite-only responses carry experience:'invite', full:null, visit:null keys (tier visible in network tab).
- Final: minor (deferred): view.name now unused in the UI.
- Final: minor (deferred): Save button sits inside a .reveal block (focusable while invisible).
- Final: minor (deferred): alpha colour literals outside the token block, and a second palette copy in saveImage.ts.
- Final: minor (deferred): Blossoms handles reduced motion turning on but not off; background tab animates until first visibility event.
- Final: minor (deferred): Dates heading "Ahmedabad, this February." is hard-coded.
- Final: minor (deferred): saved image carries no "sample" label in demo mode.
