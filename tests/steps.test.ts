import assert from "node:assert/strict";
import { test } from "node:test";
import { checkedText, fit, isStale, type Listing, type Needs } from "../src/lib/match.ts";
import { callList, lookOf, read, stageOf, type Buyer, type Data } from "../src/lib/crm.ts";
import { changes, readNote, saveNote, whoIn } from "../src/lib/note.ts";
import { latest, offers, sources, stops, toCsv, wanted, week } from "../src/lib/report.ts";
import { sample } from "../src/lib/sample.ts";
import { tradeOf } from "../src/lib/trade.ts";
import { assign, booked, buyersFor, hint, homesFor, isLate, logged, nextOf, seen, stepText, summary, takeHint, unplanned } from "../src/lib/steps.ts";
import { dayFrom } from "../src/lib/words.ts";

const now = new Date(2026, 11, 30, 15).getTime(); // a Wednesday
const d = () => sample(now, "homes");
const H = tradeOf({ type: "homes", features: [] });
const who = (data: Data, name: string): Buyer => data.buyers.find((b) => b.name === name)!;
const names = (list: Buyer[]) => list.map((b) => b.name);
const valid = (data: Data) => assert.ok(read(JSON.stringify(data)), "saved data stays valid");

test("the next step is the soonest plan, then a wait, then a first call", () => {
  const data = d();
  assert.equal(nextOf(who(data, "Rohan"), data)!.what, "Send the offer letter");
  assert.match(nextOf(who(data, "Priya"), data)!.what, /^Viewing of 1-bed in JVC$/);
  assert.equal(stepText(nextOf(who(data, "Priya"), data)!, now), "Viewing of 1-bed in JVC, today at 16:00");
  assert.equal(nextOf(who(data, "Ravi"), data)!.kind, "wait");
  assert.equal(nextOf(who(data, "Tom"), data)!.what, "First call");
  assert.equal(nextOf(who(data, "Hana"), data), null); // deal done
  assert.ok(isLate(nextOf(who(data, "Maya"), data)!, now));
  assert.deepEqual(names(unplanned(data.buyers, data)), ["Lena", "Chen", "Marco", "Sofia"]);
});

test("waiting stops the reminders until its date, or until something happens", () => {
  const b = { ...who(d(), "Chen"), wait: { why: "Travelling", until: dayFrom(now, 2) } };
  assert.equal(lookOf(b, now), "hold");
  assert.equal(callList([b], now).length, 0);
  assert.equal(lookOf(b, dayFrom(now, 2)), "quiet");
  const data = logged({ ...d(), buyers: d().buyers.map((x) => (x.name === "Chen" ? b : x)) }, b.id, "call", now, "Omar");
  assert.equal(who(data, "Chen").wait, null);
});

test("logging tidies the plan", () => {
  const data = d(), lena = who(data, "Lena").id, priya = who(data, "Priya").id;
  data.tasks.push({ id: "a", buyer: lena, what: "Call", due: now, done: false, by: "Sara", call: true }, { id: "b", buyer: lena, what: "Call", due: dayFrom(now, 3), done: false, by: "Sara", call: true }, { id: "c", buyer: lena, what: "Send plan", due: now, done: false, by: "Sara" });
  assert.deepEqual(logged(data, lena, "call", now, "Sara").tasks.filter((t) => t.buyer === lena).map((t) => t.done), [true, false, false]);
  assert.equal(booked(logged(data, priya, "viewing", now, "Sara"), priya).length, 0);
  const lost = logged(data, lena, "lost", now, "Sara", "Bought elsewhere");
  assert.equal(lost.tasks.some((t) => t.buyer === lena), false);
  assert.equal(who(lost, "Lena").log.at(-1)!.why, "Bought elsewhere");
  valid(lost);
});

test("a viewing that happened moves the buyer on, a missed one doesn't", () => {
  const data = d(), v = booked(data, who(data, "Priya").id)[0].id;
  assert.equal(stageOf(who(seen(data, v, "missed", now, "Sara"), "Priya")), 1);
  const liked = seen(data, v, "liked", now, "Sara");
  assert.equal(stageOf(who(liked, "Priya")), 2);
  assert.equal(homesFor(who(liked, "Priya"), liked, now).length, 1);
  const no = seen(data, v, "no", now, "Sara", "Too small");
  assert.equal(homesFor(who(no, "Priya"), no, now).length, 0); // never offered again
  assert.equal(hint(who(no, "Priya"), no), null); // that reason says nothing about features
  valid(no);
});

test("why they said no becomes a suggestion, never a silent change", () => {
  const data = d(), h = hint(who(data, "Maya"), data)!;
  assert.deepEqual([h.feature, h.feel], ["balcony", "must"]);
  assert.equal(who(data, "Maya").feel.balcony, undefined);
  const yes = takeHint(data, who(data, "Maya").id, h, true), left = takeHint(data, who(data, "Maya").id, h, false);
  assert.equal(who(yes, "Maya").feel.balcony, "must");
  assert.equal(who(left, "Maya").feel.balcony, undefined);
  assert.equal(hint(who(left, "Maya"), left), null);
  valid(yes);
});

const need = (more: Partial<Needs> = {}): Needs => ({ home: "2-bed", area: "JLT", also: [], value: 1_000_000, feel: {}, ...more });
const home = (more: Partial<Listing> = {}): Listing => ({ id: "l", home: "2-bed", area: "JLT", price: 1_000_000, state: "Available", has: {}, checked: now, by: "Sara", ...more });

test("a home must meet every must-have, and says what's missing or unknown", () => {
  assert.deepEqual(fit(home(), need(), H), { yes: ["2-bed", "JLT", "In budget"], no: [], ask: [] });
  assert.deepEqual(fit(home({ price: 1_050_000 }), need(), H)!.no, ["AED 50K over budget"]);
  assert.equal(fit(home({ price: 1_100_000 }), need(), H), null);
  assert.equal(fit(home({ area: "JVC" }), need(), H), null);
  assert.ok(fit(home({ area: "JVC" }), need({ also: ["jvc "] }), H));
  assert.match(fit(home({ home: "3-bed" }), need(), H)!.yes[0], /bigger/);
  assert.equal(fit(home({ home: "1-bed" }), need(), H), null);
  assert.equal(fit(home({ home: "Villa" }), need(), H), null);
  assert.equal(fit(home({ has: { balcony: false } }), need({ feel: { balcony: "must" } }), H), null);
  assert.deepEqual(fit(home({ has: { balcony: false } }), need({ feel: { balcony: "nice" } }), H)!.no, ["No balcony"]);
  assert.deepEqual(fit(home(), need({ feel: { balcony: "must" } }), H)!.ask, ["Balcony"]);
  assert.equal(fit(home({ has: { fee: true } }), need({ feel: { fee: "avoid" } }), H), null);
  assert.ok(fit(home({ has: { fee: false } }), need({ feel: { fee: "avoid" } }), H)!.yes.includes("Low service charge"));
  assert.deepEqual(fit(home(), need({ home: "", area: "", value: 0 }), H), { yes: [], no: [], ask: ["Type of home", "Area", "Budget"] });
});

test("matches work both ways, and old listings sink", () => {
  const data = d(), maya = who(data, "Maya");
  const found = homesFor(maya, data, now);
  assert.deepEqual(found.map((m) => [m.it.area, m.no, m.ask]), [["JBR", ["AED 50K over budget"], ["High service charge"]]]);
  const jbr = data.listings.find((l) => l.area === "JBR")!;
  assert.deepEqual(names(buyersFor(jbr, data.buyers, data, now).map((m) => m.it)), ["Maya"]);
  const two = { ...data, listings: [...data.listings, { ...jbr, id: "old", checked: dayFrom(now, -20) }] };
  assert.deepEqual(homesFor(maya, two, now).map((m) => m.stale), [false, true]);
  assert.equal(homesFor({ ...maya, home: "", area: "" }, data, now).length, 3); // the rest break a must-have or the budget, or she said no
});

test("a listing needs a new look after a week", () => {
  assert.deepEqual([7, 8].map((n) => isStale(home({ checked: dayFrom(now, -n) }), now)), [false, true]);
  assert.equal(checkedText(home(), now), "Checked today");
});

test("a new agent gets the plans and a true summary", () => {
  const data = assign(d(), who(d(), "Maya").id, "Omar", now), maya = who(data, "Maya");
  assert.deepEqual([maya.agent, maya.handed!.from], ["Omar", "Sara"]);
  assert.ok(data.tasks.filter((t) => t.buyer === maya.id).every((t) => t.by === "Omar"));
  const says = summary(maya, data, now);
  assert.ok(says.includes("Wants: 2-bed, Dubai Marina, up to AED 1.9M."));
  assert.ok(says.includes("Saw 2-bed, Dubai Marina and said no: no balcony."));
  assert.ok(says.includes("Last contact 8 days ago, by Sara."));
  assert.ok(says.includes("Next: share two more flats, yesterday."));
  assert.equal(who(assign(data, maya.id, null, now), "Maya").handed, null);
  assert.ok(summary(who(data, "Ben"), data, now).includes("Nobody has called yet."));
  valid(data);
});

test("a typed note is read with plain rules", () => {
  const f = readNote("Spoke to Maya. 2-bed in Marina or JBR, up to 2.5M, needs parking, avoid high service charge, call Friday", now, H);
  assert.deepEqual([f.home, f.area, f.also, f.value, f.feel, f.called], ["2-bed", "Dubai Marina", ["JBR"], 2_500_000, { parking: "must", fee: "avoid" }, true]);
  assert.deepEqual(f.step, { what: "Call", due: dayFrom(now, 2), call: true });
});

test("a note never guesses", () => {
  assert.deepEqual(readNote("They want to move within 2 months, 3 children", now, H), { feel: {}, called: false });
  assert.equal(readNote("not Damac Hills, maybe Dubai Hills", now, H).area, "Dubai Hills");
  assert.deepEqual(readNote("doesn't need parking, no balcony", now, H).feel, {});
  assert.equal(readNote("Called but no answer", now, H).called, false);
  assert.equal(readNote("9-bed palace", now, H).home, undefined);
  assert.equal(readNote("budget AED 1,850,000", now, H).value, 1_850_000);
  assert.equal(readNote("two bedroom, 900k", now, H).home, "2-bed");
  assert.equal(readNote("call on Wednesday", now, H).step!.due, dayFrom(now, 7)); // today is Wednesday
  assert.equal(readNote("send the floor plan in 3 days", now, H).step!.what, "Send the floor plan");
  assert.equal(readNote("in Burj Area, 2-bed", now, H, ["Burj Area"]).area, "Burj Area");
  assert.equal(whoIn("Maya and Tom", d().buyers), null);
  assert.equal(whoIn("Tomorrow is fine", d().buyers), null);
  assert.equal(whoIn("call maya", d().buyers)!.name, "Maya");
});

test("a note saves only what was agreed to", () => {
  const data = d(), maya = who(data, "Maya"), text = "Called Maya, 3-bed, 2.2M, call tomorrow", f = readNote(text, now, H);
  assert.deepEqual(changes(maya, f, now, H).map((c) => c.key), ["called", "home", "value", "step"]);
  const next = saveNote(data, maya.id, f, ["value", "step"], text, now, "Layla"), after = who(next, "Maya");
  assert.deepEqual([after.home, after.value, after.log.length, after.notes[0].text], ["2-bed", 2_200_000, maya.log.length, text]);
  assert.equal(next.tasks.at(-1)!.by, "Sara"); // the buyer's own agent
  assert.equal(changes(after, readNote("2-bed, 2.2M", now, H), now, H).length, 0);
  valid(next);
});

test("the owner sees sources by sales, and where buyers stop", () => {
  const rows = sources(d().buyers);
  assert.deepEqual(rows[0], { name: "Referral", came: 4, viewed: 3, deals: 1, worth: 2_550_000 });
  assert.equal(rows.reduce((n, r) => n + r.came, 0), d().buyers.length);
  assert.deepEqual(stops(d().buyers, now, H), [{ name: "New", left: 0, quiet: 2 }, { name: "Talking", left: 2, quiet: 2 }, { name: "Viewing", left: 1, quiet: 1 }, { name: "Offer", left: 0, quiet: 0 }]);
});

test("the spreadsheet is safe to open", () => {
  const data = d(), csv = toCsv(data, [{ ...who(data, "Lena"), name: '=HYPERLINK("x")' }, who(data, "Rohan")], now).split("\r\n");
  assert.match(csv[1], /^"'=HYPERLINK\(""x""\)","'\+44 7700 900105","","3-bed, Downtown","3400000","Property portal","Talking","Sara","2026-12-30","0","None",""$/);
  assert.match(csv[2], /"Send the offer letter","2026-12-30"$/);
});

test("the extra cards count real things", () => {
  const data = sample(now, "homes");
  const news = latest(data.buyers, 6, H);
  assert.equal(news.length, 6);
  assert.ok(news.every((x, i) => i === 0 || news[i - 1].at >= x.at));
  const open = data.buyers.filter((b) => !b.log.some((e) => e.kind === "deal" || e.kind === "lost"));
  const w = wanted(data.buyers, H);
  for (const { name, n } of w.areas) assert.equal(n, open.filter((b) => b.area === name || b.also.includes(name)).length);
  for (const { name, n } of w.homes) assert.equal(n, open.filter((b) => b.home === name).length);
  const o = offers(data.buyers, data, now);
  assert.ok(o.none.every((b) => homesFor(b, data, now).length === 0));
  assert.ok(o.ready.every((x) => !booked(data, x.b.id).some((v) => v.listing === x.home.id)));
  assert.ok(!o.ready.some((x) => x.b.name === "Priya")); // her only match is already booked
});

test("the week holds every open plan once, with late ones under today", () => {
  const data = sample(now, "homes");
  const days = week(data, "Sara", now);
  assert.equal(days.length, 7);
  assert.deepEqual(days[0].plans.map((p) => p.text), ["Share two more flats", "Send the offer letter", "Viewing at 16:00"]);
  const all = week(data, null, now).flatMap((x) => x.plans.map((p) => p.id));
  assert.equal(new Set(all).size, all.length);
});
