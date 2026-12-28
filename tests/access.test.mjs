// Tries to get past the database rules, as different people would.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { as, openDb } from "./support/db.mjs";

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
const names = (x) => x.buyers.map((b) => b.body.name).sort();
const member = async (who, name) => (await load(who)).members.find((m) => m.name === name);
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
  await save("sara", { t: "buyers", id: "maya", body: buyer("maya", "Sara") }, { t: "tasks", id: "t1", body: { id: "t1", buyer: "maya", what: "Call", due: 1, done: false, by: "Sara" } });
  await save("omar", { t: "buyers", id: "yusuf", body: buyer("yusuf", "Omar") });
  await save("layla", { t: "listings", id: "l1", body: { id: "l1", price: 100, state: "Available" } });
  await save("rival", { t: "buyers", id: "secret", body: buyer("secret", null) });
});

test("visitors without an account get nothing", async () => {
  for (const t of ["agencies", "members", "buyers", "tasks", "viewings", "listings", "staff"]) await no(as(db, null, `select * from public.${t}`), /permission denied/);
  for (const f of ["load()", "platform()", "save('[]')", "start_agency('a','b','homes')"]) await no(as(db, null, `select public.${f}`), /permission denied/);
});
test("each agency sees only its own data", async () => {
  assert.deepEqual(names(await load("layla")), ["maya", "yusuf"]);
  assert.deepEqual(names(await load("rival")), ["secret"]);
  assert.equal((await run("rival", "select * from public.buyers where id = 'maya'")).length, 0);
  assert.equal((await run("rival", "select name from public.agencies")).length, 1);
  await no(save("rival", { t: "buyers", id: "maya", v: 1, body: buyer("maya", null) }), /Someone else/);
  const { rows } = await db.query("select id from public.agencies where name = 'Blue Dhow'");
  await no(run("rival", "insert into public.buyers (agency, id, body) values ($1, 'x', $2)", [rows[0].id, buyer("x", null)]), /row-level security|Nobody/);
});
test("a company keeps its type, and lists its own features", async () => {
  const { agency } = await load("rival");
  assert.deepEqual([agency.type, agency.features.length], ["general", 4]);
  const set = (features) => save("rival", { t: "agency", body: { ...agency, type: "homes", features } });
  await set(["Delivery", "Gift wrap"]);
  assert.deepEqual([(await load("rival")).agency.type, (await load("rival")).agency.features], ["general", ["Delivery", "Gift wrap"]]);
  for (const bad of [Array(9).fill("x"), [""], ["x".repeat(29)], [1], "x", null]) await no(set(bad), /features|null/);
  await no(run("rival", "update public.agencies set type = 'homes'"), /permission denied/);
  await no(run("stranger", "select public.start_agency('Odd', 'Odd', 'bank')"), /check constraint/);
  assert.equal((await load("layla")).agency.type, "homes");
});
test("a meeting can go without a product, but not with one that isn't theirs", async () => {
  const meet = (id, listing) => save("rival", { t: "viewings", id, body: { id, buyer: "secret", listing, at: 1, by: "Rita", state: "booked" } });
  await meet("m1", "");
  assert.equal((await load("rival")).viewings.length, 1);
  await no(meet("m2", "l1"), /foreign key/);
});
test("someone signed in without an agency gets nothing", async () => {
  const x = await load("stranger");
  assert.deepEqual([x.me, x.buyers, x.members, x.invites], [null, [], [], []]);
  await no(save("stranger", { t: "buyers", id: "q", body: buyer("q", null) }), /can't change/);
});
test("agents see and change only their own buyers", async () => {
  assert.deepEqual(names(await load("omar")), ["yusuf"]);
  assert.equal((await load("omar")).tasks.length, 0);
  await no(save("omar", { t: "buyers", id: "maya", v: 1, body: buyer("maya", "Sara") }), /Someone else/);
  await no(save("omar", { t: "tasks", id: "t2", body: { id: "t2", buyer: "maya", what: "x", due: 1, done: false, by: "Omar" } }), /row-level security/);
  await no(save("omar", { t: "buyers", id: "yusuf", v: 1, body: buyer("yusuf", "Sara") }), /Only an admin/);
  await no(save("omar", { t: "buyers", id: "new", body: buyer("new", "Sara") }), /for yourself/);
});
test("the switches are enforced by the database", async () => {
  const omar = await member("layla", "Omar");
  const set = (can) => save("layla", { t: "members", id: omar.id, body: { ...omar, can } });
  const deal = () => save("omar", { t: "buyers", id: "yusuf", v: 1, body: buyer("yusuf", "Omar", [{ at: 1, kind: "new" }, { at: 2, kind: "deal" }]) });
  await set([]);
  await no(deal(), /record a deal/);
  await no(save("omar", { t: "buyers", id: "n", body: buyer("n", "Omar") }), /row-level security/);
  await no(save("omar", { t: "listings", id: "l1", v: 1, body: { id: "l1", price: 1, state: "Sold" } }), /what's on offer/);
  await save("omar", { t: "listings", id: "l1", v: 1, body: { id: "l1", price: 100, state: "Available", asked: "Omar" } });
  await set(["seeAll"]);
  assert.deepEqual(names(await load("omar")), ["maya", "yusuf"]);
  await set(["add", "deal"]);
  await deal();
});
test("agents can't raise their own access or read emails", async () => {
  const sara = await member("sara", "Sara");
  await no(save("sara", { t: "members", id: sara.id, body: { ...sara, role: "admin" } }), /Someone else/);
  await no(run("sara", "update public.members set owner = true"), /permission denied/);
  await no(run("sara", "select email from public.members"), /permission denied/);
  await no(run("sara", "select public.invite('Eve', 'eve@example.test', 'admin')"), /Only an admin/);
  await no(save("sara", { t: "agency", body: { name: "Mine", plan: "scale", fee: 2, targets: { calls: 1, viewings: 1, offers: 1 } } }), /Someone else/);
  await no(run("sara", "select public.platform()"), /Only the platform/);
  await no(run("layla", "select public.platform_set(gen_random_uuid(), 'active', 'scale')"), /Only the platform/);
  await no(run("sara", "insert into public.staff values (auth.uid())"), /permission denied/);
  assert.equal((await load("sara")).emails, null);
});
test("nobody changes the owner, approves themselves or accepts for someone else", async () => {
  const layla = await member("layla", "Layla");
  await no(save("layla", { t: "members", id: layla.id, body: { ...layla, state: "paused" } }), /owner/);
  await no(run("layla", "update public.agencies set state = 'active'"), /permission denied/);
  await run("layla", "select public.invite('Nadia', 'fake@example.test', 'agent')");
  const nadia = await member("layla", "Nadia");
  await save("layla", { t: "members", id: nadia.id, body: { ...nadia, state: "active" } });
  assert.equal((await member("layla", "Nadia")).state, "invited");
  await no(run("stranger", "select public.join_agency($1)", [nadia.id]), /isn't there/);
  assert.deepEqual((await load("fake")).invites, []); // the email was never confirmed
  await no(run("fake", "select public.join_agency($1)", [nadia.id]), /isn't there/);
  await no(run("fake", "select public.start_agency('F', 'F', 'homes')"), /Confirm your email/);
  await no(run("sara", "select public.start_agency('Second', 'Sara', 'homes')"), /already/);
});
test("two people can't overwrite each other, and a set of changes saves whole or not at all", async () => {
  await save("sara", { t: "buyers", id: "maya", v: 1, body: { ...buyer("maya", "Sara"), area: "JBR" } });
  await no(save("layla", { t: "tasks", id: "t1", v: 1, body: null }, { t: "buyers", id: "maya", v: 1, body: { ...buyer("maya", "Omar") } }), /Someone else/);
  const x = await load("layla");
  assert.equal(x.buyers.find((b) => b.body.id === "maya").body.area, "JBR");
  assert.equal(x.tasks.length, 1);
});
test("agents can undo a buyer they just added, but not clear out old ones", async () => {
  await save("sara", { t: "buyers", id: "oops", body: buyer("oops", "Sara") });
  await save("sara", { t: "buyers", id: "oops", v: 1, body: null });
  await db.query("update public.buyers set made_at = now() - interval '1 day' where id = 'maya'");
  const v = (await load("sara")).buyers[0].v;
  await no(save("sara", { t: "tasks", id: "t1", v: 1, body: null }, { t: "buyers", id: "maya", v, body: null }), /Someone else/);
});
test("broken data is refused, because it would reach other people's screens", async () => {
  for (const bad of [{ id: "b" }, buyer("b", "Sara", []), buyer("b", "Sara", [{ at: "x", kind: "new" }]), buyer("b", "Sara", [{ at: 1, kind: "hack" }]), { ...buyer("b", "Sara"), wait: { until: "x" } }, { ...buyer("b", "Sara"), id: "other" }, { ...buyer("b", "Sara"), pad: "x".repeat(70000) }])
    await no(save("sara", { t: "buyers", id: "b", body: bad }), /valid/);
  await no(save("sara", { t: "members; drop table public.buyers", id: "x", body: {} }), /Unknown change/);
});
test("seats are counted, and the platform team gets totals only", async () => {
  const get = async () => (await run("staff", "select public.platform() as x"))[0].x;
  const blue = (await get()).find((a) => a.name === "Blue Dhow");
  assert.deepEqual([blue.agents, blue.open, blue.deals, blue.touch], [4, 1, 1, 100]);
  assert.ok(!/maya|sara|omar|layla|@/i.test(JSON.stringify(await get())));
  await no(run("staff", "select public.platform_set($1, 'active', 'starter')", [blue.id]), /too few seats/);
  assert.deepEqual((await load("staff")).buyers, []);
});
test("a paused agency or person is locked out at once", async () => {
  const sara = await member("layla", "Sara");
  await save("layla", { t: "members", id: sara.id, body: { ...sara, state: "paused" } });
  assert.deepEqual([(await load("sara")).me.state, (await load("sara")).buyers], ["paused", []]);
  await no(save("sara", { t: "buyers", id: "z", body: buyer("z", "Sara") }), /can't change/);
  const blue = (await run("staff", "select public.platform() as x"))[0].x.find((a) => a.name === "Blue Dhow");
  await run("staff", "select public.platform_set($1, 'paused', 'growth')", [blue.id]);
  const x = await load("layla");
  assert.deepEqual([x.agency.state, x.buyers, x.members], ["paused", [], []]);
});
test("contacts, offers and answers are saved, and putting two people together keeps their plans", async () => {
  const more = { phone: "+44 7700 900101", expect: 1, closing: [{ what: "ID received", at: 1, by: "Rita" }], picks: { l1: { said: "yes", at: 1 } }, log: [{ at: 1, kind: "offer", amount: 5 }] };
  await save("rival", { t: "buyers", id: "one", body: { ...buyer("one", null), ...more } }, { t: "buyers", id: "two", body: buyer("two", null) }, { t: "tasks", id: "t9", body: { id: "t9", buyer: "two", what: "Call", due: 1, done: false, by: "Rita" } });
  assert.equal((await load("rival")).buyers.find((b) => b.body.id === "one").body.log[0].amount, 5);
  await save("rival", { t: "buyers", id: "two", v: 1, body: null }, { t: "tasks", id: "t9", v: 1, body: { id: "t9", buyer: "one", what: "Call", due: 1, done: false, by: "Rita" } });
  const x = await load("rival");
  assert.ok(!names(x).includes("two"));
  assert.equal(x.tasks.find((t) => t.body.id === "t9").body.buyer, "one");
});
