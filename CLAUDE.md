# Schemer — project spec (canonical)

Instantiated from *RPG Player-Character App — Autonomous Build Instructions v3*.
This file is canonical. **Every code change updates it in the same change** (§10.1).

Sources of record, in precedence order (§2.1):
1. `docs/villains-plan.md` — "The Villain's Plan", *Mythic Magazine* Vol. 69, pp. 16–28.
   Cited `MM69:p<page>`. Supplies the reveal system.
2. The **One-Page Mythic Game Master Emulator** (Word Mill Games), supplied as a page
   image. Cited `OPM`. Supplies Ask The Game Master, Random Events and Discover Meaning —
   the Mythic core the article leans on. Extracted into `data-mythic.js`.
3. **The Villain Crafter**, *Mythic Magazine* Vol. 41, pp. 3–16. Cited `MM41:p<page>`.
   Supplies the villain, their organization, and their lieutenants and minions — the thing
   the reveal system reveals. Extracted into `data-villain-crafter.js`.
4. **Scenes, the Chaos Factor and Bookkeeping**, *Mythic Game Master Emulator Second
   Edition*. Cited `GME2e`. Arrived first as a **written summary** and shipped marked
   provisional; since **confirmed by photograph (the scene test) and by direct quotation
   (the Chaos Factor, list and bookkeeping rules)**, so those flags are gone. The quotes
   also **corrected the clean-up rule** the summary had blurred — see `docs/AUDIT.md` F41.
   In `data-scenes.js`. Since quoted in full, including how a random event picks an entry
   from a list — nothing in it rests on the summary any more.
5. **The Fate Chart, the Action meaning tables, the Random Event Focus table and the Scene
   Adjustment Table**, *GME2e*, supplied as **page photographs**. Cited `GME2e`. In
   `data-fate-chart.js` and `data-actions.js`. The Fate Chart replaces One-Page Mythic's
   chart as the engine, which is why the Chaos Factor now moves the odds (ruling A24,
   revised). **Two independent cross-checks pass:** all 81 cells match the chart's own
   thirteen-rung ladder, and its chaos-5 column is identical to the separately transcribed
   One-Page Mythic chart. The list-selection procedure has since been quoted; its one
   inference (the section die's faces) is corroborated by the printed sheet (A28).
7. **The Fate Check, the three variant Fate Charts, the Discovery Check and the Thread
   Progress Track chapter**, *GME2e*, supplied as quotations and page photographs. Cited
   `GME2e`. In `data-fate-check.js`, `data-fate-chart.js` (`CHART_VARIANTS`) and
   `data-scenes.js` (`PROGRESS_TRACK`). The three variant charts cross-check against the
   standard chart cell for cell (A36); the Progress Track chapter closed the app's last
   gap (A33, closed).
6. **Meaning Tables: Elements**, *Mythic Game Master Emulator Second Edition* (Word Mill
   Games), supplied as page images. Cited `GME2e`. Twelve d100 word tables — the detail
   tables MM41:p5 sends you to for who the villain actually is. Extracted into
   `data-elements.js`. All twelve transcribed from the photographs, 100 unique words each,
   thirteen anchors pinned by test.
   **Blocked data: none outstanding. Every table verified against page photographs.**
   Three bands of the Minion column (42–44, 68–69, 75–76) were unreadable in the first
   transcription and shipped marked `unrecovered`; photographs of MM41:p14–15 closed the
   gap (Soldier is merged across 40–44, On A Mission across 68–76). Photographs of
   MM41:p6–7 and p10–11 then verified all 41 modifier triples — the transcript had
   de-interleaved the modifier column, so they had been paired by order with only three
   rows confirmable from the worked examples. Every one matched; no corrections. The unit
   harness now holds an independent transcription of both tables and fails on drift.

---

## 1. What this is

| | |
|---|---|
| **Game** | "The Villain's Plan" — a Mythic GME subsystem for revealing a villain's scheme in stages. **Not a full RPG.** |
| **Scope decision** | Build the Villain's Plan tool only (user decision, Stage B), plus the Mythic oracle once One-Page Mythic was supplied. What is in neither source — Chaos Factor, scene setup, Bookkeeping, Threads/Characters lists — stays **not implemented and not invented** (§2 hard rule). |
| **Audience** | A solo player/GM emulating a GM (Stage B: seat = solo). No GM screen. |
| **Platforms** | Phone-first installable PWA; browser and desktop follow. |
| **Core job** | Mythic's scene loop (expectation → d10 against the Chaos Factor → expected, altered or interrupt → bookkeeping) · Threads & Characters lists · Villain Crafter (archetype, organization, underlings) · adventure/villain dossier · earned-Discovery reveal engine · End Goal Roll state machine · Pivot Plan coda · the Mythic oracle (Ask, random events, Discover Meaning) · roll log · rules library · tutorial. |
| **Backend** | None built. `firebase-config.js` + `database.rules.json` ship as the Phase 5 schema only (Stage B: local-first, sync later). |
| **Theme** | Dossier ink: aged paper light / near-black dark; crimson = villain & threat, gold = revealed knowledge. System default, in-app override. |

### 1.1 Product Decisions (Stage B Q&A)

| # | Question | Answer | Consequence |
|---|---|---|---|
| 1 | Usage mode | Local-first, sync later | Phase 5 gated; campaign-shaped schema + RTDB rules ship now, no sync code. |
| 2 | Seat | Solo player/GM | **No `gm.js`, no GM screen, no device hand-off pass.** |
| 3 | Dice input | Digital only | No manual-entry UI. Roller is the only source of dice. |
| 4 | Expansions | n/a — single source | No `data-<expansion>.js`, no content toggles for books. |
| 5 | Table device | Phone-first (default) | Harness widths 320/360/390. |
| 6 | Theme default | Follow system | `prefers-color-scheme` + persisted override. |
| 7 | One campaign or many | **Many, with a list** | `adventures/{id}` from day one; archive keeps finished adventures as records (§14.1.1 taken). |

### 1.2 Scope exclusions — recorded, not forgotten

Omitted because neither source has such mechanics (never invented):
character sheet · attributes/skills/derived stats · health/damage/death · rest · combat &
initiative · inventory/encumbrance/wealth · powers · advancement · conditions · bestiary ·
NPCs · pregens · GM tables · safety tools.
**Unsupplied (asserted by the harness):** none. Both gap lists — `STILL_NOT_IN_SOURCE`
in `data-mythic.js` and `NOT_SUPPLIED` in `data-scenes.js` — are empty, the suite asserts
that they are, **and it asserts that this line agrees with them**: the line is derived from
the data, and the harness also refuses any "still not supplied" passage here or in
`docs/rules/` that names a subsystem that ships. That guard exists because this paragraph
was wrong twice (`docs/AUDIT.md` F45, F50): each time the data-side list was fixed and the
prose describing it was not.
Still absent by design: `data-monsters.js`, `data-npcs.js`, `data-pregens.js`,
`data-solo.js`, `power-automation.js`, `solo.js`, `gm.js`, `combat.js`, `wizard.js`'s
character path (it builds an adventure dossier instead).

House aids (§2.2): **none.** No invented tables ship.

---

## 3. System Profile (completed, Stage A)

Extraction is complete: the source is 11 pages and every table, formula and procedure in
it is in `data.js`. See `docs/villains-plan.md` for the full extraction.

**3.1 Core resolution.** The reveal subsystem has no task resolution of its own: `d100` on
three Focus tables, `d100` ×2 on Plot Twists, `d10` for the End Goal Roll. One-Page Mythic
adds the real resolution mechanic — **1d100 against a nine-row odds chart** yielding
Exceptional Yes / Yes / No / Exceptional No, with a double-digit roll also firing a random
event. No crit/fumble beyond that, no push economy, no cascades.
*Family (§15): percentile oracle over a narrative, Permission-dense core — the risk is the
app becoming a notepad, which is why the oracle earns its own tab.*

**3.2 Opposed tests.** None in source.

**3.3 Meta-currencies.** None. The only escalating quantity is the End Goal Roll modifier.

**3.3a Currency interactions / lose conditions.** One comparison, and it is the point of
the subsystem: `d10 + 2×phasesKnown ≥ 11` → the End Goal is revealed. It lives in the
persistent header (§3.0 Threshold rule).

**3.4–3.6 Attributes / derived stats / skills.** None in source. A near-empty slot is a
load-bearing finding: this app tracks a *plan*, not a character.

**3.7 Creation.** The app's creation flow is the **adventure dossier**: adventure name,
villain name/epithet, what the PC already knows, and the pivot-eligibility facts. Nothing
in the source constrains these — all free text, no legality rules to enforce.

**3.8 Shared group entity.** None.

**3.9 Conditions.** None. The only stateful flags are arc stage and pivot eligibility.

**3.10–3.11 Health / rest.** None in source.

**3.12 Lifecycle.** The source defines **arcs, not scenes**: Discovery → Foiling → optional
Pivot. Boundaries the app owns: *End Goal revealed* (Discovery → Foiling), *Plan defeated*
(Foiling → Pivot-eligible), *Pivot resolved* / *Adventure concluded*. Each fires a bundle,
reports what changed, and offers one-step undo. Scene-level boundaries belong to Mythic
core and are **not in source** — the app does not fake them.

**3.13 Extended tasks.** The Discovery arc *is* one: each earned Discovery contributes a
phase, and the escalating modifier is its progress track. One tracker component serves it.

**3.14 Powers.** None.

**3.15 Advancement.** None. The nearest thing is the phase count driving the modifier.

**3.16 Inventory.** None.

**3.17 Combat.** None.

**3.18 Bestiary / NPCs.** No stat blocks in any source — MM41 hands NPC statistics back to
whatever system you are playing (a guess, then a Fate Question), and this app has no system
attached, so it holds none. What it does hold is **archetypes**: the villain, their
organization, and a roster of lieutenants and minions, each with the roll that produced it.

**3.19 Pregens.** None. The two worked examples (General Gorazon, Cold Rock Cold Heart) are
*illustrations*, shipped as read-only examples in the rules library, never instantiable
adventures (they are setting content of the article's own invention — paraphrased, §12).

**3.20 Solo rules.** The whole app is a solo/GM-emulator aid. The article publishes no
oracle beyond its four tables; One-Page Mythic publishes the oracle proper, which is the
Oracle tab (Ask · Meaning), gated by one setting that is on by default.

**3.21 GM tables.** The three Focus tables are the GM tables. No separate GM screen (seat = solo).

**3.22 Safety tools.** None in source. Recorded as absent.

### 3.0 Rule-shape census — what this app must be good at

| Shape | Count | Rules |
|---|---|---|
| Lookup | 32 | Villain Plan Focus, End Goal Focus, Pivot Plan Focus, Plot Twists, Ask The Game Master (9 rows × 4 bands), Discover Meaning Action, Discover Meaning Description, Villain Archetype, Villain Organization, Lieutenants & Minions, the twelve GME2e Elements tables and both Action tables behind one registry, the Fate Chart (9 odds × 9 chaos) and its three variant charts, the Fate Check's modifier ladders, the Random Event Focus table, the Scene Adjustment Table, the two-step list selection, and the Thread Discovery Check table |
| Threshold | 2 | `d10 + 2×phases ≥ 11` reveals the End Goal · `d10 > chaos` runs the scene as expected |
| Escalation | 3 | +2 per known phase · the Crafter's modifiers carried archetype → organization → underlings · the Chaos Factor moving ±1 per scene within 1–9 |
| Once-per-X | 2 | End Goal once per adventure; Pivot once per adventure |
| Gate | 5 | Pivot requires survival / underlings at large / a failsafe · a recorded or rolled No on the pivot question blocks it · the organization roll needs the archetype whose modifier it carries · plot armour on the focus thread, including against a Close A Thread event · an Exceptional No on a Discovery Check bars another for the scene |
| Exception | 6 | "No Context" branches (81–100 and 84–100) skip the Focus text · a double-digit Ask roll fires a random event as well as the answer · an Exceptional Yes on a Discovery Check rolls its table twice · a phase of the track that ends without a flashpoint triggers one · the delayed conclusion's scene is not tested · a question standing in for a game rule reads at chaos 5 |
| Permission | 5 | Earn a Discovery · interpret & revise freely · override a second Pivot · name the villain behind the villain · keep rolling Discover Meaning words until it comes clear |
| Guidance only | 4 | every phase opens a lead · End Goal must unify prior phases · Pivot arc ≤3 scenes · reveal the Pivot immediately |

| Cascade | 4 | Double Archetypes (roll two, combine; a nested Double is re-rolled) · Upscale (roll again bigger, re-rolling Upscale and Double) · Teamwork (roll a partner; a second Teamwork reads As Expected) · Scene Adjustment 7-10, "make 2 adjustments", rolled twice more |

Absent shapes: Modifier, Cost, Future cost, Compulsion, Substitution, Conversion, Blocker,
Opposed. **There is no Future-cost rule in any of the three sources** — the one shape §15
says every family forgets does not exist here, recorded so no later pass hunts it.
**Cascade arrived with the third source**, and promptly failed in the way §3.0 predicts —
see `docs/AUDIT.md` F28.

### Ambiguity rulings (Stage B sign-off)

| id | Ambiguity | Ruling |
|---|---|---|
| A1 | Does the End Goal count as a phase? | No. It ends the Discovery arc. No further End Goal Rolls. |
| A2 | What feeds the +2? | Count of revealed non-final phases only. |
| A3 | Roll on the 1st Discovery? | Yes, rolled and logged; cannot fire (max 10 < 11). The UI states the target. |
| A4 | No Context | A real result, never a re-roll. Keywords alone. |
| A5 | Doubled keywords | Kept as amplification; never re-rolled. Guidance text only. |
| A6 | A second Pivot? | One per adventure; a second needs an explicit, logged override (Permission). |
| A7 | The "surprise" Pivot Fate Question | Not in source. The app never rolls it or invents odds; it records the answer the player resolves elsewhere, labelled not-in-source. |
| A8 | Earned Discovery | A control, never a roll, never prompted for. Optional "why" note. |
| A9 | End Goal coherence | The End Goal flow lists every prior phase for revision; phases stay editable. |
| A10 | Phase cap | None. The escalating modifier is the only pressure. |
| A11 | Default odds | 50/50 on every visit, and any unknown odds key falls back to it. The book gives 50/50 for "even or you don't know"; defaulting anywhere else would put a thumb on the scale. |
| A12 | What counts as a double | 11, 22 … 99. A flat 100 is not a double-digit number and fires no event. |
| A13 | Which column a random event rolls | One **Action** word — an event is what happens — with the book's own "get more words" control for the rest. |
| A14 | *Revises A7.* The Fate Question | With One-Page Mythic supplied, the app rolls it: the Arc screen offers odds and asks. The manual-record path stays for physical dice. Either way the answer is binding — a No blocks the pivot roll. |
| A15 | "Keep rolling until it comes clear" | An unbounded, explicit repeat control. Nothing rolls a second word automatically. |
| A16 | Crafter modifier accumulation | The archetype modifies the organization roll; archetype and organization together modify lieutenant and minion rolls. A Double Archetype adds both halves. The screen prints the arithmetic. |
| A17 | *Revised.* Crafter "Meaning Table" results | Now rolled on GME2e's **Action 1 + Action 2** pair, which is what "Mythic's Action Meaning Tables" means. With the oracle off, the row is reported without a word rather than faked. |
| A18 | Nested Double / Upscale / Teamwork | Re-rolled at the draw, never expanded, exactly as the tables say. This is also what makes the cascades finite (F28). |
| A19 | The three unreadable Minion bands | *Closed.* They shipped marked `unrecovered` and never invented; page photographs then supplied them (merged cells: Soldier 40–44, On A Mission 68–76). The gap-handling UI was removed with the gap rather than left inert. |
| A20 | Lieutenant or minion | Chosen before the roll, as the article instructs, because the modifier differs. |
| A21 | Modifiers past the ends of a table | No clamping: the Crafter's top and bottom bands are open-ended and are what absorb them. |
| A23 | *Revised.* The Scene Adjustment Table | The page arrived: 1d10, six single adjustments and 7–10 for two. The app rolls it. |
| A24 | *Revised.* Chaos and the ask odds | The Fate Chart arrived, so chaos **does** move the odds: the ask reads the adventure's Chaos Factor and the chart column for it. One-Page Mythic's chart is retained as the corroborating transcription of the chaos-5 column, asserted cell for cell by test. |
| A25 | *Revised.* Picking from a list | The book's procedure arrived: a section die sized to the active sections, then 1d10 for the line, with a blank line reading "Choose". The house aid and its file were deleted with the gap. |
| A26 | *Revised.* The Interrupt's Event Focus | The table arrived. An interrupt — and any random event — rolls the Event Focus and then two Action words. Where the focus names a thread or an NPC, the app offers a list roll rather than making the choice for you. |
| A27 | A nested "Make 2 Adjustments" | The table does not say what happens when a 7–10 comes up inside a 7–10. The app expands it the same way (roll two more), which converges: each roll spawns two with probability 0.4, a branching factor of 0.8, so the cascade terminates on its own. Guarded at depth 4. |
| A30 | A question standing in for a game rule | Quoted: "Treat the Chaos Factor as a value of 5 for these Questions, regardless of what the actual Chaos Factor value is right now." A per-question control on the Ask screen, so the rule fires rather than sitting in the data (it had been an inert field since the scene work — `docs/AUDIT.md` F42). |
| A31 | *Corroborated by the page.* No-Chaos on the Fate Chart | The rule says answers come "purely from the Odds" with no chaos modifier. On a chart whose columns *are* the modifier, the neutral column is 5 — which the book itself calls the "default, middle of the road percentiles without the Chaos Factor skewing results". So No-Chaos reads column 5, and chaos keeps running for scene tests and events, as the rule requires. **The printed No-Chaos Fate Chart has since arrived and is exactly that column**, so the reasoning was right and the app now reads the chart itself. |
| A32 | *Superseded by A35, then closed by A36.* Mid-Chaos | Was: not offered. Then: Check only. Now: offered everywhere, from its own chart. |
| A33 | *Closed.* The Discovery Check | Was: four of its eight results printed with no stated effect, so the app named them and applied nothing. The Progress Track chapter then defined them — Track +1/+2 and Strengthen Progress +1/+2 all award points — and every result is applied. |
| A34 | Fate Check totals outside the printed ranges | The answer table prints 18–20 / 11+ / 10− / 2–4, which are unmodified 2d10 ranges; the modifiers run −10 to +10, so a real total runs −8 to 30. The app reads the table as thresholds (≥18, ≥11, ≤4, else No), the only coherent reading. |
| A35 | *Closed by A36.* Mid-Chaos, revisited | Was: Check only, with the chart refused and normalization dropping the mode. The hypothesis recorded here — that the Mid-Chaos chart would prove to be a column compression of the standard one — was **confirmed by the page**, and the refusal and the fallback are both gone. |
| A36 | The variant charts | The page printing the Mid-Chaos, Low-Chaos and No-Chaos charts arrived, so all four modes work under both resolutions and nothing is refused. Every variant column is a column of the standard chart copied whole (Mid-Chaos 3–7, Low-Chaos 4–6, No-Chaos 5 alone) — but the app reads **each chart's own transcribed cells**, never a derivation; the equivalence is a harness cross-check, which is what makes 117 cells check each other. |
| A38 | The phase flashpoint's timing | The book gives two cases: cross a phase threshold mid-scene and the flashpoint fires then; cross it during bookkeeping and it lands at the start of the next scene. The app reads "is a scene open?" as the discriminator, which is exactly what distinguishes the two in play, and stores the second as `pendingFlashpoint` rather than firing it retroactively into a scene that has ended. |
| A39 | Which phase a flashpoint counts for | The book has a checkbox per phase. The app derives it instead, from the award history: a score counts for the phase its *running total started in*. That makes the book's own worked example come out right — 2 progress + a flashpoint + 2 progress reaches 6, crossing the 5-point threshold, and no second flashpoint triggers — and there is no box to forget to tick. |
| A45 | What the bots may read | Every control a bot presses and every number its referee needs carries a `data-bot` tag, named for what it means in the game and invisible to players. The tags are part of the app, not the adapter: a redesign may move them, and the bots break loudly if it drops one. |
| A46 | The referee transcribes the rules again | `bots/adapters/schemer/referee.js` holds its own copy of the thresholds, the Fate Chart ladder, the Check's modifier ladders and the track's numbers, read from `docs/rules/*.md` and never imported from `data*.js`. A referee that read the app's own tables could only ever agree with itself; this way a typo in a shipped table is a finding. Same reasoning as the harness's independent transcription of the Crafter tables. |
| A47 | Seeded dice in a bot run | Schemer's dice are `crypto.getRandomValues` by design (§5.1), which play-bots' seeded `Math.random` does not touch — so a replay would have rolled different dice and the report's seed would have been a promise it could not keep. The adapter's `initScript` fills `getRandomValues` from the run's already-seeded `Math.random`. It runs only inside a bot run; nothing ships. |
| A48 | A dialog opened from inside another one | The first is closed silently — re-rendering the screen under an open dialog is how F55 lost focus — but its `onClose` is still owed, so it is handed to the dialog replacing it and runs when that one closes. Before this, a result dialog's `refresh()` was simply dropped: the reveal was stored and the screen behind still read "0 phases" until the next navigation (`docs/AUDIT.md` F58). |
| A49 | Contrast is a number, not a judgement | Every ink the app puts on paper reaches 4.5:1 in both themes, computed rather than eyeballed, and the figure is written beside the token. Marking state by dimming it (`opacity: 0.92` on the stat you are standing on) is therefore not available: "here" is the same crimson underline the tab bar uses. |
| A50 | What the picture bots are allowed to miss | play-bots compares pictures at 40 per colour channel by default, which is wider than a theme change — darkening `--ink-faint` by 24 and `--gold` by 8 left all 80 pictures reading "same". The adapter tightens it to 10 with a 0.05% threshold, just above antialiasing, because a contrast fix is exactly what these pictures exist to show. |
| A44 | Focus across a redraw | Every control rebuilds the screen, so focus is put back on the control with the same tag and label (nth of that label, then nth of that tag when the press changed the label). A control that removed itself hands focus to its neighbour, which is what a list does when you delete from it. |
| A43 | Telling which build you are running | The app caches itself, so "is this the new code?" is a real question with no obvious answer. `APP.build` is shown on Settings, must equal the service worker's `CACHE_VERSION` (asserted), and the update notice does not time out. |
| A42 | Rolling several detail tables at once | An interface convenience, **not a house aid** (§2.2 still ships none). The details step takes a multi-select and one press rolls every table picked — but each is its own d100 on its own table, stored and logged separately, exactly as pressing seven times would. Nothing is combined, no table is invented, and the smoke walk asserts seven distinct tables from one press. |
| A41 | Scroll position on a re-render | A control that redraws the screen leaves the reader where they were; only a navigation goes to the top. Clicking the tab or pill you are already on counts as a navigation, which is the familiar "tap the current tab to go up" behaviour rather than a special case. |
| A40 | When the conclusion's guarantee is spent | "Don't test the Expected Scene against the Chaos Factor" applies to the one scene the delayed conclusion is played in. The app marks the track `conclusionPlayed` as that scene opens, so the scene after it is tested normally. |
| A37 | The Discovery Fate Question | Not a plain yes/no gate. An **Exceptional Yes rolls the table twice and combines**; an **Exceptional No** finds nothing *and* bars further Discovery Checks for the rest of the scene. The app stores that on the scene, so the next scene opens Discovery again — the book's own "must continue such searches in another Scene". |
| A29 | The clean-up transfer | Quoted: every kept element carries across with **one** entry, except three-entry elements, which carry across with two. The app's first version (from the summary) left twos at two; the mapping is now explicit data, `{1:1, 2:1, 3:2}`. |
| A28 | *Corroborated.* The section die's faces | No quoted rule maps the die's faces onto sections, but the printed Adventure Lists sheet settles it: its margin reads 1-2, 3-4, 5-6, 7-8, 9-10 beside the five sections. The app's pairing matches. |
| A22 | Underlings before an organization | Allowed. The organization's contribution counts as 0 and the breakdown says "organization not rolled yet" rather than implying the modifier is complete. |

**End Goal Roll thresholds** (the arithmetic the whole app turns on):

| Discovery | Phases known | Modifier | d10 needed | Chance |
|---|---|---|---|---|
| 1st | 0 | +0 | — | impossible (max 10) |
| 2nd | 1 | +2 | 9+ | 20% |
| 3rd | 2 | +4 | 7+ | 40% |
| 4th | 3 | +6 | 5+ | 60% |
| 5th | 4 | +8 | 3+ | 80% |
| 6th | 5 | +10 | any | certain |

---

## 5. Architecture — LOCKED

No build step; vanilla ES modules loaded directly. `crypto.getRandomValues` for every die
(§5.1) — `Math.random()` is banned and the unit harness greps for it. Individual dice are
always displayed. A roll happens once, is stored, and every render reads the stored value.
`localStorage` only; `firebase-config.js` is a placeholder with `FIREBASE_ENABLED = false`.
Storage is plain JSON, exported and re-imported in one tap, round-trip tested.

## 6. Files

| File | Purpose |
|---|---|
| `index.html` | Shell: app header, persistent header, screen mount, action bar, tab bar |
| `styles.css` | Dossier-ink theme (light+dark) + components |
| `data.js` | The four tables, the End Goal Roll constants, the procedure text (paraphrased, cited) |
| `data-mythic.js` | Second source (OPM): the odds chart, the four answers, the random-event rule, Discover Meaning, and what is still unsourced |
| `data-villain-crafter.js` | Third source (MM41): villain archetypes with their modifiers, organizations, lieutenants and minions |
| `data-elements.js` | Fourth source (GME2e): the twelve Elements meaning tables, and which seven MM41 names for villain details |
| `data-scenes.js` | GME2e: the Chaos Factor and its variants, the scene test, bookkeeping, the two lists, the Thread Progress Track |
| `data-fate-chart.js` | GME2e: the Fate Chart's 81 cells, the three variant charts' 81, and the two equivalences the harness checks them against |
| `data-fate-check.js` | GME2e: the Fate Check — 2d10, the odds and chaos modifier ladders, the Mid-Chaos ladder, the answer thresholds |
| `data-actions.js` | Sixth source (GME2e, photograph): Action 1 & 2, the Random Event Focus table, the Scene Adjustment Table, and the list-selection procedure |
| `data-library.js` | Rules-library entries + tutorial steps + the two worked examples |
| `firebase-config.js` | Placeholder + `FIREBASE_ENABLED` flag (Phase 5, not built) |
| `database.rules.json` | RTDB rules for the Phase 5 shape |
| `manifest.json`, `service-worker.js`, `icon.svg` | PWA |
| `tests/`, `package.json` | Harnesses A/B/C + probes + fixtures (dev only, not in the SW shell). The unit suite is one file per section under `tests/unit/`, sharing the modules under test through `tests/unit/shared.mjs`; `tests/unit.mjs` runs them in order |
| `bots/` | The play bots (`play-bots`, followed on `main`): `adapters/schemer/` is this game's adapter — `index.js` (modes, the rules inventory, mutants, the session script, the UX tasks), `flows.js` (what a player does, through the screen only) and `referee.js` (the rules, transcribed independently of `data*.js`). `bots/package.json` marks the subtree CommonJS, because the app is ESM and play-bots loads adapters with `require`. Under play-bots 1.7.0 the adapter also carries a `rulebook` block (the dice hook, 7 dice checks, 17 worked cases, 2 random sweeps, 4 data patterns), a `ui` block of 20 screens shot light and dark at two widths, and a `ux` block of 4 repeatable tasks with 17 rulebook terms and 7 accepted findings. `bots/saves/`, `bots/approved/ui/`, `bots/regressions.json` and `bots/history/` are committed; the reports are gitignored |
| `docs/villains-plan.md` | The extraction (source of record) |
| `docs/rules/*.md` | Distilled per-subsystem reference the audit reads against the engine |
| `docs/AUDIT.md` | Numbered findings + verified-clean list |
| `README.md` | Setup + personal-use licensing note |

### 6.1 `src/` modules

| Module | Responsibility |
|---|---|
| `core.js` | Constants, `el`/`add` null-safe DOM helpers, crypto dice. No imports. |
| `ui.js` | modal/toast/confirm/prompt, `explain()`, `actionBar()` (+ its spacer), `citeLink()` |
| `rules.js` | Pure lookups over `data.js`: range lookup, keyword lookup, library lookup |
| `derived.js` | Phase counts, End Goal modifier/target/needed, arc stage, pivot legality, normalization/migration |
| `store.js` | Adventures CRUD, active adventure, phases, roll log, session record, export/import, undo stack |
| `roller.js` | The reveal engine: End Goal Roll, phase reveal, pivot reveal, roll-log writes |
| `oracle.js` | The Mythic oracle: Ask The Game Master, random events, Discover Meaning, the pivot question, and both oracle screens |
| `scene-engine.js` | The scene loop as pure state changes: the scene test, interrupts, adjustments, rolling on a list, ending a scene. No DOM. |
| `scenes.js` | The Scene screen: expectation, test, the altered/interrupt blocks, bookkeeping |
| `lists.js` | The Lists screen: Threads and Characters, rolling for an entry, clean-up |
| `track.js` | The Thread Progress Track card: phases, awards, the owed flashpoint, the Discovery Check, the Conclusion |
| `crafter.js` | The Villain Crafter: archetype, organization and underling rolls with their cascades and carried modifiers, and the Villain screen |
| `sheet.js` | The in-play screens: persistent header, dossier (phase timeline, leads, editing), Reveal, Arc |
| `lifecycle.js` | Arc boundaries with confirmation summary + one-step undo |
| `wizard.js` | New-adventure dossier flow |
| `screens.js` | Adventures list (+ rename, export), roll log (+ distribution), rules library, settings, session record |
| `tutorial.js` | First-session walkthrough |
| `settings.js` | Theme, text scale, flags |
| `router.js` | Tab routing, section nav, live-state badges |
| `main.js` | Boot |

## 7. Data model

```
schemer.v1 = {
  version, activeAdventureId,
  adventures: [ {
    id, name, createdAt, updatedAt, archivedAt|null,
    villain: { name, epithet, known, forces, behind,     // behind: End Goal Focus 73-76
               details: [ { id, tableId, table, roll, word, at } ],   // GME2e Elements
               crafted: { archetype: { rolls, parts[], words[], mods{o,l,m}, note } | null,
                          organization: { rolls, parts[], words[], mods{l,m}, upscaled, note } | null,
                          lieutenants: [ { id, kind, rolls, parts[], mod, name, details[] } ],
                          minions:     [ { …the same shape } ] } },
    arc: { stage: "discovery"|"foiling"|"pivot"|"concluded",
           endGoalAt|null, defeatedAt|null, pivotAt|null, concludedAt|null },
    phases: [ { id, ordinal, kind: "phase"|"endgoal"|"pivot",
                focus: { table, roll, key, label, text, noContext },
                keywords: [ { roll, word }, { roll, word } ], doubled,
                check: { d10, modifier, total, needed, fired }|null,
                earnedNote, interpretation, leads: [ { id, text, resolved } ],
                override|null, createdAt, revisedAt } ],
    chaos: 1..9,                         // GME2e, starts at 5
    chaosMode: "standard"|"low-chaos"|"mid-chaos"|"no-chaos"|"random-chaos",
    resolution: "chart"|"check",         // the Fate Chart or the Fate Check; alternatives
    threads:    [ { id, text, entries: 1..3, removed, createdAt } ],   // 25 lines each
    characters: [ { …the same shape } ],
    scenes: [ { id, n, test: { d10|null, chaos, kind, label, untested }, expectation, notes,
                adjustments[], event|null, words[], control: "in"|"out"|"random"|null,
                discoveryClosed,                 // an Exceptional No bars Discovery this scene
                startedAt, endedAt } ],
    track: { threadId, length: 10|15|20, points,
             awards: [ { key, kind: "progress"|"flashpoint"|"track"|"strengthen"|"discovery", label, points, note, at } ],
             pendingFlashpoint, flashpoint|null,          // the phase rule, and its owed event
             concluded, conclusion|null, conclusionPlayed } | null,
    pivotEligible: { survived, underlings, failsafe },
    pivotOverride,                       // one use, cleared by use and by normalization
    fateAnswer|null,                     // resolved outside the app; blocks the pivot on a No
    record: [ { ts, kind, text } ]
  } ],
  rollLog: [ { id, ts, adventureId, kind, dice: [ { die, value, table } ],
               question, summary, outcome } ],   // capped 200; question only on asks
  settings: { theme, textScale, showGuidance, mythicOracle }
}
schemer.v1.backups = [ { id, at, label, adventures,          // newest first, capped at 5
                         data: { version, activeAdventureId, adventures[], rollLog[] } } ]
```
Backups are taken before every arc boundary, delete and import (the user's decision:
in-app snapshots, restorable from Settings, plus "Save to file"). They share the browser's
storage with the state they protect: a bad import or a slip is recoverable, a cleared site
is not, and the Settings card says so.
Every schema addition ships a normalization path that back-fills old records, and a fixture
test that loads a hand-written old-shape record (§10.17).

## 9. Roadmap

- [x] **Phase 0** — scaffold; complete data extraction (ledger below); theme; PWA; router; storage
- [x] **Phase 1** — new-adventure dossier wizard + adventures list
- [x] **Phase 2** — dossier tracker: phase timeline, leads, persistent header, export/import
- [x] **Phase 3** — reveal engine: End Goal Roll, three Focus tables, keyword pairs, roll log + distribution
- [x] **🏁 First Session Playable** — new adventure → earn a Discovery → reveal phases → End Goal → dossier reads as a plan
- [x] **Phase 4** — arc lifecycle with summaries + undo; Pivot gate and Pivot reveal; session record
- [ ] **Phase 5 — Multiplayer & sync.** *Gated and not built* (§1.1): the schema and RTDB rules ship so it needs no migration; there is no `sync.js`.
- [x] **Phase 6** — teaching layers: `explain()` everywhere, rules library with citations, tutorial
- [x] **Hardening** — harnesses A/B/C, probes, fixtures, audit to a clean cycle

### 9.1 Data Extraction Ledger

**How to continue:** work top to bottom; every value comes from `docs/villains-plan.md`
with a `MM69:p<page>` citation; tick the box in the same change as the data; an unticked
box means no UI may be built against it.

| # | Table | File | Consumer | Rows | Done |
|---|---|---|---|---|---|
| T1 | Villain Plan Focus (d100) | `data.js` | `roller.revealPhase` | 8 | [x] |
| T2 | End Goal Focus (d100) | `data.js` | `roller.revealEndGoal` | 8 | [x] |
| T3 | Pivot Plan Focus (d100) | `data.js` | `roller.revealPivot` | 4 | [x] |
| T4 | Plot Twists keywords (d100) | `data.js` | `roller.rollKeywords` | 100 | [x] |
| T5 | End Goal Roll constants (d10, +2/phase, ≥11) | `data.js` | `derived.endGoal*` | 1 | [x] |
| T6 | Procedure text: earned Discovery, phase generation, End Goal, Pivot timing | `data.js` | `screens`, `ui.explain` | 6 | [x] |
| T7 | Rules-library entries (one per automated rule) | `data-library.js` | `screens.renderLibrary` | 18 | [x] |
| T8 | Tutorial steps | `data-library.js` | `tutorial.js` | 10 | [x] |
| T9 | Worked examples (paraphrased) | `data-library.js` | `screens.renderLibrary` | 2 | [x] |
| T10 | Ask The Game Master chart (9 odds × 4 bands) | `data-mythic.js` | `rules.askResult` | 9 | [x] |
| T11 | The four answers + the random-event rule | `data-mythic.js` | `oracle.ask` | 4+1 | [x] |
| T12 | Discover Meaning (50 rows × 2 columns) | `data-mythic.js` | `rules.discoverWord` | 50 | [x] |
| T13 | Ask procedure + oracle guidance + what is still unsourced | `data-mythic.js` | `oracle`, `screens` | 4+5+5 | [x] |
| T14 | Villain Archetype (d100) with o/l/m modifiers | `data-villain-crafter.js` | `crafter.rollArchetype` | 23 | [x] all 23 modifier triples verified against page photographs |
| T15 | Villain Organization (d100 + mod) with l/m modifiers | `data-villain-crafter.js` | `crafter.rollOrganization` | 18 | [x] all 18 modifier pairs verified against page photographs |
| T16 | Lieutenants & Minions (d100 + mod), both columns | `data-villain-crafter.js` | `crafter.rollUnderling` | 23 | [x] all bands verified against page photographs |
| T17 | Crafter guidance: staging, interpretation, modifiers, statistics, provenance | `data-villain-crafter.js` | `crafter` | 6 | [x] |
| T18 | Meaning Tables: Elements (12 × d100) | `data-elements.js` | `rules.meaningWord`, `oracle.discover`, `crafter.detailsCard` | 1200 | [x] transcribed from page photographs; 13 anchors pinned |

### 9.1a Rules Traceability Ledger

| Rule | Shape | Data | Engine | Surface | Test |
|---|---|---|---|---|---|
| `d10 + 2×phases ≥ 11` reveals the End Goal | Threshold | `END_GOAL_ROLL` | `derived.endGoalCheck` | Persistent header + reveal card | `threshold fires at exactly 11` |
| +2 per known phase | Escalation | `END_GOAL_ROLL.perPhase` | `derived.endGoalModifier` | Header "needs N+" | `modifier table matches 0/2/4/6/8/10` |
| The check precedes the Focus roll | — (sequence) | — | `roller.revealNext` | Reveal card order | `endgoal check is logged before the focus roll` |
| End Goal once per adventure | Once-per-X | — | `derived.endGoalRevealed` gate | Reveal action disabled with reason | `no second endgoal` |
| Pivot once per adventure | Once-per-X | — | `derived.pivotAvailable` | Arc screen | `second pivot requires override` |
| Pivot needs survival/underlings/failsafe | Gate | `PIVOT_GATE` | `roller.revealPivot` legality | Arc screen checkboxes + refusal text | `pivot refused with no eligibility` |
| No Context (81–100 / 84–100) | Exception | `*_FOCUS` rows | `rules.lookupRange().noContext` | Reveal card omits Focus text | `no-context rows carry the flag` |
| Roll two keywords | Lookup | `PLOT_TWISTS` | `roller.rollKeywords` | Reveal card | `keywords are 1..100 and complete` |
| Doubles are amplification | Permission/guidance | `GUIDANCE.doubles` | `roller.rollKeywords` sets `doubled` | Reveal card note | `doubled flag set when equal` |
| Earned Discovery is never rolled for | Permission | `GUIDANCE.earned` | `store.addPhase` via explicit control | Dossier action bar | `no dice are rolled by the earn control` |
| Every phase opens a lead | Guidance only | `GUIDANCE.leads` | `sheet.leadEditor` (guidance only) | Lead list + empty-state prompt | `lead persists` |
| End Goal unifies prior phases | Guidance only | `GUIDANCE.coherence` | `sheet.coherenceStep` (guidance only) | End Goal card lists prior phases | `coherence step lists every prior phase` |
| Arc boundaries fire a bundle + undo | — | `ARC_STAGES` | `lifecycle.advance` / `lifecycle.undo` | Arc screen summary modal | `undo restores the prior arc state` |
| Fate Question for a surprise Pivot | not in source | `NOT_IN_SOURCE`, `FATE_ANSWERS` | recorded, never rolled; a recorded No gates `derived.canRevealPivot` | Labelled control on the Arc screen | `app rolls no fate question`, `a recorded No blocks the pivot` |
| Villain behind the villain (End Goal 73-76) | Permission | `END_GOAL_FOCUS` row | `sheet.villainBehindStep` writing `villain.behind` | Control on the End Goal card + dossier field | `the villain behind the villain is a field` |
| A read reveal collapses; the list pages | — (density) | — | `sheet.phaseLine` / `DOSSIER_PAGE` | Dossier | layout probe: 2.3 viewports under stress |
| Roll log records every die | — | — | `store.pushLog` | Log screen + distribution | `every reveal writes one log row with its dice` |
| 1d100 against the odds row gives one of four answers | Lookup | `ASK_ODDS`, `ASK_ANSWERS` | `rules.askResult` | Ask screen, bands drawn to scale | `every odds row covers 1-100 exactly once`, `boundaries land on the published numbers` |
| Odds default to 50/50, unknown falls back to it | — | `ASK_ODDS[].default` | `rules.defaultOdds` / `oddsRow` | Odds chips | `unknown odds fall back to 50/50` |
| A double-digit Ask roll fires a random event too | Exception | `RANDOM_EVENT.doubles` | `rules.askResult().double` → `oracle.ask` | Event block on the answer card | `doubles fire a random event; 100 does not` |
| An event is read from one Action word, more on request | Permission | `DISCOVER_MEANING` | `oracle.discover` | Event block + "add another word" | `an ask writes one log row, and a double writes the event die with it` |
| Discover Meaning: one word at a time, unbounded | Permission | `DISCOVER_MEANING` | `oracle.discover` | Meaning screen reading | `rolls one word at a time and logs each` |
| The pivot question can be rolled, and binds | Gate | `ASK_ODDS`, `FATE_ANSWERS` | `oracle.askPivot` → `derived.canRevealPivot` | Arc screen ask row | `asking the pivot question writes the answer the gate reads` |
| Archetype emits the modifiers everything else carries | Escalation | `VILLAIN_ARCHETYPES[].mods` | `crafter.modifierBreakdown` | Villain screen, arithmetic printed | `the article's own example arithmetic comes out right`, `every archetype modifier matches the page` |
| Organization is rolled at the archetype's modifier | Gate | `VILLAIN_ORGANIZATIONS` | `crafter.canRollOrganization` | Disabled control + refusal naming the rule | `the organization roll is gated on the archetype` |
| Double Archetypes: roll two, combine; a nested Double is re-rolled | Cascade | `SPECIAL.double` | `crafter.expand` banned set | Both archetypes shown with a note | `a nested Double is re-rolled, not expanded`, `every crafter cascade terminates` |
| Upscale: roll again bigger, both sets of modifiers | Cascade | `SPECIAL.upscale` | `crafter.expand` | Upscale note on the organization card | `Upscale rolls again and keeps both sets of modifiers` |
| Teamwork: a partner archetype; a second reads As Expected | Cascade | `UNDERLINGS` teamwork row | `crafter.expand` | Teamwork note on the card | `Teamwork rolls a partner archetype` |
| Open-ended bands absorb the modifiers | Lookup | `±Infinity` bands | `rules.lookupOpen` | — | `the modified tables are open-ended` |
| Every minion band resolves to an archetype | Lookup | `UNDERLINGS[].minion` | `crafter.entryFor` | Underling card | `every band of the minion column is readable`, `no minion roll can come back without an archetype` |
| Villain statistics stay at your table | guidance only | `CRAFTER_GUIDANCE.stats` | not automated, and marked so | Rules library entry | — |
| The villain's details come from the Elements tables | Lookup | `ELEMENT_TABLES` | `rules.meaningWord` → `crafter.rollDetail` | Step 2 of the Villain screen, and each underling card | `all twelve Elements tables carry 100 unique words`, `Elements words sit at the rolls the page shows` |
| MM41 names seven detail tables | — | `VILLAIN_DETAIL_TABLES` | `rules.villainDetailTables` | Those seven as multi-select chips with an "all seven" control, the rest behind a fold | `the seven tables The Villain Crafter names are all present`, `the details step rolls every table picked, each on its own d100` |
| Every meaning table, both sources, one lookup | Lookup | registry in `rules.js` | `rules.meaningWord` (`span` 2 for OPM, 1 for Elements) | Meaning screen picker, grouped | `the meaning registry covers both sources, with the right span each` |
| The Fate Chart: 81 cells, read at the adventure's chaos | Lookup | `FATE_CHART` | `rules.askResult` / `fateBands` | Ask screen bands, drawn at the current chaos | `all 81 cells match the chart's own ladder`, `the chaos-5 column IS the One-Page Mythic chart`, `the Fate Chart moves with the Chaos Factor` |
| A random event is a Focus plus two Action words | Lookup | `EVENT_FOCUS`, `ACTION_TABLES` | `oracle.rollEvent` | Event block on the answer and on an interrupt scene | `the Random Event Focus table covers 1-100`, `an interrupt rolls a focus and two Action words` |
| Scene Adjustment 1d10, 7-10 rolls twice more | Cascade | `SCENE_ADJUSTMENT_TABLE` | `scenes.rollAdjustments` | Altered-scene block | `rolling adjustments always yields at least one, and terminates` |
| Section die, then 1d10 for the line; blank reads Choose | Lookup | `LIST_SELECTION` | `scenes.rollFromList` | Lists screen, with the table shown | `a list roll reads section then line`, `lands on a real entry or reports Choose` |
| A question standing in for a game rule reads at chaos 5 | — | `CHAOS.fixedForMechanics` | `rules.chartChaos` | Checkbox on the Ask screen | `a question standing in for a game rule is always read at chaos 5` |
| No-Chaos reads the middle column; chaos still runs underneath | — | `CHAOS_MODES` | `rules.chartChaos` | Chaos-mode chips on the Scene screen | `No-Chaos reads the middle column and leaves chaos running` |
| Random Chaos rolls a d10 at the end of a scene | — | `CHAOS_MODES` | `rules.randomChaosDelta` → `scenes.endScene` | Bookkeeping asks nothing and rolls | `Random Chaos rolls a d10 instead of asking` |
| The focus thread carries plot armour until its track fills | Gate | `PROGRESS_TRACK` | `derived.plotArmoured` | Track card + a refusal on crossing it out | `plot armour until it is full`, `only covers the focus thread` |
| Progress and flashpoints are 2 points each | Escalation | `PROGRESS_TRACK.awards` | `store.awardTrack` | Two buttons on the track card | `two points a time` |
| The Conclusion is an event with an automatic Current Context focus | — | `EVENT_FOCUS` | `oracle.rollEvent({ focusKey })` | Conclusion block | `an automatic Current Context focus` |
| The Fate Check: 2d10 + odds + chaos, read as thresholds | Lookup | `FATE_CHECK` | `rules.checkResult` | Ask screen when the resolution is the Check | `the modifier tables match the page`, `reads as thresholds`, `random event is doubles at or under chaos` |
| Each chaos variant has its own chart and its own Check ladder | Lookup | `CHART_VARIANTS`, `FATE_CHECK.midChaosModifiers` / `lowChaosModifiers` | `rules.chartFor` → `rules.fateBands`; `rules.checkChaosModifier` | Chaos-mode chips; the odds card names the chart and column; the four charts compared on the Rules tab | `the three variant Fate Charts are transcribed, and each is a slice of the standard chart`, `a chaos mode changes which chart is read`, `the Low-Chaos Fate Check modifiers match the page` |
| An Exceptional No bars Discovery for the rest of the scene | Gate | `PROGRESS_TRACK.discovery.answers` | `scenes.discoveryBlock` → `store.updateScene` | Refusal on the track card, cleared by the next scene | `an Exceptional No shuts Discovery down for the rest of the scene, and only that scene` |
| An Exceptional Yes rolls the Discovery table twice | Exception | `PROGRESS_TRACK.discovery.answers` | `scenes.rollDiscovery` ×2 | Both results named on the track card | `the Discovery Fate Question decides how many times the table is rolled` |
| Discovery Check: ask ≥50/50, then 1d10 + points; all eight results award | Lookup | `PROGRESS_TRACK.discovery` | `scenes.discoveryBlock` → `scenes.rollDiscovery` | Track card, with meaning words because the roll *is* a random event | `covers its range and only awards what the source states` |
| A phase of five points without a flashpoint gets one | Escalation + Exception | `PROGRESS_TRACK.phaseSize`, `phaseFlashpoint` | `derived.trackPhases` / `owedFlashpoint` → `scenes.scoreTrack` | Phase chips + "did a flashpoint happen?" | `the track is phases of five, and a phase without a flashpoint is owed one`, `a flashpoint inside a phase satisfies it` |
| Plot armour covers a Close A Thread event | Gate | `PROGRESS_TRACK.plotArmor` | `oracle.eventBlock` → `armouredFocusThread` | Warning on the event block | — (surfaced; the gate itself is tested under plot armour) |
| The delayed conclusion's scene is not tested | Exception | `PROGRESS_TRACK.conclusionDelay` | `scenes.carriedConclusion` → `testScene` | Scene card says it begins as imagined | `a delayed conclusion is not tested against the Chaos Factor` |
| The oracle is one toggle, on by default | — | `Settings.mythicOracle` | `router` tab gating | Settings + a gated route that explains itself | `the oracle toggle hides its tab and its routes explain themselves` |

## 10. Process rules

As template §10 and §10.1. In force here, and enforced by the harness where possible:
data only in `data*.js`; `CACHE_VERSION` bumped on any shipped-file change; every flag has
a setter, a reader and a clearer (the clearer for both Once-per-X flags is *a new
adventure*, since the source has no lower boundary); defaults follow the fiction; one
lookup per kind of thing (`rules.lookupRange` serves all three Focus tables); destructive
actions confirm and name the loss; every reversible-state action is inventoried below.

**Reversibility inventory (§10.18):** arc advance → undo · delete phase → confirm naming
the loss + undo · delete adventure → confirm naming the loss (export offered) · clear log →
confirm naming the loss · import → confirms it replaces everything, previous state pushed
to the undo stack · **restore a backup** → confirm naming the loss, previous state pushed
to the undo stack (so even a restore is one step from undone).

## 11. Audit

Harnesses in `tests/`: `npm test` (parse gate + invariants + dead-data scan + the
field-level read-through + the prose-vs-data check), `npm run smoke`, `npm run interaction`,
`npm run probe`. **`npm run check` runs all four; `npm run flake` repeats the unit suite
twenty times**, because three defects here were flakes between 4% and 13% (F46, F49). Both
run on every push via `.github/workflows/check.yml` — a red check is the only thing that
runs without someone typing it. **`npm run check` also plays the bots and their mutants**
(`bots/`, see `docs/rules/play-bots.md`), so a rules regression or a referee gone weak
fails the build. The project follows play-bots' `main`, so a change there can turn CI red
with nothing touched here; `npm run bots:update` moves the lock when that happens. Findings in `docs/AUDIT.md`. Stopping rule: one full cycle
of all seven pass types with no finding.

## 12. Content & IP

Mechanics and numbers only; all prose paraphrased. The article's example adventures are
summarised, not reproduced. Personal play aid built from the user's own magazine issue —
see README. **The repository is private, and the app is deployed by GitHub Pages, which
serves it publicly at its URL** — an owner's decision (2026-09-12), recorded here rather
than left claiming a privacy the deployment does not have: the URL is not advertised, the
app is a personal aid, and what it carries of the books is tables of numbers and single
words with all prose paraphrased. Anyone changing that trade-off should start with the
`pages build and deployment` workflow.

## Changelog

| Date | Change | Why | Verification | Cache |
|---|---|---|---|---|
| 2026-09-11 | Instantiated this spec from template v3; Stage A profile + shape census + rulings A1–A10 recorded | Stage B sign-off | n/a | — |
| 2026-09-11 | Built Phases 0–4 and 6: data files, 14 `src/` modules, PWA shell, dossier/reveal/arc/log/rules/settings/tutorial screens | The build | `npm test` 67, `npm run smoke` 304, `npm run interaction` 215, probes read | `schemer-v1` |
| 2026-09-11 | Audit cycle 1: F1–F22 fixed (see `docs/AUDIT.md`) | Findings from the parse gate, dead-data scan, rules read-through, interaction audit and layout/stress probes | all harnesses green after each fix | `schemer-v1` |
| 2026-09-11 | Rules read-through found two inert rules: a recorded Fate Question answer read by nothing (F20) and the "villain behind the villain" permission with no control (F21) | §0 defect class | unit tests added for both | `schemer-v1` |
| 2026-09-11 | Second source extracted (One-Page Mythic): `data-mythic.js`, `src/oracle.js`, an Oracle tab with Ask and Meaning, random events, and the pivot question wired to the gate that already honoured it | The user supplied the page; it unblocks everything ruling A7 had marked not-in-source | `npm test` 81, `npm run smoke` 403, `npm run interaction` 286, probes read, screenshots checked | `schemer-v2` |
| 2026-09-11 | Third source extracted (The Villain Crafter): `data-villain-crafter.js`, `src/crafter.js`, a Villain screen under the Dossier tab, modifiers carried between the three tables, and the three cascades | The user supplied the pages; MM41 was the last thing `STILL_NOT_IN_SOURCE` named that the app could use | `npm test` 98, `npm run smoke` 436, `npm run interaction` 331, probes read, screenshot checked | `schemer-v3` |
| 2026-09-11 | Minion column completed from page photographs; `unrecovered` handling and its UI removed with the gap | The user supplied MM41:p14–15; merged cells explain all three bands | `npm test` 99, `npm run smoke` 436, `npm run interaction` 331 | `schemer-v4` |
| 2026-09-11 | MM41:p6–7 and p10–11 photographs verified all 41 Crafter modifier triples against the shipped data: zero corrections. An independent transcription of both tables now lives in the harness | The modifier column had been de-interleaved and paired by order, with only three rows confirmable from worked examples — the largest silent-error risk left in the app | `npm test` 102 | `schemer-v4` |
| 2026-09-11 | Fourth source extracted (GME2e Meaning Tables: Elements): `data-elements.js`, one meaning-table registry behind `rules.meaningWord`, a details step on the Villain screen and on every underling, and all twelve tables on the Meaning screen | The user supplied the pages; MM41:p5's "Villain Details" step had nowhere to point until now | `npm test` 108, `npm run smoke` 436, `npm run interaction` 363, probes read, screenshot checked | `schemer-v5` |
| 2026-09-11 | Audit cycle 3b: F34 (the interaction audit signed the screen by length and missed a chip swap that preserved it — a false finding), F35 (the details step was numbered 4 and sat in the wrong place) | New source, new passes | the audit's change detector now hashes content and records pressed state | `schemer-v5` |
| 2026-09-11 | Audit cycle 3: F28–F31 (Double Archetypes expanded recursively and diverged at large modifiers; the villain roster hit 8.7 viewports; the seeds did not cover the crafted state; the citation check was a source behind) | New source, new passes | all harnesses green; a cascade-termination test now runs at a hostile modifier | `schemer-v3` |
| 2026-09-11 | Audit cycle 2: F24–F27 (six tabs collided at 320px and the harness could not see it; the Settings gear was inert on Settings; a card written and never mounted; the citation check assumed one source) | New source, new passes | all harnesses green; `fixedBarFit` added so the tab bar is measured on every route | `schemer-v2` |
| 2026-09-11 | Fifth source (GME2e scenes, Chaos Factor, Bookkeeping, the two lists): `data-scenes.js`, `src/scenes.js`, a Scene tab with the scene test and the bookkeeping boundary, and a Lists screen. Arrived as a written summary, so everything resting on it shipped marked provisional | The user supplied the summary; scene setup and the Chaos Factor were the largest things `STILL_NOT_IN_SOURCE` named | `npm test` 118, `npm run smoke` 468, `npm run interaction` 392 | `schemer-v6` |
| 2026-09-11 | Sixth source (GME2e photographs: the Fate Chart, both Action tables, the Random Event Focus table, the Scene Adjustment Table): `data-fate-chart.js`, `data-actions.js`. The Fate Chart replaced One-Page Mythic's as the engine, so the Chaos Factor now moves the odds (A24 revised); the Scene Adjustment cascade arrived with it (A27) | The user supplied the pages; the chart is the one table the whole oracle reads | `npm test` 133, `npm run smoke` 508, `npm run interaction` 424; all 81 cells cross-checked two independent ways | `schemer-v7` |
| 2026-09-11 | Direct quotations confirmed the scene, chaos, list and bookkeeping rules: provisional flags removed. **They also corrected the clean-up rule** the summary had blurred — two-entry elements carry across at one, not two (`docs/AUDIT.md` F41) | A summary corroborates but never decides (§2.1) | `npm test` 141, `npm run smoke` 523, `npm run interaction` 437 | `schemer-v8` |
| 2026-09-11 | The Thread Progress Track, the three chaos variants, and the chaos-5 rule for questions standing in for a game rule. F42: that last one had been an inert data field since the scene work | The user supplied the quoted procedures | `npm test` 145, `npm run smoke` 536, `npm run interaction` 452 | `schemer-v9` |
| 2026-12-20 | Playwright moved from 1.56.1 to 1.66.1, and CI pinned to `ubuntu-24.04`. `ubuntu-latest` had rolled to 26.04, for which 1.56.1 has no browser build, so the only automated gate had been red on commits that touched nothing. 1.66.1 wants Chromium build 1260 and this container has 1243, which is precisely what `tests/browser.mjs:chromiumPath()` exists for. The smoke walk's "seven distinct tables" read was also hardened: it waited for the pill count to reach n+7, which the list passes through while it is being rebuilt, so one run in forty read a tail holding the same pill twice — a torn read, never an eighth roll | The runner image moved under a pinned browser | `npm run check` green, `npm run flake` 20 consecutive clean runs, `npm run smoke` 549 over 9 further runs | `schemer-v24` |
| 2026-12-20 | **play-bots 1.7.0, every check turned on.** The adapter gained a `rulebook` block (the dice hook, 7 fairness checks, 17 worked cases, 2 random sweeps, 4 data patterns), a `ui` block of 20 screens light and dark at two widths, and 23-persona UX with 17 rulebook terms. Five app defects found and fixed: a dialog opened inside another dropped the first's `onClose`, so a stored reveal left the screen reading "0 phases" (F58, A48); `--ink-faint` and `--gold` were under 4.5:1 and `.stat-here` dimmed the stat you stand on (F59, A49); the picture bots' default tolerance was wider than a theme change (F60, A50); the build-check button was silent for 1.2s (F61); pinch-zoom was blocked and Settings boasted about it (F62) | Asked for; the bots had never opened a dialog from inside a dialog, and nothing had ever measured a contrast ratio | `npm test` 172, `npm run smoke` 549, `npm run interaction` 528, probes read; `play-bots rules` clean, `ui` 80/80 approved at tolerance 10, `ux` 23/23 personas 0 fail (508 advisory warns, 7 accepted with reasons) | `schemer-v24` |
| 2026-12-12 | The play bots (`arti47/play-bots`, followed on `main`), installed and ported: `data-bot` tags across the app, a three-mode adapter (the Fate Chart, the Fate Check, and the scene loop with a Progress Track), a rules inventory of 45 rules and a referee that transcribes them independently (A46), six planted bugs all caught. The project's browser harnesses also now find whichever Chromium the container has, instead of the one Playwright pins | Asked for; the bots play the real screens, which no existing harness does | `npm test` 172, `npm run smoke` 549, `npm run interaction` 528, probes read; `play-bots run --quick` 3/3 modes clean, 26 of 45 rules covered with none unexercised; `play-bots mutate` 6/6 caught; `bots:ux` 15/16 personas within budget | `schemer-v21` |
| 2026-09-12 | Round two of the review: CI runs once per change (main + PRs); the tutorial gained the Progress Track and the Fate Check; the Villain screen's rolled cards and details picker fold, and the library's groups fold (Villain 5.2 → 3.6 viewports under stress, Rules 4.7 → 2.2); `scenes.js` split into engine / screen / lists / track; `tests/unit.mjs` split into one file per section. F56: the interaction audit treated every `<summary>` as visible, including ones inside a closed outer fold, and timed out on 48 of them the moment folds nested; the audit now opens every fold first, which raised its coverage from 468 to 528 controls and found F57 — a fold that re-rendered forgot it was open, so the details picker snapped shut on every tap | The rest of the review's list | `npm test` 169 (unchanged across both splits), `npm run smoke` 549, `npm run interaction`, probes read | `schemer-v20` |
| 2026-09-12 | F55: keyboard focus fell to `<body>` on every press, because the control was rebuilt; restored by tag and label on in-place redraws, and the interaction audit now fails any press that loses focus while the control is still on screen. Backups: a ring of five full-state snapshots taken before every arc boundary, delete and import, restorable and saveable from Settings | The sibling of F47, and the user's data-safety decision | `npm test` 169 (10 clean flake runs), `npm run smoke` 549, `npm run interaction` 469; disabling the restore fails 65 presses | `schemer-v19` |
| 2026-09-12 | Delivery: `npm run check` (every harness), `npm run flake` (the unit suite ×20), a GitHub Action running both on every push, and Playwright declared as a devDependency with a lockfile — it had been running off the environment's global install, undeclared | Nothing ran unless someone typed it; every green in this project's history was a human remembering | the Action's first run | — |
| 2026-09-12 | Truthfulness pass. F50: the reference docs had drifted in nine places (one file contradicted itself on the Discovery Check) because they were updated by insertion, never re-read; all corrected. The overdue rules read-through, run mechanically as a field-level scan, found F51–F53: the list roll's Choose options, the Check's random-event rule and the phase rule's two subtleties were data that no surface read. F54: the unit harness counted an async test as a pass without awaiting it. Two new harness checks — every data field must be read by `src/`, and the spec's claims about gaps must match the data | The spec had named two closed gaps for a whole source; the data-side assertion could not see prose | `npm test` 166, `npm run smoke`, `npm run interaction` | `schemer-v18` |
| 2026-09-12 | F48: the update notice was a 3.2-second toast, so a cached old build could look like a fix that never landed. It is sticky now, the app re-checks on every return to it, and the running build is on Settings with a harness check that it matches `CACHE_VERSION`. F49: the Teamwork test asserted a rule the book does not have and failed one run in ten | The user reported a shipped feature behaving the old way; the feature was fine, the delivery was not | `npm test` 164 (15 consecutive clean runs), `npm run smoke` 548, `npm run interaction` 468 | `schemer-v17` |
| 2026-09-11 | The details step takes a multi-select: pick some or all tables and one press rolls each on its own d100 (A42) | Asked for from play; rolling seven tables was seven trips through the picker | `npm test` 163, `npm run smoke` 548, `npm run interaction` 467, probes read | `schemer-v15` |
| 2026-09-11 | F47, reported from play: every control threw the reader to the top of the page, because `refresh()` was a full `render()` and `render()` resets the scroll. In-place redraws now keep the position. The interaction audit gained a position check — no harness had any notion of where the reader was standing | Three harnesses and 1,100 assertions all read content only; position is state too | `npm test` 163, `npm run smoke` 547, `npm run interaction` 465; reverting the fix fails 63 controls | `schemer-v14` |
| 2026-09-11 | The Thread Progress Track chapter: Track and Strengthen Progress defined (all eight Discovery results award), phases of five with the compulsory flashpoint and its two timings, plot armour against a Close A Thread event, and the conclusion's untested scene. **`NOT_SUPPLIED` is now empty, and the suite asserts it** | The user supplied the chapter; it closed the last gap | `npm test` 163, `npm run smoke` 547, `npm run interaction` 461 | `schemer-v13` |
| 2026-09-11 | The Mid-Chaos, Low-Chaos and No-Chaos Fate Charts (81 cells), the Low-Chaos Check modifiers, the Discovery Fate Question's four branches, and the quoted list-selection procedure. Mid-Chaos is no longer refused on the chart; Low-Chaos is new; the last `provisional` flag is gone. A31 corroborated, A35's hypothesis confirmed, A36 and A37 added. F46: a 5%-flaky test | The user supplied the pages | `npm test` 160 (30 consecutive clean runs), `npm run smoke` 547, `npm run interaction` 463 | `schemer-v12` |
| 2026-09-11 | F45: `STILL_NOT_IN_SOURCE` had named five shipped subsystems as missing since the fifth source, printed first on the Rules screen. Emptied, with the card and §1.2 rewritten; its test now reads **both** gap lists and asserts emptiness | The test guarding it only ever read the other list, so the suite stayed green while the app asserted a falsehood about itself | `npm test` 155 (guard re-verified by re-adding a stale entry), `npm run smoke` 547 | `schemer-v11` |
| 2026-09-11 | The Fate Check (2d10 + odds + chaos, quoted tables), Mid-Chaos on the Check, and the Discovery Check table. Four Discovery results have no stated effect and are rolled, named, and left alone. A28 corroborated by the printed Adventure Lists sheet. F44: a missing `inlineRow` import that only fired on the resolution chip, caught by the interaction audit | The last queries came back with exact tables | `npm test` 155, `npm run smoke` 547, `npm run interaction` 463 | `schemer-v10` |
