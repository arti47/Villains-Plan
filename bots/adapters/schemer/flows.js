/* bots/adapters/schemer/flows.js — one function per thing a player does, through the
 * screen only: taps, types and reads of data-bot tags. No app module is imported here;
 * if a flow can't do something through the screen, that is a stall and the core says so. */

const ref = require("./referee");

const wait = (ctx, ms = 120) => ctx.page.waitForTimeout(ms);

/** Go to a screen the way a player does: the section pill if it is there, else the tab. */
async function go(ctx, route, tab) {
  if (await ctx.screen.has("pill", { route })) {
    await ctx.screen.tap("pill", { where: { route } });
  } else if (tab && (await ctx.screen.has("tab", { tab }))) {
    await ctx.screen.tap("tab", { where: { tab } });
    if (await ctx.screen.has("pill", { route })) await ctx.screen.tap("pill", { where: { route } });
  } else {
    // No visible way there — the bot would be stuck, so say so rather than fake a jump.
    return false;
  }
  await wait(ctx, 160);
  return true;
}

const vitals = (ctx) => ctx.screen.read("vitals");

/** Dismiss anything modal that is in the way, using only the harmless dismissal. */
async function clearDialogs(ctx) {
  let n = 0;
  while (n < 4 && (await ctx.screen.has("dialog"))) {
    if (!(await ctx.screen.has("modal-action", { role: "dismiss" }))) break;
    await ctx.screen.tap("modal-action", { where: { role: "dismiss" }, timeout: 400 });
    await wait(ctx, 80);
    n += 1;
  }
  return n;
}

// ---------------------------------------------------------------- starting out
/** The new-adventure wizard, as a player walks it: two steps of fields, then start. */
async function newAdventure(ctx, bot, name) {
  if (!(await ctx.screen.has("wizard-field"))) {
    // A first launch lands on an empty dossier whose only offer is "Start an adventure";
    // later there is the adventures list and its own New adventure. Take whichever is there.
    if (await ctx.screen.has("empty-action", { href: "#/new" })) {
      await ctx.screen.tap("empty-action", { where: { href: "#/new" } });
    } else if (await go(ctx, "/adventures", "dossier")) {
      if (await ctx.screen.has("empty-action", { href: "#/new" })) await ctx.screen.tap("empty-action", { where: { href: "#/new" } });
      else if (!(await ctx.need(bot, "new-adventure", null, "Start an adventure:"))) return;
    }
    await wait(ctx, 200);
    if (!(await ctx.need(bot, "wizard-field", null, "The new-adventure wizard:"))) return;
  }
  await ctx.screen.type("wizard-field", name, { where: { field: "name" } });
  await ctx.screen.type("wizard-field", "The Schemer", { where: { field: "villainName" } });
  if (!(await ctx.need(bot, "wizard-next", null, "Next, in the wizard:"))) return;
  await wait(ctx, 160);
  await ctx.screen.type("wizard-field", "A plan is in motion and nobody knows whose.", { where: { field: "known" } });
  if (!(await ctx.need(bot, "wizard-next", null, "Start the adventure:"))) return;
  await wait(ctx, 240);
  bot.mem.adventure = name;
}

// ---------------------------------------------------------------- the reveal engine
/**
 * Earn a reveal, then check the End Goal Roll the app printed against the rules. The
 * bonus is worked out from the phases the header showed BEFORE the reveal, so the
 * referee is not just reading the app's own arithmetic back to itself.
 */
async function earnReveal(ctx, bot) {
  if (!(await go(ctx, "/reveal", "reveal"))) return ctx.find("stall", "No way to reach the Reveal screen", "", bot);
  const before = await vitals(ctx);
  const phasesBefore = before ? Number(before.phases) : null;
  if (!(await ctx.need(bot, "earn-reveal", null, "Earn a reveal:"))) return;
  await wait(ctx, 200);
  // The control asks for an optional "why" note first, then rolls. The note is a
  // Permission, not a requirement, so a bot may leave it blank.
  if (await ctx.screen.has("prompt-field")) {
    await ctx.screen.type("prompt-field", "Followed the quartermaster home.");
    if (!(await ctx.need(bot, "modal-action", { where: { label: "Roll the reveal" } }, "Roll the reveal:"))) return;
    await wait(ctx, 280);
  }
  // The result is shown in a modal; read it there, then close it to see the card.
  await clearDialogs(ctx);
  await wait(ctx, 160);
  // The dossier lists reveals newest first, so read THIS reveal by its own phase id
  // rather than whatever card happens to be last in the DOM.
  const card = (await ctx.screen.all("reveal"))[0];
  if (!card) return ctx.find("stall", "Earned a reveal and no reveal card appeared", "", bot);
  const mine = { phase: card.phase };
  const check = await ctx.screen.read("endgoal-check", mine);
  if (!check) return ctx.find("stall", "Earned a reveal but no End Goal Roll appeared", "", bot);
  await ctx.verify(bot, "end-goal-roll", ref.endGoal(check, phasesBefore));
  await ctx.verify(bot, "end-goal-bonus", ref.endGoal(check, phasesBefore).filter((f) => /bonus/.test(f.message)));

  const focus = await ctx.screen.read("focus", mine);
  if (!focus) return ctx.find("stall", "A reveal appeared with no Focus roll", "", bot);
  await ctx.verify(bot, "focus-tables", focusCheck(focus));
  await ctx.verify(bot, "no-context", ref.noContext(focus));
  // The End Goal Roll comes first, then the Focus roll on the table the check selected.
  const wantTable = check.fired === "yes" ? "end-goal-focus" : "villain-plan-focus";
  if (focus.table !== wantTable && focus.table !== "pivot-plan-focus") {
    await ctx.verify(bot, "reveal-order", [{ type: "rules", message: `The check ${check.fired === "yes" ? "fired" : "held"}, so the Focus should come from ${wantTable}; it came from ${focus.table}` }]);
  } else {
    await ctx.verify(bot, "reveal-order", []);
  }

  const words = await ctx.screen.all("keyword", mine);
  await ctx.verify(bot, "plot-twists", keywordCheck(words));
  const block = await ctx.screen.read("keywords", mine);
  if (block && words.length === 2) {
    const same = words[0].word === words[1].word;
    await ctx.verify(bot, "doubles", same === (block.doubled === "yes") ? []
      : [{ type: "rules", message: `The keywords ${same ? "match" : "differ"} but the app marked them ${block.doubled === "yes" ? "doubled" : "not doubled"}` }]);
  }
  bot.mem.reveals = (bot.mem.reveals || 0) + 1;
  if (check.fired === "yes") bot.mem.endGoal = true;
  return check;
}

/** A Focus roll is a d100 and its row; the No Context rows are a result, not a re-roll. */
function focusCheck(focus) {
  const roll = Number(focus.roll);
  if (!(roll >= 1 && roll <= 100)) return [{ type: "invariant", message: `A Focus roll showed ${focus.roll} on a d100` }];
  if (!focus.label) return [{ type: "rules", message: `A Focus roll of ${roll} produced no row` }];
  return [];
}

/** Two d100 rolls on the hundred-word Plot Twists list; a double is kept, never re-rolled. */
function keywordCheck(words) {
  if (words.length !== 2) return [{ type: "rules", message: `A reveal showed ${words.length} keywords; the rules give two` }];
  const out = [];
  for (const w of words) {
    const roll = Number(w.roll);
    if (!(roll >= 1 && roll <= 100)) out.push({ type: "invariant", message: `A keyword rolled ${w.roll} on a d100` });
    if (!w.word) out.push({ type: "rules", message: `A keyword roll of ${w.roll} produced no word` });
  }
  return out;
}

// ---------------------------------------------------------------- the oracle
/** Switch the adventure between the Fate Chart and the Fate Check. */
async function setResolution(ctx, bot, key) {
  if (!(await go(ctx, "/ask", "oracle"))) return ctx.find("stall", "No way to reach the Ask screen", "", bot);
  if (!(await ctx.need(bot, "resolution", { where: { resolution: key } }, `Switch to the ${key}:`))) return;
  await wait(ctx, 160);
}

/**
 * Ask one question at the given odds and check the answer against the rules.
 * `mechanic` ticks "this question stands in for a game rule", which must be read at
 * chaos 5 whatever the adventure's chaos is.
 */
async function ask(ctx, bot, odds, question, { mechanic = false } = {}) {
  if (!(await go(ctx, "/ask", "oracle"))) return ctx.find("stall", "No way to reach the Ask screen", "", bot);
  if (await ctx.screen.has("mechanic")) await ctx.screen.check("mechanic", mechanic);
  await wait(ctx, 120);
  if (!(await ctx.need(bot, "odds", { where: { odds } }, `Pick the odds "${odds}":`))) return;
  await wait(ctx, 80);
  if (question) await ctx.screen.type("ask-question", question).catch(() => {});
  if (!(await ctx.need(bot, "ask-go", null, "Ask:"))) return;
  await wait(ctx, 260);
  const card = await ctx.screen.read("answer");
  if (!card) return ctx.find("stall", "Asked a question and no answer appeared", "", bot);
  const verdict = ref.answer(card);
  await ctx.verify(bot, card.how === "check" ? "fate-check" : "fate-chart", verdict);
  // A chaos variant reads its own printed chart (or its own modifier ladder on the
  // Check); report that separately so coverage shows the variants really ran.
  if (card.mode && card.mode !== "standard") await ctx.verify(bot, "variant-charts", verdict);
  await ctx.verify(bot, "random-event", verdict.filter((f) => /random event/.test(f.message)));
  if (card.mechanic === "yes") await ctx.verify(bot, "mechanic-chaos-5", ref.mechanicChaos(card));
  bot.mem.asks = (bot.mem.asks || 0) + 1;
  bot.mem.lastAnswer = card.answer;
  return card;
}

// ---------------------------------------------------------------- the scene loop
async function setChaosMode(ctx, bot, key) {
  if (!(await go(ctx, "/scene", "reveal"))) return ctx.find("stall", "No way to reach the Scene screen", "", bot);
  if (!(await ctx.need(bot, "chaos-mode", { where: { chaosmode: key } }, `Switch chaos to ${key}:`))) return;
  await wait(ctx, 160);
}

/** Write an expectation, test it against the Chaos Factor, and check the outcome. */
async function testScene(ctx, bot, expectation) {
  if (!(await go(ctx, "/scene", "reveal"))) return ctx.find("stall", "No way to reach the Scene screen", "", bot);
  if (await ctx.screen.has("scene")) return ctx.screen.read("scene");   // one is already running
  await ctx.screen.type("expectation", expectation).catch(() => {});
  if (!(await ctx.need(bot, "test-scene", null, "Test the scene:"))) return;
  await wait(ctx, 260);
  const scene = await ctx.screen.read("scene");
  if (!scene) return ctx.find("stall", "Tested a scene and none opened", "", bot);
  await ctx.verify(bot, "scene-test", ref.sceneTest(scene));
  bot.mem.scenes = (bot.mem.scenes || 0) + 1;
  return scene;
}

/** End the scene through bookkeeping, and check how the Chaos Factor moved. */
async function endScene(ctx, bot, control) {
  if (!(await go(ctx, "/scene", "reveal"))) return;
  if (!(await ctx.screen.has("scene"))) return;
  const chaosBefore = Number((await ctx.screen.read("chaos")).level);
  const mode = (await ctx.screen.read("chaos")).mode;
  if (!(await ctx.need(bot, "end-scene", null, "End the scene:"))) return;
  await wait(ctx, 200);
  // Bookkeeping asks whether the characters were in control — unless Random Chaos rolls.
  const label = mode === "random-chaos" ? "Roll for the Chaos Factor" : (control === "in" ? "In control" : "Out of control");
  const picked = await ctx.screen.all("modal-action");
  const match = picked.find((a) => a.label === label) || picked.find((a) => /control|Roll for/.test(a.label));
  if (!match) { await clearDialogs(ctx); return ctx.find("stall", `Bookkeeping offered no way to end the scene (${picked.map((p) => p.label).join(", ") || "no actions"})`, "", bot); }
  await ctx.screen.tap("modal-action", { where: { label: match.label } });
  await wait(ctx, 240);
  await clearDialogs(ctx);
  await wait(ctx, 160);
  const after = await ctx.screen.read("chaos");
  if (after && mode !== "random-chaos") {
    await ctx.verify(bot, "chaos-movement", ref.chaosMove(chaosBefore, Number(after.level), control, mode, null));
  }
  if (after) await ctx.verify(bot, "chaos-range", ref.chaosRange(Number(after.level)));
  return after;
}

// ---------------------------------------------------------------- the two lists
async function addToList(ctx, bot, kind, text) {
  if (!(await go(ctx, "/lists", "reveal"))) return ctx.find("stall", "No way to reach the Lists screen", "", bot);
  if (!(await ctx.need(bot, "list-add", { where: { list: kind } }, `Add to the ${kind} list:`))) return;
  await wait(ctx, 160);
  if (!(await ctx.screen.has("prompt-field"))) return ctx.find("stall", `Adding to the ${kind} list offered no field`, "", bot);
  await ctx.screen.type("prompt-field", text);
  const add = (await ctx.screen.all("modal-action")).find((a) => a.label === "Add");
  if (!add) { await clearDialogs(ctx); return ctx.find("stall", "The add dialog has no Add", "", bot); }
  await ctx.screen.tap("modal-action", { where: { label: "Add" } });
  await wait(ctx, 200);
  const list = await ctx.screen.read("list", { list: kind });
  if (list) await ctx.verify(bot, "lists-shape", ref.listShape(list));
  await ctx.verify(bot, "list-weighting", ref.listEntries(await ctx.screen.all("list-item", { list: kind })));
}

/**
 * Give an element more lines. The book caps it at three, and the app refuses out loud
 * rather than disabling the control (F37), so a bot can press past the cap and the
 * referee checks that nothing went over.
 */
async function weightUp(ctx, bot, kind, times = 4) {
  if (!(await go(ctx, "/lists", "reveal"))) return;
  const row = (await ctx.screen.all("list-item", { list: kind }))[0];
  if (!row) return;
  for (let i = 0; i < times; i++) {
    if (!(await ctx.screen.has("weight-up", { list: kind, item: row.item }))) break;
    await ctx.screen.tap("weight-up", { where: { list: kind, item: row.item } });
    await wait(ctx, 120);
    await clearDialogs(ctx);
  }
  const items = await ctx.screen.all("list-item", { list: kind });
  await ctx.verify(bot, "list-weighting", ref.listEntries(items));
  const list = await ctx.screen.read("list", { list: kind });
  if (list) await ctx.verify(bot, "lists-shape", ref.listShape(list));
  return items;
}

/** Roll for an entry: a section die, then a d10 for the line. A blank line reads Choose. */
async function rollList(ctx, bot, kind) {
  if (!(await go(ctx, "/lists", "reveal"))) return;
  if (!(await ctx.screen.has("list-roll", { list: kind }))) return;   // nothing on the list yet
  if (!(await ctx.need(bot, "list-roll", { where: { list: kind } }, `Roll on the ${kind} list:`))) return;
  await wait(ctx, 200);
  const res = await ctx.screen.read("list-result", { list: kind });
  if (!res) return ctx.find("stall", `Rolled on the ${kind} list and nothing came back`, "", bot);
  await ctx.verify(bot, "list-selection", ref.listRoll(res));
  return res;
}

// ---------------------------------------------------------------- the Progress Track
async function startTrack(ctx, bot) {
  if (!(await go(ctx, "/lists", "reveal"))) return;
  const track = await ctx.screen.read("track");
  if (track && track.running === "yes") return track;
  if (!(await ctx.screen.has("track-start"))) return ctx.find("stall", "No way to start a Progress Track (is a thread on the list?)", "", bot);
  if (!(await ctx.need(bot, "track-start", { where: { length: "10" } }, "Start a 10-point track:"))) return;
  await wait(ctx, 200);
  const now = await ctx.screen.read("track");
  if (now) await ctx.verify(bot, "progress-track", ref.trackShape(now));
  return now;
}

/** Score progress or a flashpoint, and check the points and the phase rule. */
async function scoreTrack(ctx, bot, kind) {
  if (!(await go(ctx, "/lists", "reveal"))) return;
  const before = await ctx.screen.read("track");
  if (!before || before.running !== "yes" || before.complete === "yes") return;
  if (!(await ctx.screen.has("track-award", { award: kind }))) return;
  if (!(await ctx.need(bot, "track-award", { where: { award: kind } }, `Score ${kind}:`))) return;
  await wait(ctx, 240);
  await clearDialogs(ctx);
  const after = await ctx.screen.read("track");
  if (!after) return;
  await ctx.verify(bot, "track-awards", ref.trackAward(
    { points: Number(before.points), length: Number(before.length) },
    { points: Number(after.points) }, kind));
  await ctx.verify(bot, "progress-track", ref.trackShape(after));
  await ctx.verify(bot, "plot-armour", ref.trackShape(after).filter((f) => /plot armour/.test(f.message)));
  await ctx.verify(bot, "track-phases", ref.trackPhases(after));
  return after;
}

/** The Discovery Check: asked at no worse than 50/50, then 1d10 + the points. */
async function discoveryCheck(ctx, bot) {
  if (!(await go(ctx, "/lists", "reveal"))) return;
  if (!(await ctx.screen.has("discovery-check"))) return;
  const gate = await ctx.screen.read("discovery-check");
  if (gate && gate.closed === "yes") return;   // an Exceptional No shut it for this scene
  if (!(await ctx.need(bot, "discovery-check", null, "Make a Discovery Check:"))) return;
  await wait(ctx, 320);
  await clearDialogs(ctx);
  const track = await ctx.screen.read("track");
  if (track) await ctx.verify(bot, "discovery-check", ref.trackShape(track));
  return track;
}

// ---------------------------------------------------------------- the arc
async function advanceArc(ctx, bot) {
  if (!(await go(ctx, "/arc", "reveal"))) return;
  const all = await ctx.screen.all("advance-arc");
  if (!all.length || all[0].disabled) return null;    // the gate is holding, which is its job
  await ctx.screen.tap("advance-arc");
  await wait(ctx, 200);
  // The boundary confirms with a summary before it fires.
  const confirm = (await ctx.screen.all("modal-action")).find((a) => !/Cancel/i.test(a.label));
  if (confirm) { await ctx.screen.tap("modal-action", { where: { label: confirm.label } }); await wait(ctx, 240); }
  await clearDialogs(ctx);
  return (await vitals(ctx)) || null;
}

/** Tap something at random, the way the starter "wanderer" does — for the stray screens. */
async function wander(ctx, bot) {
  const tabs = await ctx.screen.all("tab");
  if (!tabs.length) return;
  const pick = tabs[Math.floor(ctx.rng() * tabs.length)];
  await ctx.screen.tap("tab", { where: { tab: pick.tab } });
  await wait(ctx, 160);
  await clearDialogs(ctx);
}

module.exports = {
  wait, go, vitals, clearDialogs, newAdventure, earnReveal, setResolution, ask,
  setChaosMode, testScene, endScene, addToList, weightUp, rollList, startTrack, scoreTrack,
  discoveryCheck, advanceArc, wander,
};
