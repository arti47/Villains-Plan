# Schemer

A play aid for **"The Villain's Plan"** (*Mythic Magazine* vol. 69, pp. 16–28): reveal a
villain's scheme one layer at a time, roll the End Goal when the odds catch up with you,
and keep the dossier that results.

It is a single-seat tool for a solo player emulating a GM. It tracks a *plan*, not a
character — the article has no attributes, no combat and no sheet, and nothing here
invents any.

## Running it

There is no build step. Clone and open `index.html` over HTTP:

```sh
python3 -m http.server 8000      # or: npx http-server
# then open http://localhost:8000
```

Opening the file directly with `file://` will not work — the app is ES modules and a
service worker. On a phone, add it to the home screen: it is an installable PWA and works
offline.

Everything is stored in your browser's `localStorage`. Settings → Export writes plain JSON
you can read, keep and import on another device. Nothing is sent anywhere; there is no
account, no server and no telemetry.

## What it does

- **Scene** — Mythic's own loop: write what you expect, roll a d10 against the Chaos
  Factor, and get the scene you pictured, a twisted one, or an interruption. Ending a scene
  runs bookkeeping: it moves the Chaos Factor and points you at the lists.
- **Lists** — Threads and Characters, twenty-five lines each, with the weighting that makes
  the busiest parts of your story likeliest to come back, and a Thread Progress Track for
  the one goal you want to drive to a conclusion.
- **Villain** — the Villain Crafter: an archetype for who the villain is, the Elements
  tables for who they actually are (identity, skills, motivations, personality, appearance,
  traits and flaws, background), a shape for the organization behind them, and rolls for the
  lieutenants and minions your character will meet. Each roll carries a modifier into the
  next and the app shows the sum.
- **Dossier** — the villain, every reveal with the dice that produced it, your reading of
  each one, and the leads still open.
- **Reveal** — earn a reveal (your judgement, never a roll), and the app runs the End Goal
  Roll, the Focus table and the two keywords in the order the rules ask for.
- **Arc** — Discovery → Foiling → Pivot → Concluded, with a summary and one-step undo at
  every boundary, and the Pivot gate the article defines.
- **Oracle** — Ask the Game Master on Mythic's full Fate Chart: a Yes/No question, honest
  odds, one d100 read at your current Chaos Factor, so the same roll answers differently in
  a calm adventure and a wild one. A double also throws a random event — an Event Focus and
  two Action words. Discover Meaning covers detail without a question, across both Action
  tables and all twelve Elements tables. Switch it off in Settings if you roll by hand.
- **Log** — every die it has rolled, with a per-face distribution so you can check the app
  rather than argue with it.
- **Rules** — one entry per automated rule in the app's own words, with the page cited, a
  first-session tutorial, and an honest list of what the app deliberately does not do.

## What it does not do

Seven sources are in here: the Villain's Plan article, the One-Page Mythic Game Master
Emulator, the Villain Crafter, and from Mythic Second Edition the Elements and Action
meaning tables, the Fate Chart and its three variants, the Random Event Focus and Scene
Adjustment tables, the scene/Chaos Factor/bookkeeping rules, the Fate Check, and the Thread
Progress Track chapter. The scene rules arrived first as a written summary and shipped
marked provisional; every one has since been confirmed by a photograph or a direct
quotation, and nothing in the app rests on a summary any more.

The Fate Check is in: an adventure resolves on the Fate Chart or on the Check, whichever
you pick. So are all four ways of running chaos — standard, Mid-Chaos, Low-Chaos and
No-Chaos each have their own printed Fate Chart and their own Check modifiers, so any of
them works under either resolution. The Discovery Check is in, including the part that
catches people out: an Exceptional Yes rolls its table twice, and an Exceptional No shuts
Discovery down for the rest of the scene.

Nothing in the app is approximated, and nothing it automates is missing: the last gap —
what Track +1/+2 and Strengthen Progress +1/+2 do on a Discovery Check — closed with the
Thread Progress Track chapter, which also brought the phase rule (five points a phase, and
a phase that ends without a flashpoint gets one), plot armour against a Close A Thread
event, and the conclusion's untested scene. The Chaos Factor (which the one-page edition drops by
design), scene setup, the Bookkeeping phase and the Threads and Characters lists are in
none of them, so the app does not roll them and does not approximate them. Villain
statistics are also left alone: no game system is attached here.

Every table in here is read from its page. Three bands of the Villain Crafter's Minion
column were unreadable in the first pass and the app said so rather than inventing them;
page photographs closed that gap, and nothing ships guessed at.

## Development

```sh
npm test              # parse gate, data and engine invariants, dead-data scan (seconds)
npm run smoke         # browser smoke: every route, three seed states, the layout contract
npm run interaction   # clicks every visible control in isolation
npm run probe         # prints the layout and flow tables — read them, they do not assert
node tests/make-fixtures.mjs   # regenerate the shared seed states
```

Chromium comes from Playwright. `CLAUDE.md` is the canonical spec — the System Profile,
the rulings, the ledgers and the process rules — and is updated in the same change as the
code. Findings live in `docs/AUDIT.md`; the distilled rules the audit reads against the
engine are in `docs/rules/`.

## The play bots

Bots that play the app through its real screens ([play-bots](https://github.com/arti47/play-bots),
followed on `main`). Three modes: the Fate Chart, the Fate Check, and the scene loop with a
Thread Progress Track.

```
npm run bots:quick     one short session per mode
npm run bots           full campaigns
npm run bots:mutate    plant known bugs and check the referee catches them
npm run bots:explore   tap around at random and map every screen
npm run bots:health    old saves, a new version mid-game, many sessions, slow load, offline
npm run bots:rules     the book's own numbers: dice fairness, worked cases, random sweeps
npm run bots:ui        a picture of every screen, light and dark, phone and desktop
npm run bots:ux        4 personas play the tasks and report where people get stuck
npm run bots:ux:all    all 23, including keyboard-only and voice control (slow)
npm run bots:trends    what has got worse since last time
npm run bots:all       every one of the above, in order (slow: the better part of an hour)
```

`npm run check` runs the four `tests/` harnesses plus `bots:quick` and `bots:mutate`, which
is what CI runs on every push. The slower families — rules, pictures, UX — are run by hand,
or with `npm run bots:all`.

The adapter is `bots/adapters/schemer/`. Its referee transcribes the rules **again**, from
`docs/rules/`, rather than importing `data*.js`: a referee that read the app's own tables
could only ever agree with itself. The report (`bots/reports/latest/index.html`) opens with
a rules-coverage matrix — which of the 45 rules the run really checked, which are left to
judgement, and which are gaps with a reason.

Pictures the bots take are compared against `bots/approved/ui/`, which is committed. The
comparison runs at a tolerance of 10 per colour channel rather than play-bots' default 40,
because 40 is wider than a palette change: darkening the faint ink to reach 4.5:1 moved
pixels by 8–24 and every picture still read "same". A changed picture is looked at before
it is approved again (`npx play-bots ui --approve`).

## Multiplayer

Not built. `firebase-config.js` and `database.rules.json` carry the Phase 5 shape so it
needs no migration later, and `FIREBASE_ENABLED` is `false`. A GM-emulator tool is
single-seat by nature; if that ever changes, note that Firebase RTDB gives offline and
multi-device but not longevity, privacy from the provider, or conflict-free collaboration.

## Licensing and the source

This is a **personal play aid built from the owner's own copy of the magazine**. It carries
mechanics and numbers, with every piece of prose rewritten; no setting, adventure or art
content is included. If you publish or distribute it, the licensing is your
responsibility — openly licensed material is the safe basis for anything public. The
repository is private and carries transcribed tables from commercial books; the app is
deployed by GitHub Pages, which serves it at a public URL. That is a deliberate choice for
a personal aid whose URL is not advertised — not an oversight — and if you fork this, it
is the first thing to decide for yourself.

"The Villain's Plan" (*Mythic Magazine* vol. 69), "The Villain Crafter" (vol. 41) and the
One-Page Mythic Game Master Emulator are by Tana Pigeon, published by Word Mill Games. This
app is unaffiliated with and unendorsed by Word Mill Games.
