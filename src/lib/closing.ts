// From an offer to money in the bank: how much, what still has to happen, and when it could close.
import { has, isOpen, priceOf, stageOf, type Buyer, type Closing } from "./crm.ts";
import type { Trade } from "./trade.ts";

export const isSale = (b: Buyer) => stageOf(b) >= 3 && !has(b, "lost");
/** Every offer that has an amount, newest first. */
export const amounts = (b: Buyer) => b.log.filter((e) => e.amount !== undefined).reverse();
/** Puts an amount on the latest offer or deal, without counting it as another one. */
export function setAmount(b: Buyer, amount: number): Buyer {
  const i = b.log.findLastIndex((e) => e.kind === "offer" || e.kind === "deal");
  return i < 0 ? b : { ...b, log: b.log.map((e, n) => (n === i ? { ...e, amount } : e)) };
}
/** The company's usual list until someone changes it for this customer. */
export const closingOf = (b: Buyer, t: Trade): Closing[] => b.closing ?? t.closing.map((what) => ({ what }));
export const tick = (b: Buyer, t: Trade, i: number, at: number, by: string): Buyer => ({ ...b, closing: closingOf(b, t).map((c, n) => (n !== i ? c : c.at ? { what: c.what } : { ...c, at, by })) });
export const left = (b: Buyer, t: Trade) => closingOf(b, t).filter((c) => !c.at);

/** The first of a month, counted from this one. */
export const month = (now: number, plus = 0) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth() + plus, 1).getTime(); };
export const monthName = (at: number) => new Date(at).toLocaleDateString("en-GB", { month: "long" });
/** Income by the month someone thinks it could close. There are no made-up chances in here, only what people said. */
export function expected(buyers: Buyer[], share: number, now: number) {
  const open = buyers.filter((b) => isOpen(b) && (b.expect || stageOf(b) === 3));
  const row = (name: string, list: Buyer[]) => ({ name, n: list.length, sum: Math.round(list.reduce((n, b) => n + priceOf(b), 0) * share / 100) });
  const next = month(now, 1), after = month(now, 2);
  return [
    row(monthName(now), open.filter((b) => b.expect && b.expect < next)), row(monthName(next), open.filter((b) => b.expect && b.expect >= next && b.expect < after)),
    row("Later", open.filter((b) => b.expect && b.expect >= after)), row("No month yet", open.filter((b) => !b.expect)),
  ];
}
