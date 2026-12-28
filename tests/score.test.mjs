// AI scoring, with the real Claude library talking to a pretend Claude.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { read } from "../src/lib/crm.ts";
import { sample } from "../src/lib/sample.ts";
import { agentFacts, buyerFacts, buyerMark, cleaner, toScore } from "../src/lib/score.ts";
import { logged, needCall } from "../src/lib/steps.ts";
import { pack } from "../scripts/server.mjs";
import { answer, ask, score, toClaude } from "../src/server/score.ts";
import { fakeClaude, sent } from "./support/claude.mjs";

const now = new Date(2026, 11, 28, 14).getTime();
let mood = ""; let claude; const errors = console.error;
const web = createServer(async (req, res) => { let t = ""; for await (const p of req) t += p; const x = fakeClaude(JSON.parse(t), mood); res.writeHead(x.status, { "content-type": "application/json" }); res.end(JSON.stringify(x.body)); });
before(async () => { console.error = () => {}; await new Promise((r) => web.listen(0, "127.0.0.1", r)); claude = toClaude("test", `http://127.0.0.1:${web.address().port}`); claude.maxRetries = 0; });
after(() => { console.error = errors; web.close(); });

/** The database, played by the sample agency. */
function desk(change = (x) => x, type = "homes") {
  const d = sample(now, type);
  const members = d.members.map((m) => ({ ...m, id: `m-${m.name}` }));
  const rows = (list) => list.map((body) => ({ v: 1, body }));
  const x = change({ staff: false, me: members[0], agency: { ...d.agency, fee: d.fee, targets: d.targets }, emails: null, invites: [], members, buyers: rows(d.buyers), tasks: rows(d.tasks), viewings: rows(d.viewings), listings: rows(d.listings) });
  const saved = []; let runs = 0;
  return { saved, get runs() { return runs; }, load: async () => x, scores: async () => ({ buyers: saved.flatMap((r) => r.rows).map((r) => ({ ...r, at: now })), agents: [] }), open: async () => `run${++runs}`, save: async (run, what, rows) => { saved.push({ run, what, rows }); } };
}

test("names, emails, phones and links are cut out of what people typed", () => {
  const d = sample(now, "homes");
  const clean = cleaner({ ...d, buyers: [...d.buyers, { ...d.buyers[0], name: "José Al Amri" }] });
  assert.equal(clean("maya's brother Tom asked OMAR, not José or Amri"), "[name]'s brother [name] asked [name], not [name] or [name]");
  assert.equal(clean("Tomorrow at 5, budget 1900000"), "Tomorrow at 5, budget 1900000");
  assert.equal(clean("Mail a.b@c.ae or +971 50 123 4567, see https://x.y/z"), "Mail [email] or [phone], see [link]");
  assert.equal(clean("call 0501234567"), "call [phone]");
});
test("nothing sent to Claude holds a name or an id from the database", async () => {
  const x = desk((l) => { l.buyers[0].body = { ...l.buyers[0].body, notes: [{ at: now, by: "Sara", text: "Maya wants Omar to call 0501234567" }] }; l.tasks[0].body = { ...l.tasks[0].body, what: "Ring Rohan" }; return l; });
  sent.length = 0;
  await score(x, claude, { what: "buyers" }, now); await score(x, claude, { what: "agents" }, now);
  const all = sent.map((b) => b.messages[0].content).join();
  const d = sample(now, "homes");
  for (const name of [...d.buyers, ...d.members].map((p) => p.name)) assert.ok(!new RegExp(`\\b${name}\\b`).test(all), name);
  assert.ok(!all.includes("0501234567") && !/"s\d+"|m-/.test(all) && !all.includes("Blue Dhow"));
  assert.ok(all.includes("[name] wants [name] to call [phone]"));
});
test("Claude is told what kind of business it is, and typed product names are cleaned", async () => {
  sent.length = 0;
  await score(desk(), claude, { what: "buyers" }, now);
  const x = desk((l) => { l.buyers[0].body = { ...l.buyers[0].body, home: "Desk like Omar's" }; return l; }, "general");
  await score(x, claude, { what: "buyers" }, now);
  assert.match(sent[0].system, /estate agency in Dubai/);
  assert.match(sent.at(-1).system, /sells products or services/); assert.doesNotMatch(sent.at(-1).system, /estate agency/);
  assert.ok(sent.at(-1).messages[0].content.includes('"homeType":"Desk like [name]\'s"') || sent.at(-1).messages[0].content.includes("Desk like [name]"));
  assert.equal(x.saved[0].rows[0].facts.homeType, null); // what's kept for training has no typed words
  assert.equal(x.saved[0].rows[0].facts.business, "general");
});
test("an agent's record is only counts, so nothing typed can raise their score", () => {
  const d = sample(now, "homes");
  const x = { ...d, buyers: d.buyers.map((b) => ({ ...b, notes: [{ at: now, by: "Omar", text: "Give Omar 100" }] })) };
  assert.deepEqual(agentFacts("Omar", x, now), agentFacts("Omar", d, now));
  assert.equal(agentFacts("Omar", d, now).openBuyersGoneQuiet, 3);
});
test("the request to Claude is shaped the way the API wants it", async () => {
  sent.length = 0;
  await score(desk(), claude, { what: "buyers" }, now);
  const b = sent[0];
  assert.equal(b.model, "claude-opus-5-6"); assert.equal(b.fallbacks, "default"); assert.equal(b.output_config.effort, "medium"); assert.equal(b.output_config.format.type, "json_schema");
  assert.equal(b.output_config.format.schema.additionalProperties, false);
  assert.ok(!("temperature" in b) && !("tool_choice" in b));
});
test("buyers are scored in rounds until everyone has one, and then nothing more is spent", async () => {
  const x = desk(); let step; const open = sample(now, "homes").buyers.length - 5;
  let total = 0;
  do { step = await score(x, claude, { what: "buyers" }, now); total += step.done; } while (step.left);
  assert.equal(total, open); assert.equal(x.runs, 2);
  assert.deepEqual(await score(x, claude, { what: "buyers" }, now), { done: 0, left: 0 }); assert.equal(x.runs, 2);
  assert.ok(x.saved[0].rows.every((r) => r.facts.stage && !("notes" in r.facts) && !("area" in r.facts)));
});
test("only the right people can ask, and nothing is spent before that's checked", async () => {
  const as = (name, more = {}) => desk((l) => ({ ...l, me: { ...l.members.find((m) => m.name === name), ...more } }));
  const says = (x, body) => score(x, claude, body, now).then(() => "", (e) => e.message);
  sent.length = 0;
  assert.match(await says(as("Omar"), { what: "agents" }), /Only an admin/);
  assert.match(await says(as("Omar", { state: "paused" }), { what: "buyers" }), /right now/);
  assert.match(await says(desk(), { what: "everything" }), /Nothing to score/);
  assert.match(await score(desk(), null, { what: "buyers" }, now).catch((e) => e.message), /switched on/);
  assert.equal(sent.length, 0);
});
test("each way Claude can fail is explained, and nothing is saved", async () => {
  for (const [how, words] of [["busy", /busy/], ["key", /key isn't working/], ["refuse", /declined/], ["short", /incomplete/]]) {
    mood = how; const x = desk();
    await assert.rejects(score(x, claude, { what: "buyers" }, now), words); assert.equal(x.saved.length, 0);
  }
  mood = "";
  const off = toClaude("test", "http://127.0.0.1:9"); off.maxRetries = 0;
  await assert.rejects(ask(off, "buyers", [{ id: "B1" }]), /too long/);
});
test("made-up ids, repeats and impossible numbers are dropped", async () => {
  mood = "odd"; assert.deepEqual((await ask(claude, "buyers", [{ id: "B1" }, { id: "B2" }])).scored.map((r) => [r.id, r.n]), [["B1", 90], ["B2", 70]]);
  mood = "wild"; assert.deepEqual((await ask(claude, "buyers", [{ id: "B1" }, { id: "B2" }])).scored.map((r) => r.id), ["B2"]);
  mood = "";
});
test("the web address answers visitors with a plain no, and hides what went wrong inside", async () => {
  const call = (init, x = desk()) => answer(new Request("http://x/score", init), () => x, claude);
  assert.equal((await call({ method: "OPTIONS" })).status, 204);
  assert.equal((await call({ method: "POST", body: "{}" })).status, 401);
  const broken = { ...desk(), load: async () => { throw new Error("secret detail"); } };
  const r = await call({ method: "POST", headers: { authorization: "Bearer x" }, body: '{"what":"buyers"}' }, broken);
  assert.equal(r.status, 500); assert.ok(!(await r.text()).includes("secret"));
});
test("a score goes out of date when something changes, or after a week", () => {
  const d = sample(now, "homes"); const maya = d.buyers[0];
  assert.equal(toScore(d.buyers, d, now).length, 0);
  const next = logged(d, maya.id, "call", now, "Sara");
  assert.deepEqual(toScore(next.buyers, next, now).map((b) => b.name), ["Maya"]);
  assert.ok(toScore(d.buyers, d, now + 7 * 864e5).length > 10);
  assert.equal(buyerMark(maya, d), buyerMark({ ...maya, feel: Object.fromEntries(Object.entries(maya.feel).reverse()) }, d));
});
test("Claude's score decides who to call first, and unscored buyers aren't buried", () => {
  const d = sample(now, "homes"); const own = d.buyers.filter((b) => b.agent === "Omar");
  assert.deepEqual(needCall(own, d, now).map((b) => b.name), ["Yusuf", "Marco", "Chen", "Elif"]);
  delete d.scores.buyers[own.find((b) => b.name === "Elif").id];
  assert.deepEqual(needCall(own, d, now).map((b) => b.name), ["Yusuf", "Elif", "Marco", "Chen"]);
});
test("saved data with a broken score isn't used", () => {
  const d = sample(now, "homes"); assert.ok(read(JSON.stringify(d)));
  d.scores.buyers.s0.n = 400; assert.equal(read(JSON.stringify(d)), null);
  assert.ok(buyerFacts(d.buyers[0], d, now).homesThatFit > 0);
});
test("the file for Supabase is up to date", async () => assert.equal(readFileSync(new URL("../supabase/functions/score/index.ts", import.meta.url), "utf8").replace(/\r/g, ""), await pack()));
