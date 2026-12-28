import assert from "node:assert/strict";
import { test } from "node:test";
import { logged } from "../src/lib/steps.ts";
import { bump, diff, toData, versionsOf, type Loaded } from "../src/lib/online.ts";
import { read } from "../src/lib/crm.ts";
import { sample } from "../src/lib/sample.ts";

const now = new Date(2026, 11, 28, 10).getTime();
const row = (body: { id: string }) => ({ v: 1, body });
const loaded = (): Loaded => {
  const d = sample(now, "homes");
  const members = d.members.map((m) => ({ ...m, id: `m-${m.name}` }));
  return { staff: false, me: members[0], agency: { ...d.agency, fee: d.fee, targets: d.targets }, emails: { "m-Sara": "s@example.test" }, invites: [], members, buyers: d.buyers.map(row), tasks: d.tasks.map(row), viewings: d.viewings.map(row), listings: d.listings.map(row) };
};
test("data from the database becomes valid Sila data", () => {
  const d = toData(loaded(), now);
  assert.ok(read(JSON.stringify(d)));
  assert.equal(d.who, "Layla");
  assert.equal(d.members.find((m) => m.name === "Sara")!.email, "s@example.test");
});
test("a broken row is left out together with its plans, and the rest still opens", () => {
  const x = loaded();
  const maya = x.buyers.find((b) => (b.body as unknown as { name: string }).name === "Maya")!;
  maya.body = { id: maya.body.id }; // no name, no log
  const d = toData(x, now);
  assert.equal(d.buyers.length, x.buyers.length - 1);
  assert.ok(read(JSON.stringify(d)));
});
test("only what changed is sent, with the version it was based on", () => {
  const x = loaded();
  const [d, versions] = [toData(x, now), versionsOf(x)];
  assert.deepEqual(diff(d, { ...d, saved: 1, buyers: d.buyers.map((b) => ({ ...b })) }, versions), []);
  const maya = d.buyers.find((b) => b.name === "Maya")!;
  const next = logged(d, maya.id, "call", now, "Sara");
  const changes = diff(d, next, versions);
  assert.deepEqual(changes.map((c) => [c.t, c.id, c.v]), [["buyers", maya.id, 1]]);
  bump(versions, changes);
  assert.equal(diff(next, d, versions)[0].v, 2);
});
test("new rows have no version, removed rows have no body, and people and settings are included", () => {
  const x = loaded();
  const [d, versions] = [toData(x, now), versionsOf(x)];
  const next = { ...d, fee: 3, members: d.members.map((m) => (m.name === "Sara" ? { ...m, state: "paused" as const } : m)), tasks: [...d.tasks.slice(1), { ...d.tasks[0], id: "new" }] };
  const changes = diff(d, next, versions);
  assert.deepEqual(changes.map((c) => [c.t, c.id, c.v, c.body === null]), [["agency", undefined, undefined, false], ["members", "m-Sara", undefined, false], ["tasks", "new", undefined, false], ["tasks", d.tasks[0].id, 1, true]]);
});
