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
        crypto.getRandomValues = (arr) => {
          for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(seeded() * 4294967296) >>> 0;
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
    { id: "end-goal-roll", rule: "d10 + 2 per known phase; 11 or more reveals the End Goal", cite: "MM69:p21", status: "checked" },
    { id: "end-goal-bonus", rule: "+2 for each known phase; only phases count, not the End Goal or a pivot", cite: "MM69:p21 (A2)", status: "checked" },
    { id: "reveal-order", rule: "The End Goal Roll comes first, then the Focus roll on the table it selected, then two keywords", cite: "MM69:p20", status: "checked" },
    { id: "end-goal-once", rule: "The End Goal is revealed once per adventure; there is nothing left to discover after it", cite: "MM69:p21 (A1)", status: "checked" },
    { id: "focus-tables", rule: "A d100 on the Focus table gives one row: Villain Plan Focus for a phase, End Goal Focus for the finale", cite: "MM69:p18-22", status: "checked" },
    { id: "no-context", rule: "The top rows (81-100 on Villain Plan Focus, 84-100 on End Goal Focus) are No Context: a result, not a re-roll", cite: "MM69:p18,22 (A4)", status: "checked" },
    { id: "plot-twists", rule: "Two d100 rolls on the hundred-word Plot Twists list", cite: "MM69:p23-24", status: "checked" },
    { id: "doubles", rule: "Two keywords that match are amplification, kept and never re-rolled", cite: "MM69:p23 (A5)", status: "checked" },
    { id: "earned-discovery", rule: "A reveal is earned by the player's judgement, never rolled for and never prompted", cite: "MM69:p18 (A8)", status: "manual", why: "A Permission: that the control rolls no dice is asserted by the unit harness, and nothing on screen could show it" },
    { id: "leads", rule: "Every phase explains one thing and opens another", cite: "MM69:p19", status: "manual", why: "Guidance about prose the bot cannot judge" },
    { id: "coherence", rule: "The End Goal must unify the phases before it", cite: "MM69:p22", status: "manual", why: "Guidance about prose the bot cannot judge" },
    { id: "pivot-gate", rule: "A Pivot Plan needs the villain alive, underlings at large, or a failsafe set in advance", cite: "MM69:p25", status: "gap", why: "The arc flow stops at the Foiling boundary; reaching the pivot needs a defeated plan the bots do not stage yet" },
    { id: "pivot-once", rule: "One Pivot Plan per adventure; a second needs an explicit override", cite: "MM69:p26 (A6)", status: "gap", why: "Same: the pivot arc is not reached in these three modes" },
    { id: "pivot-length", rule: "Reveal the pivot in the next scene; keep it to one to three scenes", cite: "MM69:p26", status: "manual", why: "Pacing guidance with no number on screen" },
    { id: "villain-behind", rule: "End Goal Focus 73-76 lets you name a villain behind the villain", cite: "MM69:p22", status: "gap", why: "One row of one table: the bots would have to roll it to exercise the control" },

    // ---- The oracle (One-Page Mythic, GME2e)
    { id: "fate-chart", rule: "1d100 against the odds row at the Chaos Factor gives Exceptional Yes / Yes / No / Exceptional No", cite: "GME2e, the Fate Chart", status: "checked" },
    { id: "fate-check", rule: "2d10 added, plus the odds modifier and the chaos modifier: 18+ Exceptional Yes, 11+ Yes, 4 or less Exceptional No", cite: "GME2e, the Fate Check (A34)", status: "checked" },
    { id: "variant-charts", rule: "Mid-, Low- and No-Chaos each read their own chart, whose columns group the nine Chaos Factors", cite: "GME2e (A36)", status: "checked" },
    { id: "random-event", rule: "On the chart a double-digit d100 (11, 22 … 99) fires a random event; on the Check, both dice the same and at or under the Chaos Factor", cite: "GME2e / OPM (A12)", status: "checked" },
    { id: "odds-default", rule: "Odds default to 50/50, which is also where an unknown odds key falls back to", cite: "GME2e (A11)", status: "checked" },
    { id: "mechanic-chaos-5", rule: "A question standing in for a game rule is read at Chaos Factor 5, whatever the actual chaos is", cite: "GME2e, quoted (A30)", status: "checked" },
    { id: "event-focus", rule: "A random event is an Event Focus roll and then two Action words", cite: "GME2e, Random Event Focus", status: "gap", why: "The bots read that an event fired, not the focus row and its words" },
    { id: "discover-meaning", rule: "One word at a time from a meaning table, for as long as it takes", cite: "OPM / GME2e (A15)", status: "gap", why: "The Meaning screen is not played by these three modes" },

    // ---- Scenes and the Chaos Factor (GME2e)
    { id: "scene-test", rule: "1d10 against the Chaos Factor: over it the scene is Expected; at or under, odd is Altered and even is Interrupt", cite: "GME2e, testing the expected scene", status: "checked" },
    { id: "chaos-start", rule: "The Chaos Factor starts at 5", cite: "GME2e", status: "checked" },
    { id: "chaos-movement", rule: "In control drops the Chaos Factor by one, out of control raises it by one", cite: "GME2e, bookkeeping", status: "checked" },
    { id: "chaos-range", rule: "The Chaos Factor is held between 1 and 9", cite: "GME2e", status: "checked" },
    { id: "random-chaos", rule: "Random Chaos rolls a d10 at the end of a scene: equal or under drops it, over raises it", cite: "GME2e, chaos variations", status: "gap", why: "No mode selects Random Chaos; the other three variants are covered through the charts" },
    { id: "scene-adjustment", rule: "An Altered scene rolls 1d10 on the Scene Adjustment Table; 7-10 makes two adjustments", cite: "GME2e, Scene Adjustment Table (A27)", status: "gap", why: "The bots take whatever scene the test gives and do not yet roll the adjustment" },
    { id: "bookkeeping", rule: "At the end of a scene: update the lists, then adjust the Chaos Factor", cite: "GME2e, bookkeeping", status: "manual", why: "The list half is the player's judgement about what the scene introduced" },

    // ---- The two lists (GME2e)
    { id: "lists-shape", rule: "Threads and Characters each have 25 lines in five sections of five", cite: "GME2e, the lists", status: "checked" },
    { id: "list-weighting", rule: "Something prominent earns another line, to a maximum of three", cite: "GME2e, the lists", status: "checked" },
    { id: "list-selection", rule: "A section die sized to the active sections, then 1d10 for the line, two faces per line; a blank line reads Choose", cite: "GME2e, lists as random tables (A28)", status: "checked" },
    { id: "list-cleanup", rule: "On a full sheet every kept element carries across with one line, except ones holding three, which carry two", cite: "GME2e, quoted (A29)", status: "gap", why: "Filling 25 lines takes longer than a quick run; the unit harness pins all three cases" },

    // ---- The Thread Progress Track (GME2e)
    { id: "progress-track", rule: "A focus thread gets a track of 10, 15 or 20 points", cite: "GME2e, the Thread Progress Track", status: "checked" },
    { id: "track-awards", rule: "Progress in a scene is 2 points; a flashpoint is 2 points", cite: "GME2e, Progress and Flashpoint", status: "checked" },
    { id: "track-phases", rule: "The track runs in phases of five points; a phase that ends without a flashpoint triggers one", cite: "GME2e, Thread Progress Track Flashpoint", status: "checked" },
    { id: "plot-armour", rule: "Until the track fills, the focus thread cannot be resolved", cite: "GME2e, Plot Armor", status: "checked" },
    { id: "discovery-check", rule: "When progress stalls, ask at no worse than 50/50, then roll 1d10 plus the current points", cite: "GME2e, Discovery Checks", status: "checked" },
    { id: "discovery-answers", rule: "An Exceptional Yes rolls the table twice; an Exceptional No bars another Discovery Check for the rest of the scene", cite: "GME2e, Discovery Fate Question (A37)", status: "gap", why: "Which answer comes up is the dice's business; the bot reads the gate but does not force each branch" },
    { id: "conclusion", rule: "A full track gives the Conclusion: a random event at Current Context, with the plot armour off", cite: "GME2e, Conclusion", status: "gap", why: "Filling a 10-point track needs more beats than a quick run has" },

    // ---- The Villain Crafter (MM41)
    { id: "villain-archetype", rule: "A d100 for the villain's archetype, which emits the modifiers everything after it carries", cite: "MM41:p6-7", status: "gap", why: "The Villain screen is not played by these three modes" },
    { id: "crafter-modifiers", rule: "The archetype modifies the organization roll; both modify lieutenants and minions", cite: "MM41:p10-15 (A16)", status: "gap", why: "Same; the unit harness pins the article's own worked example" },
    { id: "crafter-cascades", rule: "Double Archetypes, Upscale and Teamwork each roll again, and each re-rolls itself", cite: "MM41:p7,11,15 (A18)", status: "gap", why: "Same" },
    { id: "villain-statistics", rule: "A villain's statistics come from whatever game you are playing", cite: "MM41:p16", status: "manual", why: "Explicitly out of scope: this app has no game system attached (§3.18)" },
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
  ux: {
    tasks: [
      { id: "first-adventure", goal: "Start an adventure", budget: { taps: 5, seconds: 40 },
        async run(u) {
          await u.tap("Start an adventure");
          await u.type("[data-bot=wizard-field][data-bot-field=name]", "The General Who Did Not Go Home");
          await u.tap("Next");
          await u.tap("Start the adventure", { result: true });
          await u.expect("[data-bot=vitals]", "The adventure is open and the header shows its state");
        } },
      { id: "first-reveal", goal: "Earn the first reveal and read what it means", budget: { taps: 9, seconds: 60 },
        async run(u) {
          await u.tap("Start an adventure");
          await u.type("[data-bot=wizard-field][data-bot-field=name]", "The General");
          await u.tap("Next");
          await u.tap("Start the adventure");
          await u.tap("Reveal");
          await u.tap("Earn a reveal");
          await u.tap("Roll the reveal", { result: true });
          await u.expect("[data-bot=endgoal-check]", "The reveal shows the roll it made");
        } },
      { id: "first-question", goal: "Ask the Game Master a question", budget: { taps: 8, seconds: 60 },
        async run(u) {
          await u.tap("Start an adventure");
          await u.type("[data-bot=wizard-field][data-bot-field=name]", "The General");
          await u.tap("Next");
          await u.tap("Start the adventure");
          await u.tap("Oracle");
          await u.tap("Ask", { result: true });
          await u.expect("[data-bot=answer]", "An answer appears");
        } },
      { id: "first-scene", goal: "Set up a scene and test it", budget: { taps: 9, seconds: 60 },
        async run(u) {
          await u.tap("Start an adventure");
          await u.type("[data-bot=wizard-field][data-bot-field=name]", "The General");
          await u.tap("Next");
          await u.tap("Start the adventure");
          await u.tap("Reveal");
          await u.tap("Scene");
          await u.type("[data-bot=expectation]", "The PC reaches the stronghold.");
          await u.tap("Test the scene", { result: true });
          await u.expect("[data-bot=scene]", "The scene opens with its test");
        } },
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
    strangerGoals: ["Start an adventure and earn the first reveal", "Ask the Game Master something and read the answer"],
  },

  /* The AI player's driver: what a player can see, in words. */
  drive: {
    route: "() => (location.hash || '#/dossier').slice(1)",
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
