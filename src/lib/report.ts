// What an owner asks: where good buyers come from, and where they stop.
import { wantsOf, wished } from "./match.ts";
import { daysQuiet, has, isOpen, lastAt, lookOf, stageOf, worth, type Buyer, type Data, type Kind } from "./crm.ts";
import { booked, homesFor, nextOf } from "./steps.ts";
import { tradeOf, type Trade } from "./trade.ts";
import { clock, dayFrom, upper } from "./words.ts";

/** Each source, with the ones that bring the most sales first. */
export function sources(buyers: Buyer[]) {
  return [...new Set(buyers.map((b) => b.source))].map((name) => {
    const all = buyers.filter((b) => b.source === name);
    const won = all.filter((b) => has(b, "deal"));
    return { name, came: all.length, viewed: all.filter((b) => has(b, "viewing")).length, deals: won.length, worth: worth(won) };
  }).sort((a, b) => b.worth - a.worth || b.viewed - a.viewed || b.came - a.came || a.name.localeCompare(b.name));
}
/** The furthest a buyer got before they left. */
export function stops(buyers: Buyer[], now: number, t: Trade) {
  return t.stages.slice(0, 4).map((name, stage) => {
    const here = buyers.filter((b) => stageOf(b) === stage);
    return { name, left: here.filter((b) => has(b, "lost")).length, quiet: here.filter((b) => isOpen(b) && lookOf(b, now) === "quiet").length };
  });
}
export function toCsv(d: Data, buyers: Buyer[], now: number) {
  // A leading =, +, - or @ would run as a formula in Excel, so it gets a quote mark in front.
  const cell = (value: string | number) => `"${String(value).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const day = (at: number) => new Date(at).toLocaleDateString("en-CA");
  const t = tradeOf(d.agency);
  const rows = buyers.map((b) => {
    const next = nextOf(b, d);
    return [b.name, b.phone ?? "", b.email ?? "", wantsOf(b), b.value || "Not asked", b.source, has(b, "lost") ? "Not buying" : t.stages[stageOf(b)], b.agent ?? t.loose, day(lastAt(b)), daysQuiet(b, now), next?.what ?? (isOpen(b) ? "None" : ""), next ? day(next.due) : ""];
  });
  return [[upper(t.buyer), "Phone", "Email", "Looking for", "Budget (AED)", "Source", "Stage", upper(t.seller), "Last contact", "Days since", "Next step", "By"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
/** What just happened, newest first. */
export function latest(buyers: Buyer[], n: number, t: Trade) {
  const say = (b: Buyer, kind: Kind, by = "Someone") => ({ new: `${b.name} got in touch`, call: `${by} called ${b.name}`, viewing: t.areas ? `${by} showed ${b.name} a home` : `${by} met ${b.name}`, offer: `${by} sent an offer for ${b.name}`, deal: `${by} closed a deal with ${b.name}`, lost: `${b.name} stopped looking` })[kind];
  return buyers.flatMap((b) => b.log.map((e, i) => ({ id: `${b.id}-${i}`, buyer: b, at: e.at, i, text: say(b, e.kind, e.by) }))).sort((x, y) => y.at - x.at || y.i - x.i).slice(0, n);
}
/** What open buyers ask for most: where, what kind, and what matters. */
export function wanted(buyers: Buyer[], t: Trade) {
  const open = buyers.filter(isOpen);
  const count = (names: string[]) => [...new Set(names)].map((name) => ({ name, n: names.filter((x) => x === name).length })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 5);
  return {
    areas: count(open.flatMap((b) => [...new Set([b.area, ...b.also])].filter(Boolean))),
    homes: count(open.map((b) => b.home).filter(Boolean)),
    matters: count(open.flatMap((b) => [...wished(b, "must", t), ...wished(b, "nice", t)])),
  };
}
/** The best product for each open buyer who has one, and the buyers who have none. Booked ones don't need offering. */
export function offers(buyers: Buyer[], d: Data, now: number) {
  const all = buyers.filter(isOpen).map((b) => ({ b, fits: homesFor(b, d, now), busy: booked(d, b.id).map((v) => v.listing) }));
  return { ready: all.flatMap(({ b, fits, busy }) => { const m = fits.find((x) => !busy.includes(x.it.id)); return m ? [{ b, home: m.it }] : []; }), none: all.filter((x) => !x.fits.length).map((x) => x.b) };
}
/** Tasks and viewings for the next seven days. Anything late waits under today. */
export function week(d: Data, by: string | null, now: number) {
  const plans = [
    ...d.viewings.filter((v) => v.state === "booked" && (!by || v.by === by)).map((v) => ({ id: v.id, buyer: v.buyer, at: v.at, text: `${upper(tradeOf(d.agency).visit)} at ${clock(v.at)}`, view: true })),
    ...d.tasks.filter((t) => !t.done && (!by || t.by === by)).map((t) => ({ id: t.id, buyer: t.buyer, at: t.due, text: t.what, view: false })),
  ].sort((a, b) => a.at - b.at);
  return Array.from({ length: 7 }, (_, i) => ({ at: dayFrom(now, i), plans: plans.filter((p) => (i === 0 || p.at >= dayFrom(now, i)) && p.at < dayFrom(now, i + 1)) }));
}
