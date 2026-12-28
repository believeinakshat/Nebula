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
test("someone who leaves is counted once, and the next person takes their place", () => {
  let g = newGame();
  const seen = new Set(g.leads.map((l) => l.name));
  while (g.left > 0) {
    const before = g;
    g = tick(g, 0.1);
    const gone = before.leads.filter((l, i) => g.leads[i].name !== l.name).length;
    assert.equal(g.lost - before.lost, gone);
    for (const l of g.leads) seen.add(l.name);
  }
  assert.ok(g.lost >= 20 && g.lost <= 30, `lost ${g.lost}`); // five places, about seven seconds each
  assert.equal(seen.size, 15);
});
