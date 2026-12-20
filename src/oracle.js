// oracle.js — One-Page Mythic: Ask The Game Master, Random Events and Discover Meaning.
// The engine and its two screens. Dice come from core; every roll is logged once and
// rendered from what was stored (§5.1).

import { el, add, d100 as rollD100, die, uid, now, formatTime, formatDate, truncate } from "./core.js";
import {
  explain, actionBar, sectionTitle, citeLink, diePill, emptyState, showToast, checkRow,
  inlineRow
} from "./ui.js";
import {
  askResult, defaultOdds, oddsRow, fateChart, fateBands, chartFor, chartVariants,
  variantEquivalence, meaningWord, meaningTables,
  meaningTable, askProcedure, randomEventRule, mythicGuidance, mythicSource,
  elementsSource, eventFocus, eventFocusTable, chartChaos, chaosMode as chaosModeRule,
  checkResult, fateCheck, resolution as resolutionRule, RESOLUTIONS, checkChaosModifier
} from "./rules.js";
import { chaos as chaosOf, chaosMode as chaosModeOf, resolutionMode, focusThread,
  trackComplete } from "./derived.js";

/** The focus thread while its track still protects it, or null. */
function armouredFocusThread() {
  const adv = store.active();
  if (!adv || trackComplete(adv)) return null;
  return focusThread(adv);
}
import * as store from "./store.js";
import { Settings } from "./settings.js";
import { refresh, go } from "./router.js";

// ------------------------------------------------------------------ engine
/**
 * Ask The Game Master. Rolls one d100 against the chosen odds row; a double-digit
 * result also fires a Random Event, which does not overturn the answer (OPM).
 */
export function ask({ question = "", odds = defaultOdds(), expectation = "", forMechanic = false } = {}) {
  const adv = store.active();
  const mode = chaosModeOf(adv);
  const how = resolutionMode(adv);

  let result;
  let dice;
  if (how === "check") {
    const pair = [die(fateCheck().dice.sides), die(fateCheck().dice.sides)];
    result = checkResult(odds, pair, chaosOf(adv), { mode, forMechanic });
    dice = pair.map((value) => ({ die: "d10", value, table: `Fate Check - ${result.odds.label} at chaos ${result.chaos}` }));
  } else {
    const level = chartChaos(chaosOf(adv), { forMechanic });
    const roll = rollD100();
    result = askResult(odds, roll, level, mode);
    dice = [{ die: "d100", value: roll, table: `${result.bands.chart.name} - ${result.odds.label} at chaos ${level}` }];
  }
  const level = result.chaos;
  const event = result.double ? rollEvent() : null;
  if (event) {
    if (event.focus.roll) dice.push({ die: "d100", value: event.focus.roll, table: "Random Event Focus" });
    for (const word of event.words) dice.push({ die: "d100", value: word.roll, table: word.table });
  }

  store.pushLog({
    adventureId: adv ? adv.id : null,
    kind: "ask",
    question: String(question || "").trim(),
    dice,
    summary: `${result.odds.label} at chaos ${level}: ${result.answer.label}${event ? ` · random event: ${event.focus.label} - ${event.words.map((w) => w.word).join(", ")}` : ""}`,
    outcome: result.answer.label
  });
  if (adv) {
    store.record(adv.id, "ask",
      `Asked${question ? ` "${String(question).trim()}"` : ""} at ${result.odds.label}, chaos ${level}: ${result.answer.label} (${result.dice ? `2d10 total ${result.total}` : result.roll})${event ? `, and a random event - ${event.focus.label}: ${event.words.map((w) => w.word).join(", ")}` : ""}.`);
  }
  return { ...result, question: String(question || "").trim(), expectation, event, forMechanic, mode, how, id: uid("ask"), at: now() };
}

/** One word from one meaning table. Nothing rolls a second on your behalf (ruling A15). */
export function discover(tableId = "action", { logAs = "meaning", question = "" } = {}) {
  const roll = rollD100();
  const word = meaningWord(tableId, roll);
  const adv = store.active();
  store.pushLog({
    adventureId: adv ? adv.id : null,
    kind: logAs,
    question: String(question || "").trim(),
    dice: [{ die: "d100", value: roll, table: word.table }],
    summary: word.word,
    outcome: `${word.table}: ${word.word}`
  });
  return word;
}

/**
 * A random event: roll the Event Focus, then its meaning on the two Action tables
 * (GME2e). The focus may point at the Threads or Characters list - the app offers that
 * pick rather than making it for you, because which entry fits is a reading.
 */
export function rollEvent({ focusKey = null } = {}) {
  const focus = focusKey
    ? { ...eventFocusTable().rows.find((r) => r.key === focusKey), roll: null, automatic: true }
    : eventFocus(rollD100());
  const words = [meaningWord("action-1", rollD100()), meaningWord("action-2", rollD100())];
  return { focus, words };
}

/** Ask the pivot question for the Arc screen, and record the answer where the gate reads it. */
export function askPivot(adv) {
  const result = ask({ question: "Does the villain enact a Pivot Plan?", odds: lastPivotOdds });
  store.setFateAnswer(adv.id, result.answer.key);
  return result;
}
let lastPivotOdds = defaultOdds();
export function setPivotOdds(key) { lastPivotOdds = key; return lastPivotOdds; }
export function pivotOdds() { return lastPivotOdds; }

// ------------------------------------------------------------------ ask screen
let draft = { question: "", odds: defaultOdds(), forMechanic: false };
let lastAsk = null;                 // rendered from what was rolled; never re-rolled

export function renderAsk() {
  const content = el("div", {});
  add(content, el("h1", { text: "Ask the Game Master" }),
    explain("A Yes/No question, your honest read of the odds, and one d100 against the Mythic chart. Yes and No follow the expectation you had when you asked; the Exceptional results go past it. A double-digit roll also throws a random event into the same moment, which the app rolls a word for."));

  if (!Settings.mythicOracle()) {
    add(content, oracleOffCard());
    return { content };
  }

  const field = el("input", { type: "text", placeholder: "Is the mine still guarded?", "aria-label": "Your question" });
  field.value = draft.question;
  field.addEventListener("input", () => { draft.question = field.value; });
  const label = el("label", { class: "field" });
  add(label, el("span", { class: "field-label", text: "Your question" }), field);
  add(content, label);

  const oddsWrap = el("div", { class: "field" });
  add(oddsWrap, el("span", { class: "field-label", text: "Odds of a Yes" }));
  const chips = el("div", { class: "chip-row odds-row" });
  for (const row of fateChart().rows) {
    add(chips, el("button", {
      class: `chip ${draft.odds === row.key ? "on" : ""}`, type: "button",
      "data-bot": "odds", "data-bot-odds": row.key,
      "aria-pressed": draft.odds === row.key ? "true" : "false",
      onclick: () => { draft.odds = row.key; refresh(); }
    }, row.label));
  }
  add(oddsWrap, chips);
  add(content, oddsWrap);

  const odds = oddsRow(draft.odds);
  const mode = chaosModeOf(store.active());
  const how = resolutionMode(store.active());
  const level = how === "check"
    ? (draft.forMechanic ? 5 : chaosOf(store.active()))
    : chartChaos(chaosOf(store.active()), { forMechanic: draft.forMechanic });
  const chartMode = draft.forMechanic ? "standard" : mode;
  add(content, resolutionRow(how), mechanicRow(mode, level),
    how === "check" ? checkCard(odds, level, mode, draft.forMechanic) : oddsCard(odds, level, chartMode),
    procedureCard());

  if (lastAsk) add(content, sectionTitle("The answer"), askCard(lastAsk));
  add(content, guidanceNote(mythicGuidance("odds"), "ask-odds"), guidanceNote(mythicGuidance("expectations"), "ask-odds"), focusTableCard());
  add(content, recentAsks());

  const action = actionBar({
    bot: "ask-go",
    label: "Ask",
    context: `${odds.label} · chaos ${level} · Yes on 1-${fateBands(odds.key, level, chartMode).yes[1]}`,
    onClick: () => {
      lastAsk = ask({ question: draft.question, odds: draft.odds, forMechanic: draft.forMechanic });
      refresh();
      showToast(`${lastAsk.answer.label}${lastAsk.double ? " — and a random event" : ""}.`);
    }
  });
  return { content, action };
}

/**
 * "Treat the Chaos Factor as a value of 5 for these Questions, regardless of what the
 * actual Chaos Factor value is right now" (GME2e). A control, so the rule can fire.
 */
function mechanicRow(mode, level) {
  const wrap = el("div", { class: "field" });
  add(wrap, checkRow({
    bot: "mechanic",
    label: "This question stands in for a game rule",
    hint: "Read at chaos 5 whatever the adventure's chaos is, so a to-hit roll is not skewed by the story's tension.",
    checked: draft.forMechanic,
    onChange: (v) => { draft.forMechanic = v; refresh(); }
  }));
  const variant = chaosModeRule(mode);
  if (mode !== "standard") {
    add(wrap, el("p", { class: "block-note", text: `${variant.label}: ${variant.text}` }));
  }
  if (draft.forMechanic) {
    add(wrap, el("p", { class: "block-note", text: `Reading the chart at chaos ${level}.` }));
  }
  return wrap;
}

function resolutionRow(how) {
  const wrap = el("div", { class: "field" });
  add(wrap, el("span", { class: "field-label", text: "How questions are answered" }));
  const chips = el("div", { class: "chip-row" });
  for (const option of RESOLUTIONS) {
    add(chips, el("button", {
      class: `chip ${how === option.key ? "on" : ""}`, type: "button",
      "data-bot": "resolution", "data-bot-resolution": option.key,
      "aria-pressed": how === option.key ? "true" : "false",
      onclick: () => {
        // The resolution is a setting on an adventure, so there has to be one. The control
        // stays enabled and refuses out loud rather than sitting disabled behind a tooltip
        // a phone never shows (§6.4, F37). Found by the explore bot, which reached the Ask
        // screen before making an adventure and crashed on store.active() being null.
        const adv = store.active();
        if (!adv) { showToast("Start an adventure first - the Fate Chart or the Fate Check is a setting on the adventure.", "warn"); return; }
        store.setResolution(adv.id, option.key);
        refresh();
        showToast(`${option.label}.`);
      }
    }, option.label));
  }
  add(wrap, chips, el("small", { class: "field-hint", text: `${resolutionRule(how).text} The two are alternatives; the book uses one or the other.` }));
  return wrap;
}

/** What a Fate Check needs, before it is rolled. */
function checkCard(odds, level, mode, forMechanic) {
  const check = fateCheck();
  const oddsMod = check.oddsModifiers[odds.key];
  const chaosMod = checkChaosModifier(level, forMechanic ? "standard" : mode);
  const box = el("div", { class: "card" });
  add(box, el("h2", { class: "card-title" }, `${odds.label} at chaos ${level}`, citeLink("fate-check", "rule")));
  add(box, inlineRow("Dice", "2d10, added"));
  add(box, inlineRow("Odds", oddsMod >= 0 ? `+${oddsMod}` : String(oddsMod)));
  const variant = chaosModeRule(forMechanic ? "standard" : mode);
  // a variant reads chaos in bands, so name the band the modifier came from
  const bands = variant.key === "mid-chaos" ? check.midChaosBands : variant.key === "low-chaos" ? check.lowChaosBands : null;
  const band = bands ? bands.find((b) => level >= b.min && level <= b.max) : null;
  add(box, inlineRow(variant.key === "standard" ? "Chaos" : `Chaos (${variant.label}${band ? `, ${band.min === band.max ? band.min : `${band.min}-${band.max}`}` : ""})`,
    chaosMod >= 0 ? `+${chaosMod}` : String(chaosMod)));
  const need = 11 - oddsMod - chaosMod;
  add(box, inlineRow("Yes needs", `${need} or more on the dice`));
  add(box, el("p", { class: "block-note", text: `${check.answers.find((a) => a.key === "exceptional-yes").atLeast} or more is an Exceptional Yes, ${check.answers.find((a) => a.key === "exceptional-no").atMost} or less an Exceptional No. ${check.randomEvent.text} ${check.randomEvent.note}` }));
  return box;
}

function oddsCard(odds, level, mode = "standard") {
  const bands = fateBands(odds.key, level, mode);
  const box = el("div", { class: "card" });
  add(box, el("h2", { class: "card-title" }, `${odds.label} at chaos ${bands.chaos}`, citeLink("fate-chart", "rule")));
  if (bands.column) {
    add(box, el("p", { class: "block-note", text: `Read on the ${bands.chart.name}, whose column ${bands.column.label} covers chaos ${bands.chaos}.` }));
  }
  for (const [name, range] of [
    ["Exceptional Yes", bands.exYes], ["Yes", bands.yes], ["No", bands.no], ["Exceptional No", bands.exNo]
  ]) {
    const row = el("div", { class: "band-row" });
    add(row,
      el("span", { class: "band-name", text: name }),
      range
        ? el("span", { class: `band-bar band-${name.toLowerCase().replace(/ /g, "-")}`, style: `width:${range[1] - range[0] + 1}%` })
        : el("span", { class: "band-none", text: "cannot happen" }),
      range ? el("span", { class: "band-range", text: `${range[0]}-${range[1]}` }) : null);
    add(box, row);
  }
  add(box, el("p", { class: "block-note", text: `A Yes of either kind on 1-${bands.yes[1]}: ${bands.yes[1]}%. The Chaos Factor moves these bands - that is what it is for.` }));
  return box;
}

/**
 * The four charts side by side, on the Rules tab: how wide each one lets chaos swing a
 * 50/50 question. It is the clearest statement of what choosing a variant actually buys.
 */
export function chartsCard() {
  const box = el("details", { class: "card fold" });
  add(box, el("summary", { text: "The four Fate Charts" }),
    el("p", { text: "Each variant chart groups the nine Chaos Factors into fewer columns, which is how it narrows chaos's pull. A 50/50 question, at its quietest and its wildest:" }));
  const table = el("div", { class: "table-scroll" });
  const rows = el("table", { class: "data-table" });
  add(rows, el("thead", {}, el("tr", {},
    el("th", { text: "Chart" }), el("th", { text: "Columns" }),
    el("th", { text: "Yes at chaos 1" }), el("th", { text: "Yes at chaos 9" }))));
  const body = el("tbody", {});
  const charts = [{ key: "standard", name: chartFor("standard").name, columns: 9 },
    ...chartVariants().map((v) => ({ key: v.key, name: v.name, columns: v.columns.length }))];
  for (const chart of charts) {
    const low = fateBands("50-50", 1, chart.key).yes[1];
    const high = fateBands("50-50", 9, chart.key).yes[1];
    add(body, el("tr", {},
      el("td", { text: chart.name }), el("td", { text: String(chart.columns) }),
      el("td", { text: `1-${low}` }), el("td", { text: `1-${high}` })));
  }
  add(rows, body);
  add(table, rows);
  const equivalence = variantEquivalence();
  const named = Object.entries(equivalence)
    .map(([key, cols]) => `${chartFor(key).name}: columns ${cols.join(", ")}`).join("; ");
  add(box, table, el("p", { class: "block-note", text: `Every variant column turns out to be a column of the standard chart, copied whole - ${named}. The app reads each chart's own printed cells; that equivalence is a cross-check the test suite makes, which is how 117 transcribed cells check each other.` }));
  return box;
}

function askCard(result) {
  // Every number the referee needs to work the answer out for itself: the dice, the odds
  // row, the Chaos Factor, which chart or ladder was read, and what the app concluded.
  const box = el("article", {
    class: `card ask-card ${result.answer.yes ? "yes" : "no"}${result.answer.exceptional ? " exceptional" : ""}`,
    "data-bot": "answer",
    "data-bot-answer": result.answer.key,
    "data-bot-odds": result.odds.key,
    "data-bot-chaos": String(result.chaos),
    "data-bot-how": result.how,
    "data-bot-mode": result.forMechanic ? "standard" : result.mode,
    "data-bot-mechanic": result.forMechanic ? "yes" : "no",
    "data-bot-roll": result.dice ? "" : String(result.roll),
    "data-bot-dice": result.dice ? result.dice.join(",") : "",
    "data-bot-oddsmod": result.dice ? String(result.oddsMod) : "",
    "data-bot-chaosmod": result.dice ? String(result.chaosMod) : "",
    "data-bot-total": result.dice ? String(result.total) : "",
    "data-bot-chart": result.bands && result.bands.chart ? result.bands.chart.name : "",
    "data-bot-event": result.event ? "yes" : "no",
    "data-bot-double": result.double ? "yes" : "no"
  });
  add(box,
    el("header", { class: "phase-head" },
      el("h3", { class: "phase-title", text: result.answer.label }),
      el("span", { class: "phase-date", text: formatTime(result.at) })));
  if (result.question) add(box, el("p", { class: "ask-question", text: `"${result.question}"` }));
  const dice = el("div", { class: "dice-row" });
  if (result.dice) {
    for (const value of result.dice) add(dice, diePill({ die: "d10", value, table: "Fate Check" }));
    add(dice, el("span", { class: "arith", text: `${result.dice[0]} + ${result.dice[1]} ${result.oddsMod >= 0 ? "+" : ""}${result.oddsMod} ${result.chaosMod >= 0 ? "+" : ""}${result.chaosMod} = ${result.total}` }));
  } else {
    add(dice, diePill({ die: "d100", value: result.roll, table: `Fate Chart - ${result.odds.label}` }));
  }
  add(dice, el("span", { class: "arith", text: `${result.odds.label} at chaos ${result.chaos}` }));
  add(box, dice, el("p", { class: "block-text", text: result.answer.text }));

  if (!result.answer.yes) {
    add(box, el("p", { class: "block-note" },
      "Cannot see how a No plays out? ", el("a", { class: "cite", href: "#/meaning" }, "Discover Meaning"), " rather than rolling again."));
  }
  if (result.event) add(box, eventBlock(result.event));
  return box;
}

export function eventBlock(event) {
  const box = el("div", { class: "block event-block" });
  add(box, el("h4", { class: "block-title" }, "Random event", citeLink("random-events", "rule")));

  const focusRow = el("div", { class: "dice-row" });
  add(focusRow,
    event.focus.roll
      ? diePill({ die: "d100", value: event.focus.roll, table: "Random Event Focus" })
      : el("span", { class: "band-none", text: "automatic focus" }),
    el("span", { class: "focus-label", text: event.focus.label }));
  add(box, focusRow, el("p", { class: "block-note", text: event.focus.reason }));

  const wordRow = el("div", { class: "dice-row" });
  for (const word of event.words) {
    add(wordRow, diePill({ die: "d100", value: word.roll, table: word.table }));
    const pill = el("span", { class: "keyword", title: word.table });
    add(pill, el("span", { class: "keyword-word", text: word.word }));
    add(wordRow, pill);
  }
  add(box, wordRow, el("p", { class: "block-note", text: randomEventRule().note }));

  if (event.focus.list) {
    add(box, el("p", { class: "block-note" },
      `This focus points at the ${event.focus.list} list. `,
      el("a", { class: "cite", href: "#/lists" }, "Roll for an entry there"), "."));
  }
  // Plot armour reaches this far: a Close A Thread event cannot close the focus thread
  // while its track is unfinished. The event still plays out - it just does not land.
  if (event.focus.key === "close-thread" && armouredFocusThread()) {
    add(box, el("p", { class: "block-note warn" },
      el("strong", { text: "Plot armour. " }),
      `The focus thread "${truncate(armouredFocusThread().text, 40)}" cannot close until its track is full. If this event invokes that thread, play it out with the extra context that it does not actually close - it may look as though it will, and then it does not.`));
  }
  add(box, el("button", {
    class: "btn btn-quiet", type: "button",
    onclick: () => { go("#/meaning"); showToast("Roll another word to sharpen it."); }
  }, "Add another word"));
  return box;
}

/**
 * The Event Focus table, with the book's own note on when each focus is the one you would
 * choose if you were choosing rather than rolling.
 */
function focusTableCard() {
  const table = eventFocusTable();
  const box = el("details", { class: "card fold" });
  add(box, el("summary", { text: "The Random Event Focus table" }),
    el("p", { class: "block-note", text: "A double on the ask rolls this, then two Action words. The reasons are the book's own: they say when a focus is the one you would pick if you were picking." }));
  const list = el("dl", { class: "focus-list" });
  for (const row of table.rows) {
    add(list,
      el("dt", {}, el("span", { class: "band-range", text: `${row.min}-${row.max}` }), " ", row.label,
        row.list ? el("span", { class: "phase-open-leads", text: row.list }) : null),
      el("dd", { text: row.reason }));
  }
  add(box, list, el("p", { class: "source-cite", text: table.cite }));
  return box;
}

function recentAsks() {
  const adv = store.active();
  const rows = store.rollLog({ kind: "ask" }).filter((r) => !adv || r.adventureId === adv.id).slice(0, 8);
  if (!rows.length) return null;
  const box = el("details", { class: "card fold" });
  add(box, el("summary", { text: `Recent questions (${rows.length})` }));
  const list = el("ol", { class: "log-list" });
  for (const row of rows) {
    const item = el("li", { class: "log-row" });
    add(item,
      el("div", { class: "log-head" },
        el("span", { class: "log-outcome", text: row.outcome }),
        el("span", { class: "log-time", text: `${formatDate(row.ts)} ${formatTime(row.ts)}` })),
      row.question ? el("p", { class: "log-summary", text: `"${row.question}"` }) : null,
      el("p", { class: "log-summary", text: row.summary }));
    add(list, item);
  }
  add(box, list);
  return box;
}

// ------------------------------------------------------------------ meaning screen
let reading = { tableId: "meaning-action", words: [] };

export function renderMeaning() {
  const content = el("div", {});
  add(content, el("h1", { text: "Discover Meaning" }),
    explain("Detail without a question. Roll for an Action word when you want to know what something is doing, or a Description word when you want to know what it is like, and read it against what is happening. One word is often enough; when it is not, roll another and read them together."));

  if (!Settings.mythicOracle()) {
    add(content, oracleOffCard());
    return { content };
  }

  const current = meaningTable(reading.tableId);
  const wrap = el("div", { class: "field" });
  add(wrap, el("span", { class: "field-label", text: "Which table" }));
  for (const group of ["Discover Meaning", "Elements"]) {
    const tables = meaningTables().filter((t) => t.group === group);
    if (!tables.length) continue;
    add(wrap, el("p", { class: "group-title", text: group }));
    const chips = el("div", { class: "chip-row" });
    for (const table of tables) {
      add(chips, el("button", {
        class: `chip ${reading.tableId === table.id ? "on" : ""}`, type: "button",
        "aria-pressed": reading.tableId === table.id ? "true" : "false",
        onclick: () => { reading.tableId = table.id; refresh(); }
      }, table.short));
    }
    add(wrap, chips);
  }
  add(wrap, el("small", { class: "field-hint", text: `${current.use} ${current.cite}` }));
  add(content, wrap);

  if (reading.words.length) {
    const box = el("div", { class: "card reading-card" });
    add(box, el("h2", { class: "card-title" }, "This reading", citeLink("discover-meaning", "rule")));
    const dice = el("div", { class: "dice-row" });
    for (const word of reading.words) {
      const pill = el("span", { class: "keyword", title: `${word.table} ${word.roll}` });
      add(pill, el("span", { class: "keyword-word", text: word.word }), el("span", { class: "keyword-roll", text: String(word.roll) }));
      add(dice, pill);
    }
    add(box, dice,
      el("p", { class: "block-note", text: reading.words.length === 1
        ? "One word. If it is enough, stop here."
        : `${reading.words.length} words, read together.` }),
      el("button", {
        class: "btn btn-quiet", type: "button",
        onclick: () => { reading.words = []; refresh(); showToast("Reading cleared."); }
      }, "Start a new reading"));
    add(content, box);
  } else {
    add(content, emptyState("Nothing rolled yet. Pick a column and roll a word."));
  }

  add(content, guidanceNote(mythicGuidance("moreWords"), "discover-meaning"),
    guidanceNote(mythicGuidance("noMeaning"), "ask-answers"),
    el("p", { class: "block-note" }, "The Elements tables come from ", elementsSource().section, ", ", elementsSource().title, ". ", citeLink("elements-tables", "what they are for")));

  const action = actionBar({
    label: reading.words.length ? "Roll another word" : "Roll a word",
    context: current.short,
    onClick: () => {
      reading.words.push(discover(reading.tableId));
      refresh();
    }
  });
  return { content, action };
}

function oracleOffCard() {
  const box = el("div", { class: "card" });
  add(box, el("h2", { class: "card-title", text: "The oracle is switched off" }),
    el("p", { class: "block-note", text: "You have turned off Ask The Game Master, Random Events and Discover Meaning - the app will not roll them. Turn it back on here if you want them." }),
    el("button", {
      class: "btn btn-primary", type: "button",
      onclick: () => { Settings.set("mythicOracle", true); refresh(); showToast("Oracle on."); }
    }, "Turn the oracle on"));
  return box;
}

function guidanceNote(g, entryId) {
  if (!g || !Settings.showGuidance()) return null;
  const note = el("details", { class: "guidance" });
  add(note, el("summary", { text: g.title }), el("p", { text: g.text }),
    el("p", { class: "block-note" }, citeLink(entryId, "in the rules library"), el("span", { class: "source-cite", text: g.cite })));
  return note;
}

function procedureCard() {
  const box = el("details", { class: "card fold" });
  add(box, el("summary", { text: "How to ask" }));
  const list = el("ol", { class: "summary-list" });
  for (const step of askProcedure().steps) {
    add(list, el("li", {}, el("strong", { text: `${step.title}. ` }), step.text));
  }
  add(box, list, el("p", { class: "source-cite", text: mythicSource().cite }));
  return box;
}
