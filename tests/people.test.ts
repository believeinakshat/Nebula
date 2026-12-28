import assert from "node:assert/strict";
import { test } from "node:test";
import { amounts, closingOf, expected, left, month, setAmount, tick } from "../src/lib/closing.ts";
import { earned, isOpen, priceOf, read, worth } from "../src/lib/crm.ts";
import { amountIn, cells, chatLink, goodEmail, goodPhone, intake, lightest, merge, place, shareOut, telLink, twinOf } from "../src/lib/people.ts";
import { toCsv } from "../src/lib/report.ts";
import { sample } from "../src/lib/sample.ts";
import { chose, hint, homesFor, logged, takeHint } from "../src/lib/steps.ts";
import { tradeOf } from "../src/lib/trade.ts";

const now = new Date(2026, 11, 30, 15).getTime();
const homes = () => sample(now, "homes"), office = () => sample(now);
const who = (d: ReturnType<typeof sample>, name: string) => d.buyers.find((b) => b.name === name)!;
let n = 0;
const id = () => `new${n++}`;
const take = (text: string, d = homes()) => intake(text, d, tradeOf(d.agency), now, "Layla", id);

test("the sample still reads back after it's saved, with contacts, offers and prices", () => {
  for (const d of [homes(), office()]) assert.deepEqual(read(JSON.stringify(d)), JSON.parse(JSON.stringify(d)));
  const bad = homes(); (bad.buyers[0] as { phone: unknown }).phone = 5;
  assert.equal(read(JSON.stringify(bad)), null);
});
test("made-up people have numbers and addresses that belong to nobody", () => {
  for (const b of homes().buyers) { if (b.phone) assert.match(b.phone, /^\+44 7700 900\d{3}$/); if (b.email) assert.match(b.email, /@example\.com$/); }
});
test("phone numbers and emails are checked, and links are built from digits only", () => {
  assert.deepEqual(["+971 50 123 4567", "050-123-4567", "12345", "call me", "+1 (555) 010-9999"].map(goodPhone), [true, true, false, false, true]);
  assert.deepEqual(["a@b.co", "a@b", "a b@c.de"].map(goodEmail), [true, false, false]);
  assert.equal(telLink("+44 7700 900101"), "tel:+447700900101");
  assert.deepEqual(["050 123 4567", "+971501234567", "00971 50 123 4567"].map(chatLink), Array(3).fill("https://wa.me/971501234567"));
});
test("the same person is spotted by phone first, then email, then name", () => {
  const list = [{ ...who(homes(), "Maya"), phone: "+971501234567" }, { ...who(homes(), "Tom"), email: "Tom@Example.com" }];
  assert.equal(twinOf({ name: "Tom", phone: "050 123 4567" }, list)?.b.name, "Maya");
  assert.deepEqual([twinOf({ name: "X", email: "tom@example.com" }, list)?.by, twinOf({ name: " maya " }, list)?.by, twinOf({ name: "Zoe" }, list)], ["email", "name", null]);
  assert.equal(twinOf(list[0], list), null); // never themselves
});
test("putting two together loses nothing", () => {
  const d = homes(), [a, b] = [who(d, "Maya"), who(d, "Yusuf")];
  const x = merge(d, a.id, b.id), one = who(x, "Maya");
  assert.equal(x.buyers.length, d.buyers.length - 1);
  assert.equal(one.log.length, a.log.length + b.log.length);
  assert.deepEqual(one.log.map((e) => e.at), one.log.map((e) => e.at).toSorted((p, q) => p - q));
  assert.equal(one.agent, "Sara");
  assert.equal(x.tasks.length, d.tasks.length);
  assert.ok(x.tasks.concat(x.viewings as never).every((t) => t.buyer !== b.id));
  assert.equal(x.tasks.find((t) => t.what === "Ask about the mortgage")!.by, "Sara"); // open plans go to whoever keeps them
  assert.equal(x.viewings.find((v) => v.said === "liked")!.by, "Omar"); // what's done keeps its name
  assert.ok(read(JSON.stringify(x)));
});
test("new ones go to whoever has the fewest, one at a time", () => {
  const d = homes(), load = (x: typeof d, name: string) => x.buyers.filter((b) => b.agent === name && isOpen(b)).length;
  assert.equal(lightest(d), "Nadia");
  const x = shareOut(d, d.buyers.filter((b) => !b.agent).map((b) => b.id), now);
  assert.ok(x.buyers.every((b) => b.agent));
  assert.ok(Math.abs(load(x, "Omar") - load(x, "Nadia")) <= 1);
  assert.equal(who(x, "Ben").handed?.from, null);
  assert.equal(who(place(d, [who(d, "Ben").id], "nobody", now), "Ben").agent, null);
  assert.equal(lightest({ ...d, members: d.members.filter((m) => m.owner) }), null);
});

test("cells handle quotes, tabs, semicolons and Sila's own files", () => {
  assert.deepEqual(cells('\ufeffName,Note\r\n"A, B","say ""hi""\nthere"\r\n\r\n'), [["Name", "Note"], ["A, B", 'say "hi"\nthere']]);
  assert.deepEqual(cells("Name;Phone\nZoe;050"), [["Name", "Phone"], ["Zoe", "050"]]);
  assert.deepEqual(cells("Name\tPhone\nZoe\t'+971"), [["Name", "Phone"], ["Zoe", "+971"]]);
});
test("budgets are read the way people type them", () => assert.deepEqual(["1.9M", "AED 19,000", "19k", "ask later", "-5"].map(amountIn), [1_900_000, 19_000, 19_000, 0, 0]));
test("a list becomes customers, and whatever doesn't fit is kept as a note", () => {
  const x = take('Client name,Mobile,E-mail,Looking for,Budget,Source,Notes\nZoe,050 123 4567,zoe@example.com,"2-bed, JLT",1.4M,Fair,Likes light\nAmir,abc,,Castle,lots,,');
  assert.equal(x.error, undefined);
  const [zoe, amir] = x.ready;
  assert.deepEqual([zoe.home, zoe.area, zoe.value, zoe.phone, zoe.email, zoe.source, zoe.notes[0].text], ["2-bed", "JLT", 1_400_000, "050 123 4567", "zoe@example.com", "Fair", "Likes light"]);
  assert.deepEqual([amir.home, amir.phone, amir.value], ["", undefined, 0]);
  assert.equal(amir.notes[0].text, "Looking for: Castle. Phone: abc. Budget: lots");
  const d = homes();
  assert.ok(read(JSON.stringify({ ...d, buyers: [...d.buyers, ...x.ready] })));
});
test("people already here, or twice in the list, are left out by name", () => {
  const x = take("Name,Phone\nMaya R,+44 7700 900101\nZoe,050 111 2222\nZoe B,+971 50 111 2222\n,050 999 9999");
  assert.deepEqual(x.ready.map((b) => b.name), ["Zoe"]);
  assert.deepEqual(x.skipped.map((s) => [s.line, s.why]), [[2, "already in Sila, same phone number"], [4, "twice in this list, same phone number"], [5, "no name"]]);
  assert.equal(take("Name,Phone\nMaya,050 777 8888").ready.length, 1); // two people can share a first name
});
test("lists that can't be read say why", () => {
  assert.match(take("").error!, /empty/); assert.match(take("a,b\n1,2").error!, /Name/); assert.match(take("Name").error!, /nobody/);
  assert.match(take(`Name\n${"x\n".repeat(501)}`).error!, /501 rows/);
});
test("a saved file can come back in as it was", () => {
  const d = homes(), x = intake(toCsv(d, d.buyers, now), { ...d, buyers: [] }, tradeOf(d.agency), now, "Layla", id);
  assert.equal(x.ready.length, d.buyers.length);
  const [a, b] = [who(d, "Maya"), x.ready.find((y) => y.name === "Maya")!];
  assert.deepEqual([b.home, b.area, b.value, b.phone, b.email, b.source], [a.home, a.area, a.value, a.phone, a.email, a.source]);
});

test("the latest offer counts, and earlier ones are kept", () => {
  const d = homes(), rohan = who(d, "Rohan");
  assert.deepEqual([priceOf(rohan), priceOf(who(d, "Maya"))], [4_050_000, 1_900_000]);
  const x = who(logged(d, rohan.id, "offer", now, "Sara", undefined, 4_100_000), "Rohan");
  assert.deepEqual(amounts(x).map((e) => e.amount), [4_100_000, 4_050_000]);
  const plain = who(logged(d, rohan.id, "deal", now, "Sara"), "Rohan");
  assert.equal(priceOf(plain), 4_050_000);
  assert.equal(priceOf(setAmount(plain, 4_000_000)), 4_000_000);
  assert.equal(setAmount(plain, 1).log.length, plain.log.length);
  assert.equal(earned([setAmount(plain, 4_000_000)], 2, now), 80_000);
});
test("closing steps start from the usual list and remember who ticked them", () => {
  const d = homes(), t = tradeOf(d.agency), rohan = who(d, "Rohan");
  assert.equal(left(rohan, t).length, t.closing.length);
  const x = tick(rohan, t, 0, now, "Sara");
  assert.deepEqual(closingOf(x, t)[0], { what: "Offer accepted", at: now, by: "Sara" });
  assert.deepEqual(closingOf(tick(x, t, 0, now, "Sara"), t)[0], { what: "Offer accepted" });
});
test("money that could come in is only what people said, and never counts a finished deal", () => {
  const d = homes(), rows = expected(d.buyers, 2, now);
  assert.deepEqual(rows.map((r) => [r.name, r.n, r.sum]), [["December", 1, 132_000], ["January", 1, 81_000], ["Later", 0, 0], ["No month yet", 0, 0]]);
  assert.equal(expected(d.buyers.filter((b) => !isOpen(b)), 2, now).reduce((s, r) => s + r.n, 0), 0);
  assert.equal(new Date(month(now, 1)).getMonth(), 0);
  assert.ok(worth(d.buyers) > 0);
});

test("a customer's answers are saved, a no stays away, and a yes gets a call back", () => {
  const d = homes(), maya = who(d, "Maya"), [first] = homesFor(maya, d, now);
  const yes = chose(d, maya.id, { [first.it.id]: { said: "yes" } }, null, now, "Layla", "k");
  assert.deepEqual([yes.tasks.at(-1)!.what, yes.tasks.at(-1)!.by], ["Follow up on what they liked", "Sara"]);
  const no = chose(d, maya.id, { [first.it.id]: { said: "no", why: "Busy road" } }, null, now, "Layla", "k");
  assert.equal(no.tasks.length, d.tasks.length);
  assert.ok(!homesFor(who(no, "Maya"), no, now).some((m) => m.it.id === first.it.id));
  assert.ok(read(JSON.stringify(no)));
  const asked = takeHint(no, maya.id, hint(who(d, "Maya"), d)!, false), h = hint(who(asked, "Maya"), asked)!; // the older no comes first
  assert.deepEqual([h.pick, h.feature, h.feel], [first.it.id, "road", "avoid"]);
  const saved = takeHint(asked, maya.id, h, true);
  assert.equal(who(saved, "Maya").feel.road, "avoid");
  assert.equal(hint(who(saved, "Maya"), saved), null);
  const time = chose(d, maya.id, {}, { at: now, day: "Fri, 1 Jan" }, now, "Layla", "k");
  assert.equal(time.tasks.at(-1)!.what, "Confirm a viewing Fri, 1 Jan at 15:00");
});
