/* bots/adapters/schemer/index.js — Schemer for play-bots.
 *
 * Schemer has one seat by design (CLAUDE.md §1.1: a solo player/GM, no GM screen), so the
 * modes are not player counts: each one exercises a different engine.
 *   solo        the Fate Chart, the reveal engine, the arc boundaries
 *   solo-check  the same play, resolved on the Fate Check instead (they are alternatives)
 *   solo-track  the scene loop, the two lists and a Thread Progress Track
 *
 * The referee (referee.js) transcribes the rules from docs/rules/*.md independently of
 * data*.js, so a typo in a shipped table is a finding rather than something both sides
 * agree on. Porting notes: node_modules/play-bots/README.md. */

const F = require("./flows");
const ref = require("./referee");

const MODES = ["solo", "solo-check", "solo-track"];

/* Prepares the page for a picture. Every stored time comes from Date.now(), so freezing it
   makes the dates on a card, in the log and in the session record repeat exactly instead
   of changing with every run. Nothing else in the app reads the clock: ids come from
   crypto.getRandomValues, and timers use their own. */
const PICTURE_INIT = `(() => {
  const FIXED = new Date("2026-06-15T19:30:00Z").getTime();
  const Real = Date;
  const Frozen = function (...args) {
    if (!(this instanceof Frozen)) return new Real(FIXED).toString();
    return args.length ? new Real(...args) : new Real(FIXED);
  };
  Frozen.prototype = Real.prototype;
  Frozen.now = () => FIXED;
  Frozen.parse = Real.parse;
  Frozen.UTC = Real.UTC;
  globalThis.Date = Frozen;
  /* Toasts fade on their own, so whether one is in the picture depends on timing. Masking
     them only moved the problem: a mask is painted where the element sits, so the block
     landed in the middle of the screen instead. Hide them for pictures and nothing is
     painted over anything. */
  const hideToasts = () => {
    const host = document.head || document.documentElement;
    // This script runs before the app's own, which is before the document has a head:
    // the first attempt is usually too early, so wait for one that is not.
    if (!host) { document.addEventListener("DOMContentLoaded", hideToasts, { once: true }); return; }
    const css = document.createElement("style");
    css.textContent = ".toast-region, #toast-region { display: none !important; }";
    host.append(css);
  };
  hideToasts();
})();`;


module.exports = {
  name: "Schemer",
  appRoot: ".",                 // the app is the repository root: no build step (§5, LOCKED)
  entry: "/index.html",
  viewport: { width: 390, height: 844 },   // the harness widths the project already uses
  blockRoutes: [],              // nothing external to block: no backend, no CDN
  modes: MODES,
  quickModes: MODES,
  quick: { sessions: 1, scenes: 4, beats: 4 },
  full: { sessions: 2, scenes: 6, beats: 8 },
  modeLabel: (m) => ({
    solo: "Solo · the Fate Chart",
    "solo-check": "Solo · the Fate Check",
    "solo-track": "Solo · scenes, lists and a Progress Track",
  }[m] || m),
  seats: () => [{ role: "player", seat: 1 }],
  network: () => null,          // local-first by decision; Phase 5 sync is not built

  /* Health: old saves, a new version mid-game, many sessions, speed and offline.
     There is no backend and no build step, so the budgets are what a static, offline-first
     PWA should cost on a slow phone connection; `check` is what must still be true after a
     save from an older release is opened. */
  health: {
    budgets: { loadMs: 4000, bytes: 1200000, requests: 60 },
    /* Runs IN THE PAGE (play-bots evaluates its source), so it reads the DOM directly
       and cannot use the adapter's helpers. Returns a list of problems, empty when the
       restored save is sound. */
    check: () => {
      const bad = [];
      const v = document.querySelector("[data-bot=vitals]");
      if (!v) return ["the persistent header did not render from a restored save"];
      const chaos = Number(v.dataset.botChaos);
      if (!(chaos >= 1 && chaos <= 9)) bad.push(`a restored save shows chaos ${v.dataset.botChaos}, outside 1-9`);
      if (!(Number(v.dataset.botPhases) >= 0)) bad.push(`a restored save shows ${v.dataset.botPhases} phases`);
      // The reveals a save carries must still render as cards.
      const stored = JSON.parse(localStorage.getItem("schemer.v1") || "null");
      const adv = stored && (stored.adventures || []).find((a) => a.id === stored.activeAdventureId);
      if (adv && adv.phases.length && !document.querySelector("[data-bot=reveal], [data-bot=earn-reveal]")) {
        bad.push(`a restored save holds ${adv.phases.length} reveals and the screen shows none`);
      }
      return bad;
    },
  },

  /* A first launch with the tutorial out of the way. The bots play the real new-adventure
     wizard, so nothing is seeded here — only what a returning player would already have set. */
  initScript() {
    /* Two things, both only inside a bot run — nothing here ships.
       1. The tutorial is already seen, so a run starts where a returning player starts.
       2. Schemer's dice are crypto.getRandomValues by design (§5.1: Math.random is banned
          and the unit harness greps for it), which play-bots' seeded Math.random does not
          touch. Without this, a "replay" of a seed would roll entirely different dice and
          the report's seed would be a promise the run could not keep. play-bots installs
          its seeded Math.random before this script, so filling from it makes the app's
          dice follow the run's seed exactly. */
    return `(() => {
      try { localStorage.setItem("schemer.v1.tutorial", "seen"); } catch (_) {}
      try {
        const seeded = Math.random;
        /* Every die in the app is randomBelow(n): it fills a Uint32Array from
           crypto.getRandomValues and takes v % n, rejecting values above the unbiased
           limit. So one queue drives every roll - push (face - 1) and the next die of
           any size comes up at that face. window.__setDice is the rulebook hook;
           when the queue is empty the seeded stream takes over again. */
        const queue = [];
        window.__setDice = (list) => {
          for (const entry of list || []) {
            const value = Array.isArray(entry) ? entry[1] : entry;
            queue.push((Number(value) - 1) >>> 0);
          }
          return queue.length;
        };
        window.__diceQueued = () => queue.length;
        crypto.getRandomValues = (arr) => {
          for (let i = 0; i < arr.length; i++) {
            arr[i] = queue.length ? queue.shift() : (Math.floor(seeded() * 4294967296) >>> 0);
          }
          return arr;
        };
      } catch (_) {}
    })();`;
  },

  /* The rules inventory: every rule the sources define, written from the sources, with the
     status of the referee's coverage. "checked" means a ctx.verify check exists AND the
     flows do the thing; "manual" is judgement or narration with no number to check; "gap"
     is a real rule this adapter does not check yet, with the reason. A clean run only
     proves the checked rules that actually ran — the report's coverage matrix says which. */
  rules: [
    // ---- The Villain's Plan (MM69) — the reveal engine
    { id: "end-goal-roll", rule: "d10 + 2 per known phase; 11 or more reveals the End Goal", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 21", status: "checked" },
    { id: "end-goal-bonus", rule: "+2 for each known phase; only phases count, not the End Goal or a pivot", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 21 (A2)", status: "checked" },
    { id: "reveal-order", rule: "The End Goal Roll comes first, then the Focus roll on the table it selected, then two keywords", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 20", status: "checked" },
    { id: "end-goal-once", rule: "The End Goal is revealed once per adventure; there is nothing left to discover after it", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 21 (A1)", status: "checked" },
    { id: "focus-tables", rule: "A d100 on the Focus table gives one row: Villain Plan Focus for a phase, End Goal Focus for the finale", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), pp. 18-22", status: "checked" },
    { id: "no-context", rule: "The top rows (81-100 on Villain Plan Focus, 84-100 on End Goal Focus) are No Context: a result, not a re-roll", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), pp. 18 and 22 (A4)", status: "checked" },
    { id: "plot-twists", rule: "Two d100 rolls on the hundred-word Plot Twists list", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), pp. 23-24", status: "checked" },
    { id: "doubles", rule: "Two keywords that match are amplification, kept and never re-rolled", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 23 (A5)", status: "checked" },
    { id: "earned-discovery", rule: "A reveal is earned by the player's judgement, never rolled for and never prompted", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 18 (A8)", status: "manual", why: "A Permission: that the control rolls no dice is asserted by the unit harness, and nothing on screen could show it" },
    { id: "leads", rule: "Every phase explains one thing and opens another", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 19", status: "manual", why: "Guidance about prose the bot cannot judge" },
    { id: "coherence", rule: "The End Goal must unify the phases before it", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 22", status: "manual", why: "Guidance about prose the bot cannot judge" },
    { id: "pivot-gate", rule: "A Pivot Plan needs the villain alive, underlings at large, or a failsafe set in advance", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 25", status: "gap", why: "The arc flow stops at the Foiling boundary; reaching the pivot needs a defeated plan the bots do not stage yet" },
    { id: "pivot-once", rule: "One Pivot Plan per adventure; a second needs an explicit override", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 26 (A6)", status: "gap", why: "Same: the pivot arc is not reached in these three modes" },
    { id: "pivot-length", rule: "Reveal the pivot in the next scene; keep it to one to three scenes", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 26", status: "manual", why: "Pacing guidance with no number on screen" },
    { id: "villain-behind", rule: "End Goal Focus 73-76 lets you name a villain behind the villain", cite: "Rulebook - The Villain's Plan (Mythic Magazine 69), p. 22", status: "gap", why: "One row of one table: the bots would have to roll it to exercise the control" },

    // ---- The oracle (One-Page Mythic, GME2e)
    { id: "fate-chart", rule: "1d100 against the odds row at the Chaos Factor gives Exceptional Yes / Yes / No / Exceptional No", cite: "Rulebook - Mythic GME 2e, the Fate Chart - page not known", status: "checked" },
    { id: "fate-check", rule: "2d10 added, plus the odds modifier and the chaos modifier: 18+ Exceptional Yes, 11+ Yes, 4 or less Exceptional No", cite: "Rulebook - Mythic GME 2e, the Fate Check - page not known (A34)", status: "checked" },
    { id: "variant-charts", rule: "Mid-, Low- and No-Chaos each read their own chart, whose columns group the nine Chaos Factors", cite: "Rulebook - Mythic GME 2e, the Mid-, Low- and No-Chaos Fate Charts - page not known (A36)", status: "checked" },
    { id: "random-event", rule: "On the chart a double-digit d100 (11, 22 … 99) fires a random event; on the Check, both dice the same and at or under the Chaos Factor", cite: "Rulebook - Mythic GME 2e, Random Events - page not known (A12)", status: "checked" },
    { id: "odds-default", rule: "Odds default to 50/50, which is also where an unknown odds key falls back to", cite: "Rulebook - Mythic GME 2e, Fate Questions - page not known (A11)", status: "checked" },
    { id: "mechanic-chaos-5", rule: "A question standing in for a game rule is read at Chaos Factor 5, whatever the actual chaos is", cite: "Rulebook - Mythic GME 2e, Fate Questions standing in for a game rule - page not known, quoted (A30)", status: "checked" },
    { id: "event-focus", rule: "A random event is an Event Focus roll and then two Action words", cite: "Rulebook - Mythic GME 2e, the Random Event Focus Table - page not known", status: "gap", why: "The bots read that an event fired, not the focus row and its words" },
    { id: "discover-meaning", rule: "One word at a time from a meaning table, for as long as it takes", cite: "Rulebook - Mythic GME 2e, Meaning Tables / One-Page Mythic - page not known (A15)", status: "gap", why: "The Meaning screen is not played by these three modes" },

    // ---- Scenes and the Chaos Factor (GME2e)
    { id: "scene-test", rule: "1d10 against the Chaos Factor: over it the scene is Expected; at or under, odd is Altered and even is Interrupt", cite: "Rulebook - Mythic GME 2e, Scenes: testing the expected scene - page not known", status: "checked" },
    { id: "chaos-start", rule: "The Chaos Factor starts at 5", cite: "Rulebook - Mythic GME 2e, the Chaos Factor - page not known", status: "checked" },
    { id: "chaos-movement", rule: "In control drops the Chaos Factor by one, out of control raises it by one", cite: "Rulebook - Mythic GME 2e, Scenes: Bookkeeping - page not known", status: "checked" },
    { id: "chaos-range", rule: "The Chaos Factor is held between 1 and 9", cite: "Rulebook - Mythic GME 2e, the Chaos Factor - page not known", status: "checked" },
    { id: "random-chaos", rule: "Random Chaos rolls a d10 at the end of a scene: equal or under drops it, over raises it", cite: "Rulebook - Mythic GME 2e, Chaos Variations - page not known", status: "gap", why: "No mode selects Random Chaos; the other three variants are covered through the charts" },
    { id: "scene-adjustment", rule: "An Altered scene rolls 1d10 on the Scene Adjustment Table; 7-10 makes two adjustments", cite: "Rulebook - Mythic GME 2e, the Scene Adjustment Table - page not known (A27)", status: "gap", why: "The bots take whatever scene the test gives and do not yet roll the adjustment" },
    { id: "bookkeeping", rule: "At the end of a scene: update the lists, then adjust the Chaos Factor", cite: "Rulebook - Mythic GME 2e, Scenes: Bookkeeping - page not known", status: "manual", why: "The list half is the player's judgement about what the scene introduced" },

    // ---- The two lists (GME2e)
    { id: "lists-shape", rule: "Threads and Characters each have 25 lines in five sections of five", cite: "Rulebook - Mythic GME 2e, Threads and Characters Lists - page not known", status: "checked" },
    { id: "list-weighting", rule: "Something prominent earns another line, to a maximum of three", cite: "Rulebook - Mythic GME 2e, Threads and Characters Lists - page not known", status: "checked" },
    { id: "list-selection", rule: "A section die sized to the active sections, then 1d10 for the line, two faces per line; a blank line reads Choose", cite: "Rulebook - Mythic GME 2e, Lists As Random Tables - page not known (A28)", status: "checked" },
    { id: "list-cleanup", rule: "On a full sheet every kept element carries across with one line, except ones holding three, which carry two", cite: "Rulebook - Mythic GME 2e, Lists As Random Tables: clean-up - page not known, quoted (A29)", status: "gap", why: "Filling 25 lines takes longer than a quick run; the unit harness pins all three cases" },

    // ---- The Thread Progress Track (GME2e)
    { id: "progress-track", rule: "A focus thread gets a track of 10, 15 or 20 points", cite: "Rulebook - Mythic GME 2e, The Thread Progress Track - page not known", status: "checked" },
    { id: "track-awards", rule: "Progress in a scene is 2 points; a flashpoint is 2 points", cite: "Rulebook - Mythic GME 2e, The Thread Progress Track: Progress and Flashpoint - page not known", status: "checked" },
    { id: "track-phases", rule: "The track runs in phases of five points; a phase that ends without a flashpoint triggers one", cite: "Rulebook - Mythic GME 2e, The Thread Progress Track: Thread Progress Track Flashpoint - page not known", status: "checked" },
    { id: "plot-armour", rule: "Until the track fills, the focus thread cannot be resolved", cite: "Rulebook - Mythic GME 2e, The Thread Progress Track: Plot Armor - page not known", status: "checked" },
    { id: "discovery-check", rule: "When progress stalls, ask at no worse than 50/50, then roll 1d10 plus the current points", cite: "Rulebook - Mythic GME 2e, The Thread Progress Track: Discovery Checks - page not known", status: "checked" },
    { id: "discovery-answers", rule: "An Exceptional Yes rolls the table twice; an Exceptional No bars another Discovery Check for the rest of the scene", cite: "Rulebook - Mythic GME 2e, The Thread Progress Track: Discovery Fate Question - page not known (A37)", status: "gap", why: "Which answer comes up is the dice's business; the bot reads the gate but does not force each branch" },
    { id: "conclusion", rule: "A full track gives the Conclusion: a random event at Current Context, with the plot armour off", cite: "Rulebook - Mythic GME 2e, The Thread Progress Track: Conclusion - page not known", status: "gap", why: "Filling a 10-point track needs more beats than a quick run has" },

    // ---- The Villain Crafter (MM41)
    { id: "villain-archetype", rule: "A d100 for the villain's archetype, which emits the modifiers everything after it carries", cite: "Rulebook - The Villain Crafter (Mythic Magazine 41), pp. 6-7", status: "gap", why: "The Villain screen is not played by these three modes" },
    { id: "crafter-modifiers", rule: "The archetype modifies the organization roll; both modify lieutenants and minions", cite: "Rulebook - The Villain Crafter (Mythic Magazine 41), pp. 10-15 (A16)", status: "gap", why: "Same; the unit harness pins the article's own worked example" },
    { id: "crafter-cascades", rule: "Double Archetypes, Upscale and Teamwork each roll again, and each re-rolls itself", cite: "Rulebook - The Villain Crafter (Mythic Magazine 41), pp. 7, 11 and 15 (A18)", status: "gap", why: "Same" },
    { id: "villain-statistics", rule: "A villain's statistics come from whatever game you are playing", cite: "Rulebook - The Villain Crafter (Mythic Magazine 41), p. 16", status: "manual", why: "Explicitly out of scope: this app has no game system attached (§3.18)" },
  ],

  /* Planted bugs: each is put into a file as it is served (the repository is not touched)
     and the referee must catch it. A missed mutant means a weak check. */
  mutants: [
    { id: "threshold-12", rule: "end-goal-roll", file: "data.js", find: "threshold: 11,", replace: "threshold: 12," },
    { id: "bonus-3", rule: "end-goal-bonus", file: "data.js", find: "perPhase: 2,", replace: "perPhase: 3," },
    { id: "scene-flip", rule: "scene-test", file: "src/rules.js", find: "d10 % 2 === 1 ? \"altered\" : \"interrupt\"", replace: "d10 % 2 === 1 ? \"interrupt\" : \"altered\"", modes: ["solo-track"] },
    { id: "chaos-backwards", rule: "chaos-movement", file: "data-scenes.js", find: "{ key: \"in\", label: \"In control\", delta: -1,", replace: "{ key: \"in\", label: \"In control\", delta: 1,", modes: ["solo-track"] },
    { id: "progress-3", rule: "track-awards", file: "data-scenes.js", find: "{ key: \"progress\", label: \"Progress in a scene\", points: 2,", replace: "{ key: \"progress\", label: \"Progress in a scene\", points: 3,", modes: ["solo-track"] },
    { id: "entries-4", rule: "list-weighting", file: "data-scenes.js", find: "maxEntries: 3,", replace: "maxEntries: 4,", modes: ["solo-track"] },
  ],

  /* The core's names → this app's tags. Only the dialog close needs mapping: the app's
     modals have no ✕, so the harmless dismissal is the Cancel action where there is one. */
  screenMap: { "dialog-close": { css: "[data-bot=modal-action][data-bot-role=dismiss]" } },

  styleHints: {
    fighter: { odds: "likely", control: "in" },
    caster: { odds: "50-50", control: "in" },
    cautious: { odds: "unlikely", control: "in" },
    chaos: { odds: "very-likely", control: "out" },
  },

  /* ---------------------------------------------------------------- the rulebook
     What `npm run bots:rules` checks, written from the sources and not from the app.
     The expectations reuse referee.js, which is already this project's independent
     transcription (A46) — one independent copy, deliberately kept apart from data*.js,
     rather than two that can drift from each other.

     Every roll goes through the real control. `setDice` drives the app's own dice: every
     die is randomBelow(n) over crypto.getRandomValues, so one queue (installed by
     initScript) decides the next face of any size. */
  rulebook: {
    mode: "solo",
    setDice: "(list) => window.__setDice(list)",

    async setup(u) {
      if (!(await u.has("vitals"))) await makeAdventure(u, "Rules check");
    },

    /* Fairness and odds, over many rolls through the real buttons. The app has no dice
       pools, no keep-highest and no keep-lowest: the oracle is one d100 against a chart,
       or 2d10 added. So the checks are the faces of each die and the published chance of
       a Yes at the chart's own middle cell. */
    dice: [
      { id: "ask-d100", rule: "fate-chart",
        async prepare(u) { await goAsk(u); },
        async roll(u) { return askOnce(u); },
        value: (r) => Number(r.roll),
        expect: { faces: 100 } },

      { id: "ask-yes-5050", rule: "fate-chart", from: "ask-d100",
        // 50/50 at chaos 5 is the chart's middle cell: Exceptional Yes 1-10, Yes 11-50.
        expect: { p: () => 0.50, hit: (r) => /yes$/.test(r.answer) } },

      { id: "ask-exceptional-5050", rule: "fate-chart", from: "ask-d100",
        expect: { p: () => 0.10, hit: (r) => r.answer === "exceptional-yes" } },

      { id: "ask-event-doubles", rule: "random-event", from: "ask-d100",
        // 11, 22 … 99 fire a random event; a flat 100 does not. Nine faces in a hundred.
        expect: { p: () => 0.09, hit: (r) => r.event === "yes" } },

      { id: "check-2d10", rule: "fate-check",
        async prepare(u) { await goAsk(u); await u.tap("resolution", { where: { resolution: "check" } }); await u.wait(150); },
        async roll(u) { return askOnce(u); },
        value: (r) => String(r.dice).split(",").map(Number),
        expect: { faces: 10 } },

      { id: "check-yes-5050", rule: "fate-check", from: "check-2d10",
        // 50/50 and chaos 5 are both +0, so the total is the raw 2d10: 55 of 100 pairs
        // reach 11 or more.
        expect: { p: () => 0.55, hit: (r) => /yes$/.test(r.answer) } },

      { id: "scene-d10", rule: "scene-test",
        async prepare(u) { await u.go("#/scene"); await u.wait(150); },
        async roll(u) { return sceneOnce(u); },
        value: (r) => Number(r.d10),
        expect: { faces: 10 } },
    ],

    /* The worked examples and the edge values: exactly on the target, one past it, the
       best and worst faces, and modifiers that cancel out. The dice are set first. */
    cases: [
      // ---- the Fate Chart's middle cell, at every boundary it publishes
      ...[[10, "exceptional-yes"], [11, "yes"], [50, "yes"], [51, "no"], [90, "no"], [91, "exceptional-no"]]
        .map(([roll, want]) => ({
          id: `chart-5050-${roll}`, rule: "fate-chart", kind: "edge",
          cite: "Rulebook - GME2e, the Fate Chart (50/50 at Chaos Factor 5)",
          dice: [[100, roll]],
          async run(u) { await goAsk(u); return askOnce(u); },
          expect: (r) => (r.answer === want ? []
            : [`a d100 of ${roll} at 50/50, chaos 5 is ${want}; the app says ${r.answer}`]),
        })),

      { id: "chart-event-11", rule: "random-event", kind: "edge",
        cite: "Rulebook - GME2e, Random Events (a double-digit roll)",
        dice: [[100, 11]],
        async run(u) { await goAsk(u); return askOnce(u); },
        expect: (r) => (r.event === "yes" ? [] : ["a d100 of 11 is a double and must fire a random event; it did not"]) },

      { id: "chart-event-100", rule: "random-event", kind: "edge",
        cite: "Rulebook - GME2e, Random Events (100 is not a double)",
        dice: [[100, 100]],
        async run(u) { await goAsk(u); return askOnce(u); },
        expect: (r) => (r.event === "no" ? [] : ["a flat 100 is not a double-digit roll and must fire no event; one fired"]) },

      // ---- the Fate Check's thresholds. At 50/50 and chaos 5 both modifiers are 0,
      //      so the total is the raw 2d10 and each threshold can be hit exactly.
      /* Both sides of every threshold. The 5 and the 18 matter as much as the 4 and the
         17: a planted "Exceptional No at 5 or less" slipped past the first version of
         these cases, which only ever tested a total of 4. */
      ...[[[9, 9], 18, "exceptional-yes"], [[9, 8], 17, "yes"], [[6, 5], 11, "yes"],
          [[6, 4], 10, "no"], [[1, 4], 5, "no"], [[1, 3], 4, "exceptional-no"]]
        .map(([pair, total, want]) => ({
          id: `check-${total}`, rule: "fate-check", kind: "edge",
          cite: "Rulebook - GME2e, the Fate Check (18+ / 11+ / 4 or less)",
          dice: [[10, pair[0]], [10, pair[1]]],
          async run(u) { await goCheck(u); return askOnce(u); },
          expect: (r) => {
            const bad = [];
            if (Number(r.total) !== total) bad.push(`${pair[0]}+${pair[1]} at 50/50, chaos 5 totals ${total}; the app shows ${r.total}`);
            if (r.answer !== want) bad.push(`a total of ${total} is ${want}; the app says ${r.answer}`);
            return bad;
          },
        })),

      { id: "check-event-double-under", rule: "random-event", kind: "edge",
        cite: "Rulebook - GME2e, the Fate Check (doubles at or under the Chaos Factor)",
        dice: [[10, 3], [10, 3]],
        async run(u) { await goCheck(u); return askOnce(u); },
        expect: (r) => (r.event === "yes" ? [] : ["a double 3 at chaos 5 is at or under it and must fire a random event; it did not"]) },

      { id: "check-event-double-over", rule: "random-event", kind: "edge",
        cite: "Rulebook - GME2e, the Fate Check (doubles above the Chaos Factor do not)",
        dice: [[10, 7], [10, 7]],
        async run(u) { await goCheck(u); return askOnce(u); },
        expect: (r) => (r.event === "no" ? [] : ["a double 7 at chaos 5 is above it and must fire no event; one fired"]) },

      // ---- the End Goal Roll: the best face on the first reveal still cannot reach 11
      { id: "endgoal-first-10", rule: "end-goal-roll", kind: "edge",
        cite: "Rulebook - MM69, The Villain's Plan, p. 21 (d10 + 2 per known phase, against 11)",
        dice: [[10, 10]],
        async run(u) { return earnOnce(u); },
        expect: (r) => {
          const bad = [];
          if (Number(r.modifier) !== 0) bad.push(`the first reveal knows no phases, so the bonus is +0; the app used +${r.modifier}`);
          if (Number(r.total) !== 10) bad.push(`10 + 0 is 10; the app shows ${r.total}`);
          if (r.fired === "yes") bad.push("a total of 10 does not reach 11, so the End Goal must not fire on the first reveal");
          return bad;
        } },
    ],

    /* Many reveals and many scenes made through the screen, each checked against the
       rules that must always hold. */
    random: [
      { id: "reveals", rule: "end-goal-roll", rules: ["focus-tables", "plot-twists", "no-context", "end-goal-bonus"],
        count: 24,
        async make(u) {
          const r = await earnOnce(u);
          return { ...r, focus: r._focus, words: r._words };
        },
        check: (r) => {
          const bad = ref.endGoal(r, r.phasesBefore).map((f) => f.message);
          if (r.focus) bad.push(...ref.noContext(r.focus).map((f) => f.message));
          if (r.words && r.words.length !== 2) bad.push(`a reveal produced ${r.words.length} keywords; the rules give two`);
          for (const w of r.words || []) {
            if (!(Number(w.roll) >= 1 && Number(w.roll) <= 100)) bad.push(`a keyword rolled ${w.roll} on a d100`);
            if (!w.word) bad.push(`a keyword roll of ${w.roll} produced no word`);
          }
          return bad;
        } },

      { id: "scenes", rule: "scene-test", rules: ["chaos-range"], count: 24,
        async make(u) { return sceneOnce(u); },
        check: (r) => [...ref.sceneTest(r).map((f) => f.message), ...ref.chaosRange(Number(r.chaos)).map((f) => f.message)] },
    ],

    /* Planted changes to the numbers in the data files: each must be caught above. */
    data: [
      { file: "data.js", pattern: "threshold: (\\d+)" },
      { file: "data.js", pattern: "perPhase: (\\d+)" },
      { file: "data-fate-check.js", pattern: "atLeast: (\\d+)" },
      { file: "data-fate-check.js", pattern: "atMost: (\\d+)" },
    ],
  },

  /* ---------------------------------------------------------------- the screens
     Every main screen, opened the way a person opens it. `setup` plays enough of a
     session once that the screens have something on them; its stored data is loaded
     before each picture, so every screen is shot from the same state.

     Dice are set wherever a picture shows a result, so the same roll is on screen every
     run. Masks cover the only things that cannot be made to repeat: the clocks. */
  ui: {
    /* The clocks, and the toasts: a toast fades on its own, so whether one is on screen
       when the picture is taken depends on timing, not on the layout. */
    /* A toast fades on its own, so whether one is in the picture is a matter of timing,
       not of layout. The clocks are handled by freezing the clock instead of masking
       them (FROZEN_CLOCK below): a mask is painted where the element sits, and the
       reveal card's date sits behind the fixed bars, so masking it painted a block over
       the tab bar in every picture of that screen. Frozen, the dates simply repeat. */
    mask: [],   // nothing needs masking: the clock is frozen and toasts are hidden (PICTURE_INIT)

    /* The default tolerance is 40 per colour channel, which is wider than a theme change:
       darkening --ink-faint and --gold to reach 4.5:1 moved pixels by 8-24 and every
       picture still read "same". A contrast fix is exactly the kind of change these
       pictures exist to show, so the tolerance is tightened to just above antialiasing. */
    tolerance: 10,
    threshold: 0.0005,

    async setup(u) {
      await makeAdventure(u, "The General Who Did Not Go Home");
      // two reveals, so the dossier and the Reveal screen have a timeline
      await u.eval(() => window.__setDice([[10, 4], [100, 37], [100, 12], [100, 61]]));
      await earnOnce(u);
      await u.eval(() => window.__setDice([[10, 3], [100, 58], [100, 22], [100, 84]]));
      await earnOnce(u);
      // a thread, a character and a track, so the Lists screen is not empty
      await u.go("#/lists");
      await u.wait(150);
      await addListItem(u, "threads", "Find out who is paying the general");
      await addListItem(u, "characters", "The quartermaster");
      if (await u.has("track-start", { length: "10" })) {
        await u.tap("track-start", { where: { length: "10" } });
        await u.wait(200);
      }
    },

    screens: [
      { name: "First run", storage: false, async open(u) { await u.go("#/dossier"); } },
      { name: "New adventure", storage: false, async open(u) {
        await u.go("#/dossier");
        await u.wait(150);
        if (await u.has("empty-action", { href: "#/new" })) await u.tap("empty-action", { where: { href: "#/new" } });
      } },

      { name: "Dossier", async open(u) { await u.go("#/dossier"); } },
      { name: "Villain", async open(u) { await u.go("#/villain"); } },
      { name: "Adventures", async open(u) { await u.go("#/adventures"); } },
      { name: "Session record", async open(u) { await u.go("#/record"); } },

      { name: "Reveal", async open(u) { await u.go("#/reveal"); } },
      { name: "Reveal · just earned", async open(u) {
        // Two phases are known by now, so the bonus is +4 and a d10 of 3 totals 7: the
        // End Goal holds and the picture shows an ordinary phase reveal, which is the
        // state a player sees most. The keywords match, so the doubles note shows too.
        await u.eval(() => window.__setDice([[10, 3], [100, 44], [100, 7], [100, 7]]));
        await earnOnce(u);
        // the card is below the threshold card: show the thing the screen is named for
        await u.eval(() => { const c = document.querySelector("[data-bot=reveal]"); if (c) c.scrollIntoView({ block: "start" }); });
        await u.wait(150);
      } },

      { name: "Scene", async open(u) { await u.go("#/scene"); } },
      { name: "Scene · tested", async open(u) {
        await u.go("#/scene");
        await u.wait(150);
        if (!(await u.has("scene"))) {
          await u.eval(() => window.__setDice([[10, 3]]));   // 3 against chaos 5: an altered scene
          await u.tap("test-scene");
          await u.wait(250);
        }
      } },

      { name: "Lists", async open(u) { await u.go("#/lists"); } },
      { name: "Arc", async open(u) { await u.go("#/arc"); } },

      { name: "Ask · before the roll", async open(u) { await goAsk(u); } },
      { name: "Ask · the answer", async open(u) {
        await goAsk(u);
        await u.eval(() => window.__setDice([[100, 11], [100, 52], [100, 31], [100, 68]]));
        await askOnce(u);
        await u.eval(() => { const c = document.querySelector("[data-bot=answer]"); if (c) c.scrollIntoView({ block: "center" }); });
        await u.wait(150);   // 11 is a double: the answer and a random event together
      } },
      { name: "Ask · the Fate Check", async open(u) {
        await goCheck(u);
        await u.eval(() => window.__setDice([[10, 6], [10, 5]]));
        await askOnce(u);
        await u.eval(() => { const c = document.querySelector("[data-bot=answer]"); if (c) c.scrollIntoView({ block: "center" }); });
        await u.wait(150);
      } },
      { name: "Discover Meaning", async open(u) { await u.go("#/meaning"); } },

      { name: "Roll log", async open(u) { await u.go("#/log"); } },
      { name: "Rules library", async open(u) { await u.go("#/rules"); } },
      { name: "Tutorial", async open(u) { await u.go("#/tutorial"); } },
      { name: "Settings", async open(u) { await u.go("#/settings"); } },
    ].map((screen) => ({ init: PICTURE_INIT, ...screen })),
  },

  // ---------------------------------------------------------------- the session
  async setup(ctx) {
    const p = ctx.bots[0];
    await ctx.act(p, "starts an adventure", async () => {
      await F.newAdventure(ctx, p, `Bot run ${ctx.mode} ${ctx.seed}`);
      const v = await F.vitals(ctx);
      if (!v) return ctx.find("stall", "No adventure after the wizard: the header never appeared", "", p);
      // The Chaos Factor starts at 5 (GME2e).
      await ctx.verify(p, "chaos-start", Number(v.chaos) === 5 ? []
        : [{ type: "rules", message: `A new adventure starts at chaos ${v.chaos}; the book starts at 5` }]);
      await ctx.verify(p, "chaos-range", ref.chaosRange(Number(v.chaos)));
    });

    if (ctx.mode === "solo-check") {
      await ctx.act(p, "switches to the Fate Check", async () => {
        await F.setResolution(ctx, p, "check");
        // Odds default to 50/50 on every visit (A11).
        const odds = await ctx.screen.all("odds");
        const on = odds.find((o) => o.odds === "50-50");
        await ctx.verify(p, "odds-default", on ? [] : [{ type: "rules", message: "The Ask screen offers no 50/50 row" }]);
      });
    }
  },

  async playSession(ctx) {
    const p = ctx.bots[0];
    if (ctx.mode === "solo-track") return trackSession(ctx, p);
    return revealSession(ctx, p);
  },

  async finish(ctx) {
    const p = ctx.bots[0];
    await ctx.act(p, "closes up", async () => { await F.clearDialogs(ctx); });
  },

  async story(ctx) {
    const out = [];
    await F.go(ctx, "/dossier", "dossier");
    for (const r of await ctx.screen.all("reveal")) out.push({ kind: r.kind, text: r.text.replace(/\s+/g, " ").slice(0, 300) });
    return out;
  },

  /* Checked after every action: things that must hold whatever the bots did. */
  async invariants(ctx) {
    const out = [];
    const wide = await ctx.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0);
    if (wide > 2) out.push({ message: `The page scrolls sideways (${wide}px)` });
    const v = await ctx.screen.read("vitals");
    if (v) {
      const chaos = Number(v.chaos);
      if (chaos < ref.CHAOS_MIN || chaos > ref.CHAOS_MAX) out.push({ message: `The Chaos Factor is ${chaos}, outside ${ref.CHAOS_MIN}-${ref.CHAOS_MAX}` });
      if (Number(v.phases) < 0) out.push({ message: `The header shows ${v.phases} phases` });
    }
    /* Two views of the same thing: the header's phase count and the reveal cards on the
       dossier. (The header's bonus and a card's bonus are NOT the same number — the card
       shows what its own roll used, the header what the next roll will use — so comparing
       those two was a bot mistake, not a finding.) */
    if (v && /#\/dossier/.test(await ctx.page.evaluate(() => location.hash).catch(() => ""))) {
      const cards = await ctx.screen.all("reveal", { kind: "phase" });
      const shown = await ctx.page.evaluate(() => !document.querySelector("[data-bot=empty-action]")).catch(() => true);
      if (shown && cards.length && Number(v.phases) !== cards.length) {
        out.push({ type: "consistency", message: `The header says ${v.phases} phases, the dossier shows ${cards.length} phase cards` });
      }
    }
    return out;
  },

  /* The UX bots: what a newcomer actually does, by visible label, with a budget each. */
  /* The UX bots: what a newcomer actually does, by visible label, with a budget each.
     Every task is a FIRST launch (firstLaunch below), which is the honest newcomer case —
     so a task that needs an adventure has to make one first, and its budget says so.
     Fields are targeted by their bot tag: the visible label sits in a sibling span, which
     is not something the label-matching can see. */
  /* The UX bots: what a person does, by visible label, with a budget each.
     Every task is a FIRST launch, and since 1.7.0 the newbie does each one three times
     on the same device. A reload keeps the stored data, so the second attempt already
     has an adventure: the tasks branch on u.attempt and on what is actually on screen
     rather than assuming the first-run state. Fields are targeted by their bot tag — the
     visible label sits in a sibling span, which label-matching cannot see. */
  ux: {
    tasks: [
      { id: "first-adventure", goal: "Start an adventure", budget: { taps: 5, seconds: 40 },
        async run(u) {
          // First time there is an empty dossier offering it; afterwards the adventures
          // list is the way in. Both are a real route a person takes. The branch asks
          // whether an adventure exists rather than whether the words are on screen:
          // "Start an adventure" is also the title of a tutorial step, so matching the
          // label picked the wrong thing and the wizard never opened.
          if (!(await hasAdventure(u))) await u.tap("Start an adventure");
          else { await u.tap("Adventures"); await u.tap("New adventure"); }
          await u.type("[data-bot=wizard-field][data-bot-field=name]", "The General Who Did Not Go Home");
          await u.tap("Next");
          // The impatient persona taps twice in the same spot, and "Start the adventure"
          // lands where "Next" was - so the adventure can already be open by now. The
          // last step is skipped when it is, rather than stalling on a control that did
          // its job early. That double tap is persona noise, not a missing control.
          if (!(await hasAdventure(u))) await u.tap("Start the adventure", { result: true });
          await u.expect("[data-bot=vitals]", "The adventure is open and the header shows its state");
        } },

      { id: "first-reveal", goal: "Earn the first reveal and read what it means", budget: { taps: 9, seconds: 60 },
        async run(u) {
          await openAdventure(u);
          await u.tap("Reveal");
          await u.tap("Earn a reveal");
          await u.tap("Roll the reveal", { result: true });
          await u.wait(300);   // the result opens in a dialog; the fast personas outrun it
          // The impatient persona taps on past the result and opens "Add a lead", whose
          // dialog covers the reveal card. That is persona noise, not a missing signal,
          // so the task clears any dialog it did not open before it reads the card.
          await closeDialog(u);
          await u.expect("[data-bot=endgoal-check]", "The reveal shows the roll it made");
        } },

      { id: "first-question", goal: "Ask the Game Master a question", budget: { taps: 8, seconds: 60 },
        async run(u) {
          await openAdventure(u);
          await u.tap("Oracle");
          // "Ask" is on this screen twice - the section pill and the primary button - so
          // the task names the control it means. That ambiguity is a real finding about
          // the screen, reported rather than papered over.
          await u.tap({ tag: "ask-go" }, { result: true });
          await u.expect("[data-bot=answer]", "An answer appears");
        } },

      { id: "first-scene", goal: "Set up a scene and test it", budget: { taps: 9, seconds: 60 },
        async run(u) {
          await openAdventure(u);
          await u.tap("Reveal");
          await u.tap("Scene");
          // A repeat lands on the scene the last attempt opened: finish it before
          // setting up another, which is what a person would do too.
          if (!(await u.sees("Test the scene"))) {
            await u.tap("End the scene");
            await u.tap("In control");
            await u.tap("Set the next scene");
          }
          await u.type("[data-bot=expectation]", "The PC reaches the stronghold.");
          await u.tap("Test the scene", { result: true });
          await u.expect("[data-bot=scene]", "The scene opens with its test");
        } },
    ],

    /* The rulebook's own words. Only words the sources actually print are here: a wrong
       alternative is a word the app might reasonably have reached for instead. */
    terms: [
      { use: "Chaos Factor", not: ["chaos level", "chaos rating", "chaos score"] },
      { use: "Fate Chart", not: ["odds chart", "odds table", "answer table"] },
      { use: "Fate Check", not: ["fate roll", "dice check"] },
      { use: "Fate Question", not: ["yes/no roll"] },
      { use: "Random Event", not: ["event roll", "random happening"] },
      { use: "Exceptional Yes", not: ["critical yes", "big yes"] },
      { use: "Exceptional No", not: ["critical no", "big no"] },
      { use: "Expected Scene", not: ["normal scene", "planned scene"] },
      { use: "Interrupt Scene", not: ["interruption scene"] },
      { use: "Thread", not: ["quest", "storyline", "plotline"] },
      { use: "Progress Points", not: ["progress score", "track points"] },
      { use: "Flashpoint", not: ["turning point", "key moment"] },
      { use: "Focus Thread", not: ["main thread", "target thread"] },
      { use: "Discovery Check", not: ["search check", "discovery roll"] },
      { use: "End Goal", not: ["final goal", "endgame", "ultimate goal"] },
      { use: "Pivot Plan", not: ["plan B", "backup plan", "fallback plan"] },
      { use: "Plot Twists", not: ["twist table"] },
    ],

    jargon: [
      { word: "Chaos Factor", plain: "how likely the story is to surprise you" },
      { word: "Fate Chart", plain: "the table that answers yes-or-no questions" },
      { word: "Fate Check", plain: "the dice version of that table" },
      { word: "Focus", plain: "what kind of thing the reveal is about" },
      { word: "Plot Twists", plain: "two random words to read the reveal by" },
      { word: "End Goal", plain: "what the villain is really after" },
      { word: "Pivot Plan", plain: "the villain's plan B" },
      { word: "flashpoint", plain: "a dramatic scene about the thread you are chasing" },
      { word: "plot armour", plain: "the thread cannot end until the track is full" },
      { word: "Exceptional Yes", plain: "yes, and more so" },
      { word: "No Context", plain: "no extra hint - read the two words alone" },
    ],
    explained: ".cite, .block-note, .field-hint, .explain",
    result: ".ask-card, .check-block, .scene-card, .list-roll",
    nav: ".tab-bar",
    dialog: "[role=dialog]",
    firstLaunch: true,
    accept: [
      { kind: "not-easier", screen: "first-adventure",
        why: "Your first adventure is one tap from the empty dossier; a later one goes through the adventures list, which is one tap more. The shortcut is a first-run affordance by design, so 3 then 4 taps is the app working as intended, not a regression." },

      // The warns below are deliberate, and each one was looked at before it was accepted.
      { kind: "jargon",
        why: "End Goal, Focus, Plot Twists, Fate Chart, Fate Check and Chaos Factor are the books' own names for these rules, and the app's `terms` list requires them (a reader with the book open has to find the same word). Every one of them has a rules-library entry a tap away, and the Oracle and Reveal screens carry an `explain()` fold in plain words. Renaming them would make the app disagree with the source it cites." },
      { kind: "small-target",
        why: "What is left after the brand link was enlarged is the inline `rule` citations (21x19), which sit inside running prose. They are a secondary route to a rules-library entry that every screen also reaches from its own fold and from the Rules tab; padding them to 44px would break the sentences they sit in." },
      { kind: "out-of-thumb",
        why: "The two controls flagged are \"Skip to the screen\", which has to be the first thing in the document, and \"What this screen does\", which is a collapsed fold for the reader who wants it. Neither is a step in any task; the step is always in the pinned action bar at the bottom, inside the thumb zone." },
      { kind: "reading-level",
        why: "Grade 6.8 against the child persona's 4. This is a solo aid for a Mythic Game Master Emulator player, read alongside the magazine; the prose is already the plainest wording that still matches the books' terms, and writing to grade 4 would mean dropping those terms." },
      { kind: "lost-place",
        why: "Each case is an open dialog that a reload closed - the result card, the wizard. Nothing is lost: the adventure, the reveal and the roll log are all in storage and the screen behind reopens on the same route. A dialog surviving a reload is not something the app promises." },
      { kind: "far-by-keyboard",
        why: "The pinned action sits after the screen in the DOM, which is the right reading order: the screen, then what to do about it, then the tabs. A second skip link now reaches it in two presses, which is the conventional fix; moving it earlier would make a screen reader announce the action before the heading it belongs to." },
    ],
    strangerGoals: ["Start an adventure and earn the first reveal", "Ask the Game Master something and read the answer"],
  },

  /* The AI player's driver: what a player can see, in words. */
  drive: {
    route: "() => (location.hash || '#/dossier').slice(1)",
    // Hash routing, so going back to a screen is setting the hash; the router redraws on
    // hashchange. Used by the rules checks (u.go) and after an interruption in a UX task.
    goRoute: "(r) => { const want = String(r).startsWith('#') ? String(r) : '#' + String(r); if (location.hash === want) { location.hash = '#/dossier'; } location.hash = want; }",
    stateLines: `() => {
      const v = document.querySelector('[data-bot=vitals]');
      const out = [];
      if (v) out.push('Chaos ' + v.dataset.botChaos + ' · ' + v.dataset.botPhases + ' phases known · End Goal ' + (v.dataset.botEndgoal === 'known' ? 'revealed' : 'needs ' + (v.dataset.botNeeded || 'more than a d10')) + ' · ' + v.dataset.botArc + ' arc');
      const s = document.querySelector('[data-bot=scene]');
      if (s) out.push('Scene ' + s.dataset.botN + ': ' + s.dataset.botKind + ' (d10 ' + s.dataset.botD10 + ' vs chaos ' + s.dataset.botChaos + ')');
      const t = document.querySelector('[data-bot=track]');
      if (t && t.dataset.botRunning === 'yes') out.push('Track ' + t.dataset.botPoints + '/' + t.dataset.botLength + (t.dataset.botArmoured === 'yes' ? ' · plot armour' : ' · armour off'));
      for (const r of [...document.querySelectorAll('[data-bot=reveal]')].slice(0, 3)) out.push('  · ' + r.textContent.replace(/\\s+/g, ' ').trim().slice(0, 120));
      return out;
    }`,
  },
};

// ---------------------------------------------------------------- the two sessions
/* solo / solo-check: earn reveals until the End Goal is out, asking questions along the
   way, then take the arc boundary the app offers. */
async function revealSession(ctx, p) {
  const beats = ctx.opts.beats;
  for (let k = 0; k < beats; k++) {
    if (!p.mem.endGoal) await ctx.act(p, "earns a reveal", () => F.earnReveal(ctx, p));
    const odds = (ctx.adapter.styleHints[p.style] || {}).odds || "50-50";
    await ctx.act(p, `asks at ${odds}`, () => F.ask(ctx, p, odds, "Does the trail lead anywhere?"));
    // A question standing in for a game rule is read at chaos 5, whatever the chaos is.
    if (k === 0) {
      await ctx.act(p, "asks a question standing in for a game rule", async () => {
        await F.ask(ctx, p, "50-50", "Does the blow land?", { mechanic: true });
        await ctx.screen.check("mechanic", false).catch(() => {});
      });
    }
    // The chaos variants read their own charts; walk one so the variant tables are exercised.
    if (k === 1) {
      for (const variant of ["mid-chaos", "low-chaos", "no-chaos"]) {
        await ctx.act(p, `asks under ${variant}`, async () => {
          await F.setChaosMode(ctx, p, variant);
          await F.ask(ctx, p, "50-50", `Is the way clear under ${variant}?`);
        });
      }
      await ctx.act(p, "puts chaos back to standard", () => F.setChaosMode(ctx, p, "standard"));
    }
    if (p.mem.endGoal) break;
  }
  // The End Goal is revealed once: once it is out, the reveal control must refuse.
  if (p.mem.endGoal) {
    await ctx.act(p, "tries for another reveal", async () => {
      await F.go(ctx, "/reveal", "reveal");
      const action = (await ctx.screen.all("earn-reveal"))[0];
      await ctx.verify(p, "end-goal-once", !action || action.disabled ? []
        : [{ type: "rules", message: "The End Goal is out, and the app still offers another reveal" }]);
    });
    await ctx.act(p, "moves the arc on", () => F.advanceArc(ctx, p));
  }
}

/* solo-track: the scene loop with the two lists and a Thread Progress Track. */
async function trackSession(ctx, p) {
  await ctx.act(p, "writes down a thread", () => F.addToList(ctx, p, "threads", "Find out who is paying the general"));
  await ctx.act(p, "writes down a character", () => F.addToList(ctx, p, "characters", "The quartermaster"));
  // Press the weighting past the book's cap of three: the app must refuse, not comply.
  await ctx.act(p, "gives a character more lines than the cap allows", () => F.weightUp(ctx, p, "characters", 4));
  await ctx.act(p, "starts a Progress Track", () => F.startTrack(ctx, p));

  const control = (ctx.adapter.styleHints[p.style] || {}).control || "in";
  for (let s = 0; s < ctx.opts.scenes; s++) {
    await ctx.act(p, "tests a scene", () => F.testScene(ctx, p, "The PC leans on the quartermaster."));
    await ctx.act(p, "makes progress", () => F.scoreTrack(ctx, p, "progress"));
    await ctx.act(p, "rolls on the threads list", () => F.rollList(ctx, p, "threads"));
    if (s === 0) await ctx.act(p, "makes a Discovery Check", () => F.discoveryCheck(ctx, p));
    if (s === 1) await ctx.act(p, "has a flashpoint", () => F.scoreTrack(ctx, p, "flashpoint"));
    await ctx.act(p, `ends the scene ${control === "in" ? "in" : "out of"} control`, () => F.endScene(ctx, p, control));
  }
}

// ---------------------------------------------------------------- rulebook helpers
/* The rulebook checks act through the same screens a player uses. `u` is play-bots'
   driver (tap/read/go/…), not the bot context, so these are small and self-contained. */
async function goAsk(u) {
  await u.go("#/ask");
  await u.wait(120);
  if (await u.has("resolution", { resolution: "chart" })) {
    const chips = await u.all("resolution");
    const chart = chips.find((c) => c.resolution === "chart");
    if (chart && chart.pressed !== "true") await u.tap("resolution", { where: { resolution: "chart" } });
  }
  await u.tap("odds", { where: { odds: "50-50" } });
  await u.wait(80);
}

async function goCheck(u) {
  await u.go("#/ask");
  await u.wait(120);
  await u.tap("resolution", { where: { resolution: "check" } });
  await u.wait(120);
  await u.tap("odds", { where: { odds: "50-50" } });
  await u.wait(80);
}

/** One press of Ask, and the answer card it produces. */
async function askOnce(u) {
  await u.tap("ask-go");
  await u.wait(220);
  return u.read("answer");
}

/** One scene test, then close the scene so the next one can be tested. */
async function sceneOnce(u) {
  await u.go("#/scene");
  await u.wait(120);
  if (!(await u.has("scene"))) {
    await u.tap("test-scene");
    await u.wait(220);
  }
  const scene = await u.read("scene");
  // end it, so the next call tests a fresh one
  if (await u.has("end-scene")) {
    await u.tap("end-scene");
    await u.wait(180);
    const actions = await u.all("modal-action");
    const pick = actions.find((a) => a.label === "In control") || actions.find((a) => /control|Roll for/.test(a.label));
    if (pick) { await u.tap("modal-action", { where: { label: pick.label } }); await u.wait(200); }
    await u.closeDialogs();
    await u.wait(120);
  }
  return scene;
}

/** A new adventure through the wizard, the way a player starts one. */
async function makeAdventure(u, name) {
  await u.go("#/adventures");
  await u.wait(150);
  if (await u.has("new-adventure")) await u.tap("new-adventure");
  else if (await u.has("empty-action", { href: "#/new" })) await u.tap("empty-action", { where: { href: "#/new" } });
  await u.wait(220);
  await u.type("wizard-field", name, { where: { field: "name" } });
  await u.tap("wizard-next");
  await u.wait(200);
  await u.tap("wizard-next");
  await u.wait(320);
}

/**
 * One earned reveal, with its check, focus and keywords read off its own card.
 * Once the End Goal is out the control is rightly disabled — there is nothing left to
 * discover (MM69, one End Goal per adventure) — so the next reveal needs a new adventure.
 */
async function earnOnce(u) {
  await u.go("#/reveal");
  await u.wait(120);
  const action = (await u.all("earn-reveal"))[0];
  if (!action || action.disabled) {
    await makeAdventure(u, `Rules check ${Date.now().toString(36).slice(-5)}`);
    await u.go("#/reveal");
    await u.wait(150);
  }
  // Read the phase count HERE, after any new adventure: the bonus belongs to the
  // adventure this reveal is in, not to whatever was on screen beforehand.
  const before = await u.read("vitals");
  const phasesBefore = before ? Number(before.phases) : null;
  await u.tap("earn-reveal");
  await u.wait(200);
  if (await u.has("prompt-field")) {
    await u.type("prompt-field", "Earned by the bots.");
    await u.tap("modal-action", { where: { label: "Roll the reveal" } });
    await u.wait(260);
  }
  await u.closeDialogs();
  await u.wait(140);
  const card = (await u.all("reveal"))[0];
  const where = card ? { phase: card.phase } : undefined;
  const check = await u.read("endgoal-check", where);
  return { ...(check || {}), phasesBefore, _focus: await u.read("focus", where), _words: await u.all("keyword", where) };
}

/** Add one element to a list, through the prompt the app opens. */
async function addListItem(u, kind, text) {
  if (!(await u.has("list-add", { list: kind }))) return;
  await u.tap("list-add", { where: { list: kind } });
  await u.wait(180);
  if (!(await u.has("prompt-field"))) return;
  await u.type("prompt-field", text);
  await u.tap("modal-action", { where: { label: "Add" } });
  await u.wait(200);
}

/**
 * Make sure there is an adventure to work in, whichever attempt this is. The first time
 * the dossier is empty and offers the way in; a later attempt reloads onto a dossier that
 * already has one, and needs no taps at all — which is also why a repeat is quicker.
 */
const hasAdventure = (u) => u.eval(() => !!document.querySelector("[data-bot=vitals]"));

/**
 * Close whatever dialog is open, if any. A persona that taps faster than it reads can
 * leave one standing over the thing a task is about to check; every dialog in the app
 * carries a dismiss action (§6.1, `ui.modal`), so there is always a way out.
 */
async function closeDialog(u) {
  const open = await u.eval(() => !!document.querySelector("[data-bot=dialog]"));
  if (!open) return;
  await u.tap({ css: "[data-bot=modal-action][data-bot-role=dismiss]" });
  await u.wait(200);
}

async function openAdventure(u) {
  if (await hasAdventure(u)) return;
  await u.tap("Start an adventure");
  await u.wait(300);
  if (await hasAdventure(u)) return;
  // The impatient persona taps faster than the wizard renders. Check each step is really
  // there rather than stalling the task on a step that has not arrived: a step that never
  // arrives is the task's own expect() to report, not a missing-control stall here.
  if (!(await u.sees("Next"))) await u.wait(500);
  if (!(await u.sees("Next"))) return;
  await u.type("[data-bot=wizard-field][data-bot-field=name]", "The General");
  await u.tap("Next");
  await u.wait(300);
  if (await u.sees("Start the adventure")) await u.tap("Start the adventure");
  await u.wait(300);
}
