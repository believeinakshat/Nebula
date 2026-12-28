import assert from "node:assert/strict";
import { test } from "node:test";
import { earned, read, type Buyer, type Data } from "../src/lib/crm.ts";
import { fit, titleOf, toAsk } from "../src/lib/match.ts";
import { changes, readNote, saveNote } from "../src/lib/note.ts";
import { toCsv, wanted } from "../src/lib/report.ts";
import { sample } from "../src/lib/sample.ts";
import { booked, hint, homesFor, nextOf, noReasons, seen, stepText, summary } from "../src/lib/steps.ts";
import { FIRST_FEATURES, MOST, tidy, tradeOf } from "../src/lib/trade.ts";

const now = new Date(2026, 11, 30, 15).getTime(); // a Wednesday
const d = () => sample(now);
const who = (data: Data, name: string): Buyer => data.buyers.find((b) => b.name === name)!;
const G = tradeOf({ type: "general", features: FIRST_FEATURES });
const KINDS = ["Desks", "Meeting room", "Coffee machine"];
const estate = /\b(home|homes|viewings?|buyers?|agents?|agency|flats?|property)\b/i;

test("a company that isn't an estate agency never sees estate agency words", () => {
  const data = d();
  const words = [...data.buyers.flatMap((b) => summary(b, data, now)), ...Object.values(data.scores!.buyers).flatMap((s) => [s.next, ...s.why]), ...Object.values(data.scores!.agents).flatMap((s) => [s.next, ...s.why]),
    toCsv(data, data.buyers, now), ...toAsk({ home: "", area: "", also: [], value: 0, feel: {} }, G), ...Object.values(G).filter((x) => typeof x === "string" && x !== "homes")];
  for (const x of words) assert.doesNotMatch(String(x), estate);
});
test("products match on kind, budget and wishes, without any area", () => {
  const data = d(), found = homesFor(who(data, "Maya"), data, now);
  assert.deepEqual(found.map((m) => [titleOf(m.it), m.yes, m.no, m.ask]), [["Standing desk set", ["Desks", "Delivery"], ["AED 500 over budget"], ["Monthly payments"]]]);
  const l = data.listings[0], need = { home: "desks", area: "", also: [], value: 20_000, feel: {} };
  assert.deepEqual(fit(l, need, G), { yes: ["Desks", "In budget"], no: [], ask: [] });
  assert.equal(fit(l, { ...need, home: "Chairs" }, G), null);
  assert.equal(fit(l, { ...need, feel: { Installation: "must" } }, G), null);
});
test("a missing feature becomes a suggestion, and one that's there can't be the reason", () => {
  const data = d(), h = hint(who(data, "Maya"), data)!;
  assert.deepEqual([h.feature, h.feel, h.home], ["Installation", "must", "Oak desk set"]);
  const v = booked(data, who(data, "Priya").id)[0]; // the chairs have delivery and warranty
  assert.deepEqual(noReasons(data, v), ["Too expensive", "Not what they need", "No installation", "No monthly payments", "Just not for them"]);
});
test("a meeting can be about nothing in particular", () => {
  const data = d(), lena = who(data, "Lena");
  data.viewings.push({ id: "x", buyer: lena.id, listing: "", at: now + 36e5, by: "Sara", state: "booked" });
  assert.equal(stepText(nextOf(lena, data)!, now), "Meeting, today at 16:00");
  assert.ok(read(JSON.stringify(data)));
  assert.deepEqual(noReasons(data, data.viewings.at(-1)!), ["Too expensive", "Not what they need", "Just not for them"]);
  const after = seen(data, "x", "liked", now, "Sara");
  assert.ok(summary(who(after, "Lena"), after, now).includes("Had a meeting and it went well."));
  const homes = sample(now, "homes"); // a viewing always needs a home
  homes.viewings.push({ id: "x", buyer: lena.id, listing: "", at: now, by: "Sara", state: "booked" });
  assert.equal(read(JSON.stringify(homes)), null);
});
test("the note reader looks for the company's own products and features", () => {
  const f = readNote("Spoke to Maya. Needs a coffee machine, up to 5000, must have installation, call Friday", now, G, KINDS);
  assert.deepEqual([f.home, f.value, f.feel, f.called, f.step!.what], ["Coffee machine", 5000, { Installation: "must" }, true, "Call"]);
  assert.equal(readNote("one desk, budget is AED 1,250", now, G, KINDS).home, "Desks");
  assert.equal(readNote("one desk, budget is AED 1,250", now, G, KINDS).value, 1250);
  assert.deepEqual(readNote("not the desks, 40 people, back in 2026, around 300 people", now, G, KINDS), { feel: {}, called: false });
  assert.deepEqual(readNote("no delivery needed, 2-bed in JBR", now, G, KINDS), { feel: {}, called: false });
  const data = d(), maya = who(data, "Maya"), list = changes(maya, f, now, G);
  assert.deepEqual(list.map((c) => c.name), ["Log", "Needs", "Budget", "Installation", "Next step"]);
  const next = saveNote(data, maya.id, f, list.map((c) => c.key), "x", now, "Sara");
  assert.equal(who(next, "Maya").feel.Installation, "must");
  assert.ok(read(JSON.stringify(next)));
});
test("a feature with an awkward name does no harm", () => {
  const t = tradeOf({ type: "general", features: ["called", "C++ (new)", "toString"] });
  assert.deepEqual(readNote("needs C++ (new)", now, t).feel, { "C++ (new)": "must" });
  assert.deepEqual(tidy([" Gift  wrap ", "Delivery", "gift wrap", ""]), ["Gift wrap", "Delivery"]);
  assert.deepEqual(tidy([" Delivery ", "delivery", "", "a".repeat(40), ...Array.from({ length: 20 }, (_, i) => `x${i}`)]).length, MOST);
});
test("a feature that was taken off the list is ignored, and the data stays valid", () => {
  const data = d();
  data.agency.features = ["Delivery"];
  assert.ok(read(JSON.stringify(data)));
  assert.ok(homesFor(who(data, "Rohan"), data, now).length > 0);
  assert.deepEqual(wanted(data.buyers, tradeOf(data.agency)).matters.map((x) => x.name), ["Delivery"]);
});
test("a company earns the whole sale, an estate agency its fee", () => {
  const b = who(d(), "Hana"), sold = { ...b, value: 1000, log: [{ kind: "deal" as const, at: now }] };
  assert.deepEqual([earned([sold], 100, now), earned([sold], 2, now)], [1000, 20]);
});
