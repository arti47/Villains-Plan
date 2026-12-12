/* bots/adapters/schemer/referee.js — the rules, worked out independently of the app.
 *
 * Every number here is transcribed from the sources (docs/rules/*.md and
 * docs/villains-plan.md), NOT imported from data*.js or src/rules.js. That is the whole
 * point: if the referee read the app's own tables it would only ever agree with itself.
 * A disagreement between this file and the app is a finding either way — a typo in a
 * transcribed table is exactly the kind of silent error this app's own audit worries
 * about most (CLAUDE.md, "a wrong modifier … nothing in play would ever look wrong").
 *
 * Each exported check takes the readings a bot took off the screen and returns a list of
 * findings — empty when the app and the rules agree. The caller reports them through
 * ctx.verify(bot, ruleId, findings) so the run's coverage says which rules really ran.
 */

const num = (v) => (v === undefined || v === null || v === "" ? null : Number(v));
const bad = (message, detail) => [{ type: "rules", message, detail }];

// ---------------------------------------------------------------- the Fate Chart
/* The chart is one ladder of thirteen rungs read at an offset set by the odds and the
 * Chaos Factor (docs/rules/oracle.md). Each rung is [exceptionalYes, yes, exceptionalNo];
 * null is the chart's "x" — that result cannot happen at those odds and that chaos. */
const LADDER = [
  [null, 1, 81], [1, 5, 82], [2, 10, 83], [3, 15, 84], [5, 25, 86], [7, 35, 88],
  [10, 50, 91], [13, 65, 94], [15, 75, 96], [17, 85, 98], [18, 90, 99],
  [19, 95, 100], [20, 99, null],
];
const OFFSET = {
  certain: 5, "nearly-certain": 4, "very-likely": 3, likely: 2, "50-50": 1,
  unlikely: 0, "very-unlikely": -1, "nearly-impossible": -2, impossible: -3,
};
/* A chaos variant reads its own printed chart, whose columns group the nine Chaos Factors.
 * Every variant column is a column of the standard chart copied whole (ruling A36), so a
 * variant is "read the standard chart at this Chaos Factor instead". */
const VARIANT = {
  "mid-chaos": [[1, 1, 3], [2, 3, 4], [4, 6, 5], [7, 8, 6], [9, 9, 7]],
  "low-chaos": [[1, 2, 4], [3, 7, 5], [8, 9, 6]],
  "no-chaos": [[1, 9, 5]],
};

/** The Chaos Factor the chart is actually read at, once the mode's bands are applied. */
function readAt(chaos, mode) {
  const bands = VARIANT[mode];
  if (!bands) return chaos;
  const band = bands.find((b) => chaos >= b[0] && chaos <= b[1]);
  return band ? band[2] : chaos;
}

/** The answer the Fate Chart gives for this roll, from the ladder. */
function chartAnswer(oddsKey, chaos, roll, mode) {
  const offset = OFFSET[oddsKey];
  if (offset === undefined) return null;
  const i = Math.min(LADDER.length - 1, Math.max(0, readAt(chaos, mode) + offset));
  const [exYes, yes, exNo] = LADDER[i];
  if (exYes !== null && roll <= exYes) return "exceptional-yes";
  if (roll <= yes) return "yes";
  if (exNo !== null && roll >= exNo) return "exceptional-no";
  return "no";
}

// ---------------------------------------------------------------- the Fate Check
/* 2d10 added, plus a modifier for the odds and one for the Chaos Factor. The printed
 * answer table gives ranges for an unmodified 2d10, so the app reads it as thresholds
 * (ruling A34) — 18 or more, 11 or more, 4 or less. */
const CHECK_ODDS = {
  certain: 5, "nearly-certain": 4, "very-likely": 2, likely: 1, "50-50": 0,
  unlikely: -1, "very-unlikely": -2, "nearly-impossible": -4, impossible: -5,
};
const CHECK_CHAOS = {
  standard: { 9: 5, 8: 4, 7: 2, 6: 1, 5: 0, 4: -1, 3: -2, 2: -4, 1: -5 },
  "mid-chaos": { 9: 2, 8: 1, 7: 1, 6: 0, 5: 0, 4: 0, 3: -1, 2: -1, 1: -2 },
  "low-chaos": { 9: 1, 8: 1, 7: 0, 6: 0, 5: 0, 4: 0, 3: 0, 2: -1, 1: -1 },
  "no-chaos": { 9: 0, 8: 0, 7: 0, 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  "random-chaos": { 9: 5, 8: 4, 7: 2, 6: 1, 5: 0, 4: -1, 3: -2, 2: -4, 1: -5 },
};
function checkAnswer(total) {
  if (total >= 18) return "exceptional-yes";
  if (total >= 11) return "yes";
  if (total <= 4) return "exceptional-no";
  return "no";
}

/**
 * An answer card: the app's answer against the rules, whichever resolution was used, and
 * the random-event rule that goes with it.
 *   chart — a double-digit d100 (11, 22 … 99) fires an event; a flat 100 does not (A12).
 *   check — both dice the same AND at or under the Chaos Factor; so a double 10 never
 *           fires one, because chaos stops at 9.
 */
function answer(r) {
  const out = [];
  const chaos = num(r.chaos);
  const mode = r.mechanic === "yes" ? "standard" : (r.mode || "standard");
  if (r.how === "check") {
    const dice = String(r.dice || "").split(",").map(Number).filter((n) => !Number.isNaN(n));
    if (dice.length !== 2) return bad(`A Fate Check showed ${dice.length} dice, not 2`);
    const oddsMod = CHECK_ODDS[r.odds];
    const chaosMod = (CHECK_CHAOS[mode] || CHECK_CHAOS.standard)[chaos];
    if (oddsMod === undefined || chaosMod === undefined) return bad(`Unknown odds "${r.odds}" or chaos ${chaos} on a Fate Check`);
    const total = dice[0] + dice[1] + oddsMod + chaosMod;
    if (total !== num(r.total)) {
      out.push(...bad(`Fate Check total: ${dice[0]}+${dice[1]} ${oddsMod >= 0 ? "+" : ""}${oddsMod} (odds) ${chaosMod >= 0 ? "+" : ""}${chaosMod} (chaos) = ${total}, the app shows ${r.total}`,
        `${r.odds} at chaos ${chaos}, ${mode}`));
    }
    const want = checkAnswer(num(r.total));
    if (want !== r.answer) out.push(...bad(`A Fate Check total of ${r.total} is ${want}, the app says ${r.answer}`, "18+ Exceptional Yes · 11+ Yes · 4 or less Exceptional No"));
    const wantEvent = dice[0] === dice[1] && dice[0] <= chaos;
    if (wantEvent !== (r.event === "yes")) {
      out.push(...bad(`A Fate Check of ${dice.join(" and ")} at chaos ${chaos} ${wantEvent ? "should fire" : "should not fire"} a random event; the app ${r.event === "yes" ? "fired" : "did not fire"} one`,
        "Both dice the same, at or under the Chaos Factor"));
    }
    return out;
  }
  const roll = num(r.roll);
  if (roll === null) return bad("An answer card showed neither a d100 nor a dice pair");
  const want = chartAnswer(r.odds, chaos, roll, mode);
  if (want === null) return bad(`Unknown odds row "${r.odds}" on the Fate Chart`);
  if (want !== r.answer) {
    out.push(...bad(`${roll} at ${r.odds}, chaos ${chaos}${mode === "standard" ? "" : ` (${mode})`} is ${want}; the app says ${r.answer}`,
      `read at chaos ${readAt(chaos, mode)} on the ladder`));
  }
  const wantEvent = roll % 11 === 0 && roll >= 11 && roll <= 99;
  if (wantEvent !== (r.event === "yes")) {
    out.push(...bad(`A d100 of ${roll} ${wantEvent ? "should fire" : "should not fire"} a random event; the app ${r.event === "yes" ? "fired" : "did not fire"} one`,
      "A double-digit roll (11, 22 … 99) fires one; a flat 100 is not a double"));
  }
  return out;
}

/** A question standing in for a game rule is read at chaos 5, whatever the chaos is (A30). */
function mechanicChaos(r) {
  if (r.mechanic !== "yes") return [];
  // The card reports the chaos it was read at; for a mechanic question it must be 5.
  return num(r.chaos) === 5 ? [] : bad(`A question standing in for a game rule was read at chaos ${r.chaos}, not 5`);
}

// ---------------------------------------------------------------- the End Goal Roll
/* d10 + 2 per known phase, against 11 (docs/rules/reveals.md). Only phases count toward
 * the bonus — not the End Goal itself, not a pivot (ruling A2). The first reveal can
 * never fire: 11 is out of a d10's reach with no bonus (A3). */
const THRESHOLD = 11;
const PER_PHASE = 2;

function endGoal(r, phasesBefore) {
  const out = [];
  const d10 = num(r.d10), modifier = num(r.modifier), total = num(r.total);
  if (d10 < 1 || d10 > 10) out.push({ type: "invariant", message: `The End Goal Roll showed a d10 of ${d10}` });
  if (num(r.threshold) !== THRESHOLD) out.push(...bad(`The End Goal threshold is ${THRESHOLD}; the app used ${r.threshold}`));
  if (phasesBefore !== null && modifier !== PER_PHASE * phasesBefore) {
    out.push(...bad(`With ${phasesBefore} phases known the bonus is +${PER_PHASE * phasesBefore}; the app used +${modifier}`, `${PER_PHASE} per known phase`));
  }
  if (d10 + modifier !== total) out.push(...bad(`${d10} + ${modifier} is ${d10 + modifier}; the app shows ${total}`));
  const wantFired = total >= THRESHOLD;
  if (wantFired !== (r.fired === "yes")) {
    out.push(...bad(`A total of ${total} ${wantFired ? "reaches" : "does not reach"} ${THRESHOLD}, so the End Goal ${wantFired ? "should" : "should not"} have been revealed; the app says ${r.fired === "yes" ? "it was" : "it was not"}`));
  }
  // The needed number the app printed, when it printed one
  const needed = r.needed === "" ? null : num(r.needed);
  const wantNeeded = THRESHOLD - modifier > 10 ? null : Math.max(1, THRESHOLD - modifier);
  if (needed !== wantNeeded) out.push(...bad(`With +${modifier} the d10 needs ${wantNeeded === null ? "more than a d10 can give" : `${wantNeeded}+`}; the app shows ${needed === null ? "none" : `${needed}+`}`));
  return out;
}

/* The No Context rows are the top of each Focus table: 81-100 on Villain Plan Focus,
 * 84-100 on End Goal Focus, 96-100 (Surprise Move) on Pivot Plan Focus. They are a
 * result, not a re-roll — the two keywords carry the reveal (ruling A4). */
const NO_CONTEXT_FROM = { "villain-plan-focus": 81, "end-goal-focus": 84, "pivot-plan-focus": 96 };

function noContext(focus) {
  const from = NO_CONTEXT_FROM[focus.table];
  if (from === undefined) return bad(`A Focus roll came from an unknown table "${focus.table}"`);
  const roll = Number(focus.roll);
  const want = roll >= from;
  return want === (focus.nocontext === "yes") ? []
    : bad(`A ${focus.table} roll of ${roll} ${want ? "is" : "is not"} No Context (from ${from}); the app says ${focus.nocontext === "yes" ? "it is" : "it is not"}`);
}

// ---------------------------------------------------------------- the scene test
/* 1d10 against the Chaos Factor: over it the scene runs as expected; at or under it, odd
 * alters and even interrupts (docs/rules/scenes.md). A 10 always clears, because chaos
 * stops at 9. The one exception is a delayed Conclusion's scene, which is not tested. */
function sceneTest(r) {
  if (r.untested === "yes") {
    return r.kind === "expected" ? [] : bad(`An untested scene came out "${r.kind}"; the Progress Track guarantees it begins as expected`);
  }
  const d10 = num(r.d10), chaos = num(r.chaos);
  if (d10 === null) return bad("A tested scene has no d10");
  if (d10 < 1 || d10 > 10) return [{ type: "invariant", message: `The scene test showed a d10 of ${d10}` }];
  const want = d10 > chaos ? "expected" : (d10 % 2 === 1 ? "altered" : "interrupt");
  return want === r.kind ? [] : bad(`A d10 of ${d10} against chaos ${chaos} is "${want}"; the app says "${r.kind}"`,
    "Over the Chaos Factor is expected; at or under, odd alters and even interrupts");
}

// ---------------------------------------------------------------- the Chaos Factor
/* In control drops it by one, out of control raises it by one, held between 1 and 9
 * (docs/rules/scenes.md). Random Chaos rolls a d10 instead: equal or under drops it,
 * over raises it. */
const CHAOS_MIN = 1;
const CHAOS_MAX = 9;

function chaosMove(before, after, control, mode, d10) {
  const clamp = (n) => Math.min(CHAOS_MAX, Math.max(CHAOS_MIN, n));
  let want;
  if (mode === "random-chaos") {
    if (d10 === null || d10 === undefined) return [];   // the roll was not read
    want = clamp(before + (d10 <= before ? -1 : 1));
  } else if (control === "in") want = clamp(before - 1);
  else if (control === "out") want = clamp(before + 1);
  else return [];
  return want === after ? [] : bad(`The Chaos Factor was ${before} and the characters were ${control === "in" ? "in" : "out of"} control, so it should be ${want}; the app shows ${after}`,
    `held between ${CHAOS_MIN} and ${CHAOS_MAX}`);
}

/** The Chaos Factor must never leave 1–9, whatever happens. */
function chaosRange(chaos) {
  return chaos >= CHAOS_MIN && chaos <= CHAOS_MAX
    ? []
    : [{ type: "invariant", message: `The Chaos Factor is ${chaos}, outside ${CHAOS_MIN}–${CHAOS_MAX}` }];
}

// ---------------------------------------------------------------- the two lists
/* Twenty-five lines each, five sections of five. An element may hold at most three lines
 * (docs/rules/scenes.md). The section die is sized to the active sections and 1d10 picks
 * the line, two faces per line. */
const LIST_LINES = 25;
const MAX_ENTRIES = 3;

function listShape(r) {
  const out = [];
  const used = num(r.used), lines = num(r.lines);
  if (lines !== LIST_LINES) out.push(...bad(`A list has ${lines} lines; the book gives ${LIST_LINES}`));
  if (used > lines) out.push({ type: "invariant", message: `A list uses ${used} of ${lines} lines` });
  return out;
}

function listEntries(items) {
  const over = items.filter((i) => num(i.entries) > MAX_ENTRIES || num(i.entries) < 1);
  return over.length
    ? over.map((i) => ({ type: "invariant", message: `"${i.item || i.text}" holds ${i.entries} lines; an element may hold 1 to ${MAX_ENTRIES}` }))
    : [];
}

/** A roll on a list: the line is picked by 1d10, two faces per line, within five lines. */
function listRoll(r) {
  const line = num(r.line), section = num(r.section);
  const out = [];
  if (line < 1 || line > 5) out.push(...bad(`A list roll picked line ${line} of a five-line section`));
  if (section < 1 || section > 5) out.push(...bad(`A list roll picked section ${section} of five`));
  return out;
}

// ---------------------------------------------------------------- the Progress Track
/* A track of 10, 15 or 20 points. Progress is 2 points and a flashpoint is 2 more. The
 * track runs in phases of five, each asking whether a flashpoint happened in it; one that
 * ends without a flashpoint triggers one. Until the track fills the focus thread carries
 * plot armour (docs/rules/scenes.md). */
const TRACK_LENGTHS = [10, 15, 20];
const PHASE_SIZE = 5;
const AWARD = { progress: 2, flashpoint: 2 };

function trackAward(before, after, kind) {
  const points = AWARD[kind];
  if (points === undefined) return [];
  const want = Math.min(before.length, before.points + points);
  return want === after.points ? [] : bad(`${kind} is +${points}: ${before.points} should become ${want}; the app shows ${after.points}`);
}

function trackShape(r) {
  const out = [];
  const points = num(r.points), length = num(r.length);
  if (!TRACK_LENGTHS.includes(length)) out.push(...bad(`A track of ${length} points; the book gives ${TRACK_LENGTHS.join(", ")}`));
  if (points > length) out.push({ type: "invariant", message: `The track shows ${points} of ${length} points` });
  if (points < 0) out.push({ type: "invariant", message: `The track shows ${points} points` });
  // Plot armour holds until the track is full, and only until then.
  const wantArmour = points < length;
  if (wantArmour !== (r.armoured === "yes")) {
    out.push(...bad(`At ${points} of ${length} the focus thread ${wantArmour ? "should" : "should not"} carry plot armour; the app says ${r.armoured === "yes" ? "it does" : "it does not"}`));
  }
  if ((points >= length) !== (r.complete === "yes")) {
    out.push(...bad(`At ${points} of ${length} the track ${points >= length ? "is" : "is not"} complete; the app says otherwise`));
  }
  return out;
}

/* Each phase of five points asks: did a flashpoint happen in it? A phase that is complete
 * without one means the track owes a flashpoint. The reading lists them as "from-to:state". */
function trackPhases(r) {
  const phases = String(r.phases || "").split(" ").filter(Boolean).map((p) => {
    const [range, state] = p.split(":");
    const [from, to] = range.split("-").map(Number);
    return { from, to, state };
  });
  if (!phases.length) return [];
  const out = [];
  const length = num(r.length);
  const wantCount = Math.ceil(length / PHASE_SIZE);
  if (phases.length !== wantCount) out.push(...bad(`A ${length}-point track has ${wantCount} phases of ${PHASE_SIZE}; the app shows ${phases.length}`));
  for (const p of phases) {
    if (p.to - p.from + 1 > PHASE_SIZE) out.push(...bad(`A track phase covers ${p.from}-${p.to}, more than ${PHASE_SIZE} points`));
  }
  const owes = phases.some((p) => p.state === "none");
  if (owes !== (r.owed === "yes")) {
    out.push(...bad(`A completed phase without a flashpoint ${owes ? "owes" : "does not owe"} one; the app says ${r.owed === "yes" ? "it owes one" : "it does not"}`));
  }
  return out;
}

module.exports = {
  answer, mechanicChaos, endGoal, noContext, sceneTest, chaosMove, chaosRange,
  listShape, listEntries, listRoll, trackAward, trackShape, trackPhases,
  // exported for the adapter's own use and for tests
  chartAnswer, checkAnswer, readAt, THRESHOLD, PER_PHASE, CHAOS_MIN, CHAOS_MAX, MAX_ENTRIES, LIST_LINES,
};
