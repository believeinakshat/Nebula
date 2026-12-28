import assert from "node:assert/strict";
import { test } from "node:test";
import { callList, daysBetween, dueIn, earned, matches, money, activity, health, inTouch, log, lookOf, progress, read, reason, stageOf, toCsv, weekStart, type Buyer, type Kind } from "../src/lib/nebula.ts";
import { sample } from "../src/lib/sample.ts";

const now = new Date(2026, 11, 30, 15).getTime(); // a Wednesday
const at = (days: number) => new Date(2026, 11, 30 - days, 11).getTime();
const buyer = (...story: [Kind, number][]): Buyer => ({ id: "1", name: "Test", wants: "Home", value: 1_000_000, source: "Website", agent: "Sara", log: story.map(([kind, d]) => ({ kind, at: at(d), by: "Sara" })) });

test("days are counted by calendar, not by hours", () => {
  assert.equal(daysBetween(new Date(2026, 11, 29, 23, 59).getTime(), new Date(2026, 11, 30, 0, 1).getTime()), 1);
  assert.equal(daysBetween(new Date(2026, 11, 30, 0, 1).getTime(), now), 0);
});

test("a buyer fades on day 3 and goes quiet on day 7", () => {
  const looks = [2, 3, 6, 7].map((d) => lookOf(buyer(["new", 20], ["call", d]), now));
  assert.deepEqual(looks, ["fresh", "due", "due", "quiet"]);
});

test("a new enquiry needs a call the same day and goes quiet after two", () => {
  assert.deepEqual([0, 1, 2].map((d) => lookOf(buyer(["new", d]), now)), ["due", "due", "quiet"]);
  assert.match(reason(buyer(["new", 1]), now), /yesterday, not called yet/);
});

test("logging moves the buyer forward, and never back", () => {
  let b = buyer(["new", 1]);
  const stages = [stageOf(b)];
  for (const kind of ["call", "viewing", "offer", "call", "deal"] as Kind[]) stages.push(stageOf((b = log(b, kind, now, "Sara"))));
  assert.deepEqual(stages, [0, 1, 2, 3, 3, 4]);
  assert.equal(lookOf(b, now), "done");
});

test("the call list puts quiet buyers first, then whoever is closest to a deal", () => {
  const named = (name: string, b: Buyer) => ({ ...b, id: name, name });
  const list = callList([
    named("due early", buyer(["call", 4])), named("due offer", buyer(["offer", 3])), named("quiet", buyer(["call", 9])),
    named("fine", buyer(["call", 0])), named("sold", buyer(["deal", 30])), named("gone", buyer(["call", 20], ["lost", 15])),
  ], now);
  assert.deepEqual(list.map((b) => b.name), ["quiet", "due offer", "due early"]);
});

test("targets count calls today, and viewings and offers since Monday", () => {
  assert.equal(new Date(weekStart(now)).getDay(), 1);
  assert.equal(weekStart(new Date(2027, 0, 3, 12).getTime()), new Date(2026, 11, 28).getTime()); // a Sunday
  const b = buyer(["call", 0], ["call", 0], ["call", 1], ["viewing", 2], ["viewing", 3], ["offer", 0]);
  assert.deepEqual(progress([b], "Sara", now), { calls: 2, viewings: 1, offers: 1, deals: 0 });
  assert.equal(progress([b], "Omar", now).calls, 0);
  assert.deepEqual(activity([b], "Sara", now, 7).map((d) => d.total), [0, 0, 0, 1, 1, 1, 3]);
  assert.equal(activity([b, { ...b, log: [{ kind: "call", at: at(0), by: "Omar" }] }], null, now, 1)[0].total, 4);
});

test("work stays with the agent who did it when a buyer moves", () => {
  const moved = log({ ...buyer(["call", 0]), agent: "Omar" }, "call", now, "Omar");
  assert.equal(progress([moved], "Sara", now).calls, 1);
  assert.equal(progress([moved], "Omar", now).calls, 1);
});

test("in touch ignores finished buyers and never rounds up to a perfect score", () => {
  assert.equal(inTouch([], now), null);
  assert.equal(inTouch([buyer(["deal", 40])], now), null);
  const mostly = [...Array(299).fill(buyer(["call", 0])), buyer(["call", 9])];
  assert.equal(inTouch(mostly, now), 99);
  assert.deepEqual([null, 48, 67, 93].map((x) => health(x).label), ["Needs help to start", "Needs help", "Slipping", "Doing well"]);
});

test("the spreadsheet is safe to open", () => {
  const csv = toCsv([{ ...buyer(["call", 1]), name: '=HYPERLINK("x")', wants: "2-bed, Marina" }], now);
  assert.match(csv, /"'=HYPERLINK\(""x""\)","2-bed, Marina","1000000","Website","Spoke","Sara","2026-12-29","1"/);
});

test("the sample data is valid, never in the future, and shows every state", () => {
  for (const moment of [now, new Date(2026, 11, 30, 0, 2).getTime()]) {
    const data = sample(moment);
    assert.ok(read(JSON.stringify(data)));
    assert.ok(data.buyers.every((b) => b.log.every((e) => e.at <= moment)));
    assert.ok(data.buyers.every((b) => b.log.every((e, i) => !i || e.at >= b.log[i - 1].at)));
    assert.deepEqual([...new Set(data.buyers.map((b) => lookOf(b, moment)))].sort(), ["done", "due", "fresh", "quiet"]);
  }
});

test("broken saved data is refused", () => {
  const good = sample(now);
  assert.equal(read(null), null);
  assert.equal(read("{oops"), null);
  assert.equal(read(JSON.stringify({ ...good, who: "Nobody" })), null);
  assert.equal(read(JSON.stringify({ ...good, targets: { calls: 0, viewings: 1, offers: 1 } })), null);
  assert.equal(read(JSON.stringify({ ...good, buyers: [{ ...good.buyers[0], log: [] }] })), null);
  assert.equal(read(JSON.stringify({ ...good, members: good.members.slice(1) })), null); // no owner
  assert.equal(read(JSON.stringify({ ...good, buyers: [] })), null); // tasks point at buyers who aren't there
  assert.equal(read(JSON.stringify({ ...good, agency: { ...good.agency, plan: "toString" } })), null);
});

test("money is short and never says 1000K", () => {
  assert.deepEqual([0, 950, 890_000, 999_600, 1_850_000, 2_000_000].map(money), ["AED 0", "AED 950", "AED 890K", "AED 1M", "AED 1.9M", "AED 2M"]);
});

test("fees count deals from this month only", () => {
  const dec = buyer(["deal", 5]), nov = buyer(["deal", 40]);
  assert.equal(earned([dec, nov, buyer(["offer", 1])], 2, now), 20_000);
});

test("a listing fits buyers who asked for it and can afford it", () => {
  const home = { id: "l", title: "home", price: 1_050_000, state: "Available" as const };
  assert.equal(matches(home, [buyer(["call", 1])]).length, 1); // just inside 95%
  assert.equal(matches({ ...home, price: 1_100_000 }, [buyer(["call", 1])]).length, 0);
  assert.equal(matches(home, [buyer(["deal", 1])]).length, 0);
});

test("a task is late the day after, not on the day", () => {
  assert.deepEqual([1, 0, -1].map((d) => dueIn({ id: "t", buyer: "1", what: "x", by: "Sara", done: false, due: at(d) }, now)), ["late", "today", "later"]);
});
