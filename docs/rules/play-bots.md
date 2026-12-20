# The play bots — what they check, and what they cannot

[play-bots](https://github.com/arti47/play-bots) plays the app through its real screens.
It is a different kind of pass from the three harnesses: those assert on the DOM the app
produces, the bots play the game and check the *rules* against an independent reading of
the sources.

## The three modes

| Mode | What it exercises |
|---|---|
| `solo` | The Fate Chart, the reveal engine, the arc boundary, a question standing in for a game rule, and all three chart variants |
| `solo-check` | The same play resolved on the Fate Check — the two are alternatives, so each needs its own run |
| `solo-track` | The scene loop, the two lists, and a Thread Progress Track with its Discovery Check |

There is one seat in every mode, because Schemer has one seat by design (§1.1). The axis
that matters here is which engine a run reads, not how many players there are.

## The referee reads the book, not the app

`bots/adapters/schemer/referee.js` holds its own transcription of the thresholds, the
thirteen-rung Fate Chart ladder and its variant bands, the Check's two modifier ladders,
the scene test, the Chaos Factor's movement and its range, the list caps, and the track's
points and phases. It imports nothing from `data*.js` or `src/`.

That is deliberate and it is the whole value of the pass: a referee that read the app's
own tables would agree with itself no matter what either of them said. It is the same
reasoning as the unit harness's independent copy of the Villain Crafter's modifier
columns — a wrong number there is invisible in play.

## Coverage, not "clean"

The adapter lists **45 rules** from the sources with a citation each, and a status:

- **checked** — a `ctx.verify` check exists *and* some flow does the thing. 26 of them.
- **manual** — judgement or narration with no number to check (earning a reveal, the
  coherence of an End Goal, a villain's statistics). 6.
- **gap** — a real rule nothing checks yet, each with the reason. 13, mostly the pivot
  arc, the Villain Crafter and the long-run rules (a full list's clean-up, a filled
  track's Conclusion) that a quick run cannot reach.

A pass reads "26 of 45 rules checked", never just "clean", and `--strict-coverage` fails a
run whose checked rules did not all actually run.

## Mutants: proving the checks bite

`npx play-bots mutate` plants six known bugs in the files as they are served — the
repository is never touched — and every one must be caught: the End Goal threshold moved
to 12, the per-phase bonus to +3, the scene test's odd/even flipped, the Chaos Factor
moving the wrong way, progress worth 3 points, and the list cap raised to 4. A missed
mutant means a weak check, and two of these were missed on the first run (see
`docs/AUDIT.md`, cycle 13).

## The tags

Every control a bot presses and every number it reads carries `data-bot`, named for what
it means in the game (`earn-reveal`, `endgoal-check`, `scene`, `track`), with readings as
`data-bot-*` on the same element. Players never see them. **One trap:** `text` is a
reserved reading — play-bots' Screen fills it with the element's own `textContent` — so an
item's own text is `data-bot-item`.

## Seeded dice

The app's dice are `crypto.getRandomValues` by design (§5.1), which play-bots' seeded
`Math.random` does not touch. Without help, a "replay" of a seed would roll different
dice. The adapter's `initScript` fills `getRandomValues` from the run's already-seeded
`Math.random`, so a seed replays exactly. It applies only inside a bot run.

## The UX bots

`npm run bots:ux` has personas — a newbie, an impatient tapper, a rules veteran, 200%
text — play four tasks by visible label: start an adventure, earn the first reveal, ask a
question, test a scene. `npm run bots:ux:all` runs all 23, keyboard-only and voice control
among them. Every task is a *first launch* on its first attempt, so it makes its own
adventure; on the repeats (play-bots 1.7.0 runs each task three times) it reopens the one
that is already there, which is what a returning player does. The tasks branch on
`hasAdventure(u)` — a DOM reading — rather than on `u.sees()`, because "Start an
adventure" is also the title of a tutorial step and matching the words picked the wrong
thing.

`ux.terms` holds the 17 words the books use, so a rename in the app is a finding; nothing
in the list is guessed, and all 17 pass. `ux.accept` holds seven findings that are
deliberate design, each with its reason — the books' jargon, the inline `rule` citations'
size, the skip link and the explain fold sitting high on the page, the reading grade, a
reload closing an open dialog, and the pinned action's distance by Tab. What they report
is in `docs/AUDIT.md`, cycles 13 and 14.

## The other families (play-bots 1.7.0)

`explore` taps at random and maps every screen; it is what found the `/ask` crash in cycle
13. `health` replays committed saves from `bots/saves/`, starts the app on a new version
mid-game, runs twenty sessions back to back, and checks a slow first load and offline.
`rules` is the one that reads the book: a seeded dice hook (`window.__setDice`, ruling
A47) lets it set the next rolls, then it checks dice fairness through the real Roll
button, replays the books' worked examples and the edge values either side of each
threshold, sweeps random states through the screen, and greps the data files for patterns
so a planted number is caught. `ui` photographs twenty screens light and dark at two
widths. `trends` says what has got worse since last time.
