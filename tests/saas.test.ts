import assert from "node:assert/strict";
import { test } from "node:test";
import { EVERYDAY, fits, GRANTS, hasRoom, may, monthly, seatsUsed, type Grant, type Member } from "../src/lib/saas.ts";

const person = (more: Partial<Member> = {}): Member => ({ name: "Sara", role: "agent", owner: false, state: "active", can: EVERYDAY, ...more });

test("agents may do only what's switched on, admins everything", () => {
  assert.deepEqual((Object.keys(GRANTS) as Grant[]).map((g) => may(person(), g)), [true, true, false, false, false]);
  assert.ok((Object.keys(GRANTS) as Grant[]).every((g) => may(person({ role: "admin", can: [] }), g)));
});

test("invites hold a seat and paused people don't", () => {
  const team = [person(), person({ state: "invited" }), person({ state: "paused" })];
  assert.equal(seatsUsed(team), 2);
  assert.ok(hasRoom(team, "starter"));
  const full = [...team, person()];
  assert.ok(!hasRoom(full, "starter") && fits(full, "starter"));
  assert.ok(!fits([...full, person()], "starter"));
});

test("only active agencies pay", () => {
  assert.equal(monthly([{ plan: "starter", state: "active" }, { plan: "growth", state: "active" }, { plan: "scale", state: "paused" }, { plan: "scale", state: "waiting" }]), 1980);
});
