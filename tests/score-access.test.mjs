// Tries to get at scores that aren't yours, or to make your own look better.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { as, asService, openDb } from "./support/db.mjs";

let db;
const id = {};
const user = async (name, confirmed = true) => {
  const { rows } = await db.query("insert into auth.users (email, email_confirmed_at) values ($1, $2) returning id", [`${name}@example.test`, confirmed ? new Date() : null]);
  id[name] = rows[0].id;
};
const run = (who, sql, args) => as(db, id[who], sql, args);
const load = async (who) => (await run(who, "select public.load() as x"))[0].x;
const save = (who, ...changes) => run(who, "select public.save($1)", [JSON.stringify(changes)]);
const buyer = (n, agent, log = [{ at: Date.now(), kind: "new" }]) => ({ id: n, name: n, agent, log, notes: [], home: "", area: "", also: [], feel: {}, value: 0, source: "Website" });
const no = (promise, why) => assert.rejects(promise, why);

before(async () => {
  db = await openDb();
  for (const x of ["staff", "layla", "sara", "omar", "rival", "stranger"]) await user(x);
  await user("fake", false);
  await db.query("insert into public.staff values ($1)", [id.staff]);
  await run("layla", "select public.start_agency('Blue Dhow', 'Layla', 'homes')");
  await run("rival", "select public.start_agency('Rival', 'Rita', 'general')");
  for (const a of (await run("staff", "select public.platform() as x"))[0].x) await run("staff", "select public.platform_set($1, 'active', 'growth')", [a.id]);
  for (const x of ["Sara", "Omar"]) {
    await run("layla", "select public.invite($1, $2, 'agent')", [x, `${x.toUpperCase()}@example.test`]);
    const [invite] = (await load(x.toLowerCase())).invites;
    await run(x.toLowerCase(), "select public.join_agency($1)", [invite.id]);
  }
});

const open = async (who, what) => (await run(who, "select public.score_open($1) as x", [what]))[0].x;
const give = (runId, what, id, n = 80) => asService(db, "select public.score_save($1, $2, $3, $4)", [runId, what, JSON.stringify([{ id, n, why: ["A reason."], next: "Call.", mark: "m", facts: { calls: 1 } }]), JSON.stringify({ model: "x", input: 1, output: 1 })]);
const scores = async (who) => (await run(who, "select public.scores() as x"))[0].x;
test("nobody can write a score, read the learning data, or see another agency's scores", async () => {
  await save("layla", { t: "buyers", id: "lena", body: buyer("lena", "Sara") }, { t: "buyers", id: "chen", body: buyer("chen", "Omar") });
  const r = await open("sara", "buyers");
  for (const who of ["sara", "layla", "staff", null]) {
    await no(run(who, "select public.score_save($1, 'buyers', '[]', '{}')", [r]), /permission denied/);
    for (const t of ["public.score_facts", "public.score_runs", "app.training"]) await no(run(who, `select * from ${t}`), /permission denied/);
    for (const t of ["buyer_scores", "agent_scores"]) await no(run(who, `update public.${t} set n = 100`), /permission denied/);
  }
  await no(as(db, null, "select public.scores()"), /permission denied/);
  await give(r, "buyers", "lena"); await give(await open("omar", "buyers"), "buyers", "chen");
  assert.deepEqual((await scores("sara")).buyers.map((s) => s.id), ["lena"]);
  assert.equal((await scores("layla")).buyers.length, 2);
  assert.deepEqual(await scores("rival"), { buyers: [], agents: [] });
});
test("a run works once, and only for its own agency's buyers", async () => {
  const r = await open("rival", "buyers");
  await give(r, "buyers", "lena", 1);
  assert.equal((await scores("sara")).buyers[0].n, 80);
  await no(give(r, "buyers", "secret"), /Unknown run/);
});
test("agents see only their own work score, and only admins can ask for it", async () => {
  await no(open("sara", "agents"), /Only an admin/);
  const team = (await load("layla")).members;
  for (const name of ["Sara", "Omar"]) await give(await open("layla", "agents"), "agents", team.find((m) => m.name === name).id);
  const own = (await scores("sara")).agents;
  assert.deepEqual(own.map((s) => s.id), [team.find((m) => m.name === "Sara").id]);
  assert.equal((await scores("layla")).agents.length, 2);
});
test("what happened later is matched to what was known, and goes when the buyer goes", async () => {
  const x = (await load("layla")).buyers.find((b) => b.body.id === "lena");
  await save("layla", { t: "buyers", id: "lena", v: x.v, body: { ...x.body, log: [...x.body.log, { at: Date.now() + 5 * 864e5, kind: "deal", by: "Sara" }] } });
  const { rows } = await db.query("select * from app.training where outcome is not null");
  assert.deepEqual([rows.length, rows[0].claude, rows[0].outcome, Number(rows[0].days_later)], [1, 80, "deal", 5]);
  await save("layla", { t: "buyers", id: "lena", v: x.v + 1, body: null });
  assert.equal((await db.query("select count(*)::int as n from public.score_facts where buyer = 'lena'")).rows[0].n, 0);
  assert.ok(!(await scores("layla")).buyers.some((s) => s.id === "lena"));
});
test("the daily limit holds", async () => {
  await assert.rejects((async () => { for (let i = 0; i < 31; i++) await open("omar", "buyers"); })(), /used today's AI scoring/);
  await open("rival", "buyers"); // other agencies aren't affected
});
