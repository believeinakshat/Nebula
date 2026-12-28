// What happens next: planned steps, booked viewings, products to show, and moving a buyer to someone else.
import { fit, isStale, order, placeOf, titleOf, wantsOf, wished, type Fit, type Listing } from "./match.ts";
import { callList, daysQuiet, has, isOpen, log, lookOf, reason, stageOf, type Buyer, type Data, type Kind, type Look, type Viewing } from "./crm.ts";
import { tradeOf, type Feel, type Trade } from "./trade.ts";
import { ago, clock, dayName, lower, money, start, upper } from "./words.ts";

export type Step = { what: string; due: number; kind: "task" | "viewing" | "wait" | "first" };
/** What a viewing is about. A meeting can also be about nothing in particular. */
export const aboutOf = (d: Data, v: Viewing) => d.listings.find((l) => l.id === v.listing);
export const titleIn = (d: Data, v: Viewing) => { const l = aboutOf(d, v); return l ? titleOf(l) : "General meeting"; };
export function visitName(d: Data, v: Viewing) {
  const [l, t] = [aboutOf(d, v), tradeOf(d.agency)];
  return !l ? upper(t.visit) : t.areas ? `${upper(t.visit)} of ${placeOf(l)}` : `${upper(t.visit)} about ${placeOf(l)}`;
}
export const booked = (d: Data, buyer: string) => d.viewings.filter((v) => v.buyer === buyer && v.state === "booked").sort((a, b) => a.at - b.at);

/** The soonest thing planned with an open buyer. Null means nobody has planned anything. */
export function nextOf(b: Buyer, d: Data): Step | null {
  if (!isOpen(b)) return null;
  const plans: Step[] = [
    ...d.tasks.filter((t) => t.buyer === b.id && !t.done).map((t): Step => ({ what: t.what, due: t.due, kind: "task" })),
    ...booked(d, b.id).map((v): Step => ({ what: visitName(d, v), due: v.at, kind: "viewing" })),
  ].sort((x, y) => start(x.due) - start(y.due) || x.due - y.due);
  if (plans[0]) return plans[0];
  if (b.wait) return { what: b.wait.why, due: b.wait.until, kind: "wait" };
  return stageOf(b) === 0 ? { what: "First call", due: b.log[0].at, kind: "first" } : null;
}
/** Who needs a call, best chance first. Claude's score decides the order, and anyone without one sits in the middle so they aren't buried. */
export const needCall = (buyers: Buyer[], d: Data, now: number) => {
  const n = (b: Buyer) => d.scores?.buyers[b.id]?.n ?? 50;
  return callList(buyers, now).filter((b) => !planned(b, d, now)).sort((a, b) => (d.scores ? n(b) - n(a) : 0));
};
/** A call or viewing is already planned, so there's no need to nag. */
export const planned = (b: Buyer, d: Data, now: number) => isOpen(b) && (booked(d, b.id).length > 0 || d.tasks.some((t) => t.buyer === b.id && t.call && !t.done && start(t.due) >= start(now)));
/** The status people see. A buyer who would need a call is fine once something is planned. */
export function lookIn(b: Buyer, d: Data, now: number): Look {
  const look = lookOf(b, now);
  return (look === "due" || look === "quiet") && planned(b, d, now) ? "planned" : look;
}
export const whyIn = (b: Buyer, d: Data, now: number) => (lookIn(b, d, now) === "planned" && stageOf(b) > 0 ? `Last contact ${ago(daysQuiet(b, now))}` : reason(b, now));
export const isLate = (s: Step, now: number) => start(s.due) < start(now);
export const unplanned = (buyers: Buyer[], d: Data) => buyers.filter((b) => isOpen(b) && !nextOf(b, d));
export const stepText = (s: Step, now: number) => (s.kind === "wait" ? `Waiting until ${dayName(s.due, now)}` : `${s.what}, ${dayName(s.due, now)}${s.kind === "viewing" ? ` at ${clock(s.due)}` : ""}`);

const swap = <T extends { id: string }>(list: T[], id: string, next: (x: T) => T) => list.map((x) => (x.id === id ? next(x) : x));

/** Logs what happened and tidies the plan: a call ticks off a planned call, and a lost buyer's plans are dropped. */
export function logged(d: Data, id: string, kind: Kind, at: number, by: string, why?: string, amount?: number): Data {
  const today = (due: number) => start(due) <= start(at);
  const seen = kind === "viewing" ? booked(d, id).find((v) => today(v.at))?.id : undefined;
  return {
    ...d,
    buyers: swap(d.buyers, id, (b) => log(b, kind, at, by, why, amount)),
    tasks: kind === "lost" ? d.tasks.filter((t) => t.buyer !== id || t.done) : d.tasks.map((t) => (kind === "call" && t.buyer === id && t.call && !t.done && today(t.due) ? { ...t, done: true } : t)),
    viewings: d.viewings.map((v) => (v.id === seen ? { ...v, state: "done" } : v.buyer === id && v.state === "booked" && (kind === "lost" || kind === "deal") ? { ...v, state: "off" } : v)),
  };
}

/** Reasons to say no that make sense for this one. Nobody can say no to a missing balcony that's there. */
export function noReasons(d: Data, v: Viewing) {
  return reasonsFor(aboutOf(d, v), tradeOf(d.agency));
}
export type Outcome = "liked" | "unsure" | "no" | "missed";
/** A viewing that happened moves the buyer along. One they missed doesn't. */
export function seen(d: Data, id: string, how: Outcome, at: number, by: string, why?: string): Data {
  const v = d.viewings.find((x) => x.id === id)!;
  const viewings = swap(d.viewings, id, (x): Viewing => (how === "missed" ? { ...x, state: "missed" } : { ...x, state: "done", said: how, ...(why && { why }) }));
  return { ...d, viewings, buyers: how === "missed" ? d.buyers : swap(d.buyers, v.buyer, (b) => log(b, "viewing", at, by)) };
}
/** A change to what they want, taken from why they said no. Someone has to agree to it. */
export function hint(b: Buyer, d: Data): { viewing?: string; pick?: string; home: string; why: string; feature: string; name: string; feel: Feel } | null {
  const t = tradeOf(d.agency);
  for (const v of d.viewings) {
    const lesson = v.buyer === b.id && v.said === "no" && !v.asked && v.why && Object.hasOwn(t.no, v.why) ? t.no[v.why] : null;
    if (lesson && b.feel[lesson[0]] !== lesson[1]) return { viewing: v.id, home: titleIn(d, v), why: v.why!, feature: lesson[0], name: t.features.find((f) => f.id === lesson[0])!.yes, feel: lesson[1] as Feel };
  }
  for (const [id, p] of Object.entries(b.picks ?? {})) {
    const [l, lesson] = [d.listings.find((x) => x.id === id), p.said === "no" && !p.asked && p.why && Object.hasOwn(t.no, p.why) ? t.no[p.why] : null];
    if (l && lesson && b.feel[lesson[0]] !== lesson[1]) return { pick: id, home: titleOf(l), why: p.why!, feature: lesson[0], name: t.features.find((f) => f.id === lesson[0])!.yes, feel: lesson[1] as Feel };
  }
  return null;
}
export const takeHint = (d: Data, id: string, h: NonNullable<ReturnType<typeof hint>>, yes: boolean): Data => ({
  ...d, viewings: d.viewings.map((v) => (v.id === h.viewing ? { ...v, asked: true } : v)),
  buyers: swap(d.buyers, id, (b) => ({ ...b, ...(yes && { feel: { ...b.feel, [h.feature]: h.feel } }), ...(h.pick && { picks: { ...b.picks, [h.pick]: { ...b.picks![h.pick], asked: true } } }) })),
});
/** Reasons that make sense for one product. */
export const reasonsFor = (l: Listing | undefined, t: Trade) => Object.entries(t.no).filter(([, x]) => !x || (l && l.has[x[0]] !== (x[1] === "must"))).map(([why]) => why);
/** Saves what they picked. If they liked something or asked for a time, a call goes on the list for whoever looks after them. */
export function chose(d: Data, id: string, picks: Record<string, { said: "yes" | "no"; why?: string }>, when: { at: number; day: string } | null, at: number, by: string, task: string): Data {
  const b = d.buyers.find((x) => x.id === id)!;
  const liked = Object.values(picks).filter((p) => p.said === "yes").length;
  const what = when ? `Confirm a ${tradeOf(d.agency).visit} ${when.day} at ${clock(when.at)}` : liked ? "Follow up on what they liked" : "";
  return {
    ...d, buyers: swap(d.buyers, id, (x) => ({ ...x, picks: { ...x.picks, ...Object.fromEntries(Object.entries(picks).map(([l, p]) => [l, { ...p, at }])) } })),
    tasks: what ? [...d.tasks, { id: task, buyer: id, what, due: start(at), done: false, by: b.agent ?? by }] : d.tasks,
  };
}

const refused = (d: Data, b: Buyer, listing: string) => b.picks?.[listing]?.said === "no" || d.viewings.some((v) => v.buyer === b.id && v.listing === listing && v.said === "no");
type Match<T> = Fit & { it: T; stale: boolean };
const rank = <T,>(list: { it: T; l: Listing; f: Fit | null }[], now: number): Match<T>[] =>
  list.flatMap(({ it, l, f }) => (f ? [{ it, ...f, stale: isStale(l, now), n: order(f, l, now) }] : [])).sort((a, b) => b.n - a.n);
/** Products on offer that suit a buyer, best first. Ones they already said no to stay out. */
export const homesFor = (b: Buyer, d: Data, now: number) => rank(d.listings.filter((l) => l.state === "Available" && !refused(d, b, l.id)).map((l) => ({ it: l, l, f: fit(l, b, tradeOf(d.agency)) })), now);
/** The other way round. A buyer nobody has asked anything yet would fit everything, so they're left out. */
export const buyersFor = (l: Listing, buyers: Buyer[], d: Data, now: number) =>
  l.state !== "Available" ? [] : rank(buyers.filter((b) => isOpen(b) && b.home && (b.area || !tradeOf(d.agency).areas) && !refused(d, b, l.id)).map((b) => ({ it: b, l, f: fit(l, b, tradeOf(d.agency)) })), now);

/** Moves a buyer and everything still planned with them. */
export function assign(d: Data, id: string, agent: string | null, at: number): Data {
  const b = d.buyers.find((x) => x.id === id)!;
  const from = b.agent ?? b.log.findLast((e) => e.by)?.by ?? null;
  const move = <T extends { buyer: string; by: string }>(x: T, open: boolean) => (agent && x.buyer === id && open ? { ...x, by: agent } : x);
  return {
    ...d, buyers: swap(d.buyers, id, (x) => ({ ...x, agent, handed: agent && from !== agent ? { from, at } : null })),
    tasks: d.tasks.map((t) => move(t, !t.done)), viewings: d.viewings.map((v) => move(v, v.state === "booked")),
  };
}
/** What a new agent needs to know, taken only from what was logged. */
export function summary(b: Buyer, d: Data, now: number) {
  const t = tradeOf(d.agency);
  const [must, avoid] = [wished(b, "must", t), wished(b, "avoid", t)];
  const last = b.log.at(-1)!;
  const viewing = d.viewings.filter((v) => v.buyer === b.id && v.said).sort((x, y) => y.at - x.at)[0];
  const next = nextOf(b, d);
  return [
    `Wants: ${wantsOf(b)}${b.value ? `, up to ${money(b.value)}` : ", budget not asked yet"}.`,
    must.length && `Must have: ${must.map(lower).join(", ")}.`, avoid.length && `Avoid: ${avoid.map(lower).join(", ")}.`,
    has(b, "call") || has(b, "viewing") ? `Last contact ${ago(daysQuiet(b, now))}${last.by ? `, by ${last.by}` : ""}.` : "Nobody has called yet.",
    viewing && `${!t.areas ? (viewing.listing ? `Met about ${titleIn(d, viewing)}` : "Had a meeting") : `Saw ${titleIn(d, viewing)}`} and ${{ liked: t.areas ? "liked it" : "it went well", unsure: t.areas ? "wasn't sure" : "they weren't sure", no: t.areas ? "said no" : "they said no" }[viewing.said!]}${viewing.why ? `: ${lower(viewing.why)}` : ""}.`,
    next ? `Next: ${lower(stepText(next, now))}.` : "No next step yet.",
  ].filter((x): x is string => !!x);
}
