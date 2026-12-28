// The small game inside the portfolio card. A day passes in under a second.

export const ROUND = 40; // seconds
const DAY = 0.9; // seconds
const DUE = 3;
const DARK = 8;
const NAMES = ["Maya", "Tom", "Priya", "Yusuf", "Lena", "Chen", "Aisha", "Marco", "Ines", "Ravi", "Sofia", "Ben", "Hana", "Elif", "Rohan"];
export const SLOTS = 5;

export type Lead = { slot: number; name: string; stage: number; days: number };
export type Game = { left: number; leads: Lead[]; next: number; deals: number; lost: number; says: string };

export const newGame = (): Game => ({
  left: ROUND, deals: 0, lost: 0, next: SLOTS, says: "Tap a customer when it says Call now.",
  leads: NAMES.slice(0, SLOTS).map((name, slot) => ({ slot, name, stage: 0, days: -slot * 0.8 })),
});
export const lookOf = (s: Lead) => (s.days >= DUE ? (s.days >= DARK - 2 ? "quiet" : "due") : "fresh");
const fresh = (g: Game, slot: number): Lead => ({ slot, name: NAMES[g.next % NAMES.length], stage: 0, days: 0 });

export function tick(g: Game, seconds: number): Game {
  if (g.left <= 0) return g;
  let next = { ...g, left: Math.max(0, g.left - seconds) };
  const leads = g.leads.map((s) => {
    const days = s.days + seconds / DAY;
    if (days < DARK) return { ...s, days };
    const lead = fresh(next, s.slot);
    next = { ...next, next: next.next + 1, lost: next.lost + 1, says: `${s.name} waited too long and left.` };
    return lead;
  });
  return { ...next, leads };
}

export function call(g: Game, slot: number): Game {
  const s = g.leads.find((x) => x.slot === slot);
  if (!s || g.left <= 0) return g;
  if (s.days < DUE) return { ...g, says: `Too soon. ${s.name} just heard from you.` };
  const swap = (lead: Lead) => g.leads.map((x) => (x.slot === slot ? lead : x));
  if (s.stage === 3) return { ...g, leads: swap(fresh(g, slot)), next: g.next + 1, deals: g.deals + 1, says: `Deal! ${s.name} signed.` };
  return { ...g, leads: swap({ ...s, stage: s.stage + 1, days: 0 }), says: `Good timing. ${s.name} is one step closer.` };
}
