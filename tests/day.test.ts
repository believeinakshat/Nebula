import assert from "node:assert/strict";
import { test } from "node:test";
import { myDay } from "../src/lib/day.ts";
import { sample } from "../src/lib/sample.ts";
import { lookIn, needCall } from "../src/lib/steps.ts";
import { dayFrom } from "../src/lib/words.ts";

const now = new Date(2026, 11, 28, 10).getTime();
const d = () => sample(now, "homes");
const kinds = (x: ReturnType<typeof d>, at = now, who = "Sara") => myDay(x, who, at).map((t) => `${t.kind} ${t.b.name}`);

test("the day is one list, in the order to do it", () => {
  assert.deepEqual(kinds(d()), ["call Maya", "call Tom", "task Maya", "task Rohan", "viewing Priya", "next Lena"]);
});
test("a viewing that has passed comes first and asks how it went", () => {
  const list = kinds(d(), dayFrom(now, 0) + 18 * 36e5);
  assert.equal(list[0], "result Priya");
  assert.ok(!list.includes("viewing Priya"));
});
test("nobody is asked to call a buyer who already has a plan", () => {
  const x = d();
  const priya = x.buyers.find((b) => b.name === "Priya")!;
  assert.equal(lookIn(priya, x, now), "planned");
  assert.ok(!needCall(x.buyers, x, now).includes(priya));
  const off = { ...x, viewings: x.viewings.filter((v) => v.buyer !== priya.id) };
  assert.equal(lookIn(priya, off, now), "due");
});
test("a planned call that was missed is asked for again", () => {
  const x = d();
  const maya = x.buyers.find((b) => b.name === "Maya")!;
  const plan = (due: number) => ({ ...x, tasks: [{ id: "c", buyer: maya.id, what: "Call", due, done: false, by: "Sara", call: true as const }] });
  assert.ok(!needCall(x.buyers, plan(dayFrom(now, 1)), now).includes(maya));
  assert.ok(needCall(x.buyers, plan(dayFrom(now, -1)), now).includes(maya));
});
test("every line has its own id, and nobody else's work shows up", () => {
  for (const who of ["Sara", "Omar", "Nadia"]) {
    const list = myDay(d(), who, now);
    assert.equal(new Set(list.map((t) => t.id)).size, list.length);
    assert.ok(list.every((t) => t.b.agent === who));
  }
});
