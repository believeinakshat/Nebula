// What Claude is told when it scores a buyer or an agent. Names never leave Sila: people become B1, B2 or A1, and known names are cut out of notes.
import { wished } from "./match.ts";
import { daysQuiet, has, isOpen, lookOf, stageOf, worth, type Buyer, type Data, type Kind } from "./crm.ts";
import { booked, homesFor, nextOf, unplanned } from "./steps.ts";
import { tradeOf } from "./trade.ts";
import { daysBetween } from "./words.ts";

/** `n` goes from 0 to 100, and is null when there's too little to judge. `mark` is what the score was based on, so Sila can tell when it's out of date. */
export type Score = { n: number | null; why: string[]; next: string; at: number; mark: string };
/** Buyers by id, agents by name. */
export type Scores = { buyers: Record<string, Score>; agents: Record<string, Score> };

export const bandOf = (n: number | null) => (n === null ? "early" : n >= 70 ? "high" : n >= 40 ? "mid" : "low");
export const BUYER_BAND = { early: "Too early", high: "Hot", mid: "Warm", low: "Cold" };
export const AGENT_BAND = { early: "Too early", high: "Strong", mid: "Steady", low: "Needs support" };
const FRESH = 7; // days before a score should be done again, because waiting changes things too

/** A short fingerprint. It only has to notice a change, not keep a secret. */
function print(x: unknown) {
  let h = 2166136261;
  for (const c of JSON.stringify(x)) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return (h >>> 0).toString(36);
}
export const buyerMark = (b: Buyer, d: Data) => print([
  b.home, b.area, b.also, b.value, Object.entries(b.feel).sort(), b.log.map((e) => [e.at, e.kind]), b.notes.map((n) => [n.at, n.text]), b.wait ?? null,
  d.viewings.filter((v) => v.buyer === b.id).map((v) => [v.id, v.at, v.state, v.said ?? ""]).sort(), d.tasks.filter((t) => t.buyer === b.id && !t.done).map((t) => [t.id, t.due]).sort(),
]);
export const isOld = (s: Score, mark: string, now: number) => s.mark !== mark || daysBetween(s.at, now) >= FRESH;
/** Open buyers with no score, or one that's out of date. */
export const toScore = (buyers: Buyer[], d: Data, now: number) => buyers.filter((b) => { const s = d.scores?.buyers[b.id]; return isOpen(b) && (!s || isOld(s, buyerMark(b, d), now)); });

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Cuts out known names, emails, links and phone numbers. It can't catch a name Sila has never seen. */
export function cleaner(d: Data) {
  const names = [...new Set([...d.buyers.map((b) => b.name), ...d.members.map((m) => m.name), d.agency.name].flatMap((n) => [n, ...n.split(/\s+/)]))].filter((n) => n.length > 1).sort((a, b) => b.length - a.length);
  const known = names.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "giu") : null;
  return (s: string) => {
    const x = s.replace(/\S+@\S+/g, "[email]").replace(/https?:\/\/\S+|www\.\S+/gi, "[link]").replace(/(?:\+|\b00|\b0)\d[\d\s().-]{6,}\d|\b\d{9,}\b/g, "[phone]");
    return known ? x.replace(known, "[name]") : x;
  };
}

/** The part of a buyer that is only numbers and fixed words, so what a company typed itself is left out. A model of our own can learn from this.
 *  `business` says how to read it: outside real estate a viewing is a meeting and a home is a product. */
export function buyerNumbers(b: Buyer, d: Data, now: number) {
  const ago = (at: number) => daysBetween(at, now);
  const times = (k: Kind) => b.log.filter((e) => e.kind === k).length;
  const views = d.viewings.filter((v) => v.buyer === b.id);
  const next = nextOf(b, d);
  const t = tradeOf(d.agency);
  return {
    business: t.id, stage: t.stages[stageOf(b)], daysSinceEnquiry: ago(b.log[0].at), daysSinceContact: has(b, "call") || has(b, "viewing") ? daysQuiet(b, now) : null,
    calls: times("call"), viewings: times("viewing"), offers: times("offer"), missedViewings: views.filter((v) => v.state === "missed").length, bookedViewings: booked(d, b.id).length,
    liked: views.filter((v) => v.said === "liked").length, unsure: views.filter((v) => v.said === "unsure").length, saidNo: views.filter((v) => v.said === "no").length,
    budgetAED: b.value || null, homeType: (t.kinds.length > 0 && b.home) || null, homesThatFit: homesFor(b, d, now).length, hasNextStep: !!next && next.kind !== "first", onHold: lookOf(b, now) === "hold", mustHaves: wished(b, "must", t).length,
  };
}
export function buyerFacts(b: Buyer, d: Data, now: number, clean = cleaner(d)) {
  const ago = (at: number) => daysBetween(at, now);
  const t = tradeOf(d.agency);
  const wish = (feel: "must" | "avoid" | "nice") => wished(b, feel, t).map(clean);
  return {
    ...buyerNumbers(b, d, now), ...(!t.kinds.length && { homeType: clean(b.home) || null }), area: clean(b.area) || null, cameFrom: clean(b.source), must: wish("must"), avoid: wish("avoid"), nice: wish("nice"),
    history: b.log.slice(-25).map((e) => ({ what: e.kind === "new" ? "enquiry" : e.kind, daysAgo: ago(e.at) })),
    viewingAnswers: d.viewings.filter((v) => v.buyer === b.id && v.said).map((v) => ({ daysAgo: ago(v.at), said: v.said, ...(v.why && { why: clean(v.why) }) })),
    waitingFor: b.wait ? clean(b.wait.why) : null, planned: d.tasks.filter((t) => t.buyer === b.id && !t.done).map((t) => clean(t.what)),
    notes: b.notes.slice(-12).map((n) => ({ daysAgo: ago(n.at), text: clean(n.text) })),
  };
}

export const PERIOD = 30; // days of work an agent's score looks at
/** Only counts. Nothing an agent typed is in here, so nobody can write themselves a better score. */
export function agentFacts(name: string, d: Data, now: number) {
  const own = d.buyers.filter((b) => b.agent === name);
  const open = own.filter(isOpen);
  const mine = d.buyers.flatMap((b) => b.log.filter((e) => e.by === name));
  const lately = mine.filter((e) => daysBetween(e.at, now) < PERIOD);
  const times = (k: Kind) => lately.filter((e) => e.kind === k).length;
  const first = own.flatMap((b) => { const call = b.log.find((e) => e.kind === "call" && e.by === name); return call ? [daysBetween(b.log[0].at, call.at)] : []; });
  const scores = open.flatMap((b) => d.scores?.buyers[b.id]?.n ?? []);
  const mean = (list: number[]) => (list.length ? Math.round((list.reduce((n, x) => n + x, 0) / list.length) * 10) / 10 : null);
  return {
    periodDays: PERIOD, daysSinceFirstLoggedWork: mine.length ? daysBetween(Math.min(...mine.map((e) => e.at)), now) : null, calls: times("call"), viewings: times("viewing"), offers: times("offer"), deals: times("deal"),
    lostBuyers: times("lost"), daysWithWorkLogged: new Set(lately.map((e) => new Date(e.at).toDateString())).size, openBuyers: open.length, openBuyersGoneQuiet: open.filter((b) => lookOf(b, now) === "quiet").length,
    openBuyersWithoutNextStep: unplanned(own, d).length, averageDaysToFirstCall: mean(first), openPipelineAED: worth(open), averageScoreOfTheirBuyers: mean(scores), targets: { callsPerDay: d.targets.calls, viewingsPerWeek: d.targets.viewings, offersPerWeek: d.targets.offers },
  };
}
/** Made from what was logged, not from counted days, because the server and the browser can be in different time zones. */
export const agentMark = (name: string, d: Data) => print(d.buyers.filter((b) => b.agent === name || b.log.some((e) => e.by === name)).map((b) => [b.id, b.agent, b.log.length, isOpen(b)]).sort());
export const agentsToScore = (d: Data) => d.members.filter((m) => m.state === "active" && !m.owner && (m.role === "agent" || d.buyers.some((b) => b.agent === m.name)));
