import assert from "node:assert/strict";
import { test } from "node:test";
import { call, lookOf, newGame, ROUND, tick, type Game } from "../src/lib/game.ts";

const run = (play: (g: Game, step: number) => Game) => {
  let g = newGame();
  for (let i = 0; i < ROUND * 10 + 5; i++) g = play(tick(g, 0.1), i);
  return g;
};

test("calling too soon does nothing, calling on time moves a buyer closer", () => {
  let g = newGame();
  assert.equal(call(g, 0).leads[0].stage, 0);
  g = tick(g, 3);
  assert.equal(lookOf(g.leads[0]), "due");
  assert.equal(call(g, 0).leads[0].stage, 1);
});

test("doing nothing loses buyers, good timing wins deals", () => {
  const idle = run((g) => g);
  assert.equal(idle.deals, 0);
  assert.ok(idle.lost > 10);
  // One tap every 0.4 seconds, always on a buyer that's ready.
  const good = run((g, i) => { const s = i % 4 ? undefined : g.leads.find((x) => lookOf(x) !== "fresh"); return s ? call(g, s.slot) : g; });
  assert.ok(good.deals >= 8, `only ${good.deals} deals`);
  assert.equal(good.lost, 0);
});

test("nothing changes after the round ends", () => {
  const over = run((g) => g);
  assert.equal(over.left, 0);
  assert.deepEqual(call(tick(over, 5), 0), over);
});
