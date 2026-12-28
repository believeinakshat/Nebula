// The rules behind Nebula: who needs a call, how close a buyer is to a deal, what it's worth, and who may do what.
import { GRANTS, PLANS, type Agency, type Member, type PlanId } from "./saas.ts";

export const STAGES = ["New", "Spoke", "Viewing", "Offer", "Deal"] as const;
export const DUE = 3; // days without contact before a call is due
export const QUIET = 7; // days before a buyer has gone quiet
const NEW_QUIET = 2; // a new enquiry nobody has called goes quiet sooner

export type Kind = "new" | "call" | "viewing" | "offer" | "deal" | "lost";
export type Entry = { at: number; kind: Kind; by?: string };
export type Buyer = { id: string; name: string; wants: string; value: number; source: string; agent: string | null; log: Entry[] };
export type Task = { id: string; buyer: string; what: string; due: number; done: boolean; by: string };
export type Listing = { id: string; title: string; price: number; state: "Available" | "Reserved" | "Sold" };
export type Targets = { calls: number; viewings: number; offers: number };
/** `who` is the person using Nebula right now. Empty means the platform team. */
export type Data = {
  v: 2; mine: boolean; saved: number; who: string;
  agency: { name: string; plan: PlanId; state: Agency["state"] };
  fee: number; members: Member[]; targets: Targets; buyers: Buyer[]; tasks: Task[]; listings: Listing[]; others: Agency[];
};
export type Look = "fresh" | "due" | "quiet" | "done";

const start = (at: number) => new Date(at).setHours(0, 0, 0, 0);
/** Whole calendar days between two moments. Rounding covers days that clock changes make shorter or longer. */
export const daysBetween = (from: number, to: number) => Math.max(0, Math.round((start(to) - start(from)) / 864e5));
export const has = (b: Buyer, kind: Kind) => b.log.some((e) => e.kind === kind);

export function stageOf(b: Buyer) {
  if (has(b, "deal")) return 4;
  if (has(b, "offer")) return 3;
  if (has(b, "viewing")) return 2;
  return has(b, "call") ? 1 : 0;
}

export const lastAt = (b: Buyer) => Math.max(...b.log.map((e) => e.at));
export const daysQuiet = (b: Buyer, now: number) => daysBetween(lastAt(b), now);
export const isOpen = (b: Buyer) => !has(b, "deal") && !has(b, "lost");

export function lookOf(b: Buyer, now: number): Look {
  if (!isOpen(b)) return "done";
  const days = daysQuiet(b, now);
  if (stageOf(b) === 0) return days >= NEW_QUIET ? "quiet" : "due";
  return days >= QUIET ? "quiet" : days >= DUE ? "due" : "fresh";
}

export const ago = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);

/** One plain sentence on why this buyer is where they are. */
export function reason(b: Buyer, now: number) {
  const days = daysQuiet(b, now);
  if (has(b, "lost")) return "Not buying any more";
  if (has(b, "deal")) return `Deal done ${ago(days)}`;
  if (stageOf(b) === 0) return `New enquiry ${ago(days)}, not called yet`;
  const spoke = `Last contact ${ago(days)}`;
  return { fresh: spoke, due: `${spoke}, call due`, quiet: `${spoke}, gone quiet`, done: spoke }[lookOf(b, now)];
}

/** Buyers who need a call, most urgent first: quiet ones, then whoever is closest to a deal. */
export function callList(buyers: Buyer[], now: number) {
  const rank = (b: Buyer) => (lookOf(b, now) === "quiet" ? 100 : 0) + stageOf(b) * 10 + Math.min(9, daysQuiet(b, now));
  return buyers.filter((b) => ["due", "quiet"].includes(lookOf(b, now))).sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
}

export const log = (b: Buyer, kind: Kind, at: number, by: string): Buyer => ({ ...b, log: [...b.log, { at, kind, by }] });
export const money = (n: number) => {
  const [size, sign] = n >= 999_500 ? [1e6, "M"] : n >= 1000 ? [1e3, "K"] : [1, ""];
  return `AED ${(n / size).toFixed(sign === "M" ? 1 : 0).replace(/\.0$/, "")}${sign}`;
};
export const worth = (buyers: Buyer[]) => buyers.reduce((n, b) => n + b.value, 0);
/** The agency's fee on deals closed since the first of this month. */
export function earned(buyers: Buyer[], fee: number, now: number) {
  const day = new Date(now);
  const from = new Date(day.getFullYear(), day.getMonth(), 1).getTime();
  return Math.round((worth(buyers.filter((b) => b.log.some((e) => e.kind === "deal" && e.at >= from))) * fee) / 100);
}
/** Open buyers who want this kind of home in this area and can roughly afford it. */
export const matches = (l: Listing, buyers: Buyer[]) =>
  buyers.filter((b) => isOpen(b) && b.wants.trim().toLowerCase() === l.title.trim().toLowerCase() && b.value >= l.price * 0.95);
export const dueIn = (t: Task, now: number) => (start(t.due) < start(now) ? "late" : start(t.due) === start(now) ? "today" : "later");

/** Monday, 00:00. */
export function weekStart(now: number) {
  const day = new Date(start(now));
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day.getTime();
}
const count = (buyers: Buyer[], agent: string | null, kind: Kind, from: number, to = Infinity) =>
  buyers.reduce((n, b) => n + b.log.filter((e) => e.kind === kind && (agent === null || e.by === agent) && e.at >= from && e.at < to).length, 0);

export function progress(buyers: Buyer[], agent: string, now: number) {
  const week = weekStart(now);
  return {
    calls: count(buyers, agent, "call", start(now)),
    viewings: count(buyers, agent, "viewing", week),
    offers: count(buyers, agent, "offer", week),
    deals: count(buyers, agent, "deal", 0),
  };
}

/** Calls, viewings and offers on each of the last few days, oldest first. Without an agent, it counts the whole team. */
export function activity(buyers: Buyer[], agent: string | null, now: number, days: number) {
  return Array.from({ length: days }, (_, i) => {
    const from = new Date(start(now));
    from.setDate(from.getDate() - days + 1 + i);
    const to = new Date(from);
    to.setDate(to.getDate() + 1);
    const total = (["call", "viewing", "offer"] as const).reduce((n, kind) => n + count(buyers, agent, kind, from.getTime(), to.getTime()), 0);
    return { at: from.getTime(), total };
  });
}

/** The share of open buyers who haven't gone quiet, as a whole percentage. Null when there are none. */
export function inTouch(buyers: Buyer[], now: number) {
  const open = buyers.filter(isOpen);
  if (!open.length) return null;
  return Math.floor((open.filter((b) => lookOf(b, now) !== "quiet").length / open.length) * 100);
}

export function health(touch: number | null) {
  if (touch === null) return { look: "quiet" as Look, label: "Needs help to start", next: "Nobody has added a buyer yet. Offer a setup call." };
  if (touch >= 85) return { look: "fresh" as Look, label: "Doing well", next: "Nearly every buyer is being looked after." };
  if (touch >= 60) return { look: "due" as Look, label: "Slipping", next: "Some buyers are waiting. Ask if the team needs a hand." };
  return { look: "quiet" as Look, label: "Needs help", next: "Many buyers have gone quiet. Call the agency admin." };
}

export function toCsv(buyers: Buyer[], now: number) {
  // A leading =, +, - or @ would run as a formula in Excel, so it gets a quote mark in front.
  const cell = (value: string | number) => `"${String(value).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const rows = buyers.map((b) => [b.name, b.wants, b.value, b.source, has(b, "lost") ? "Not buying" : STAGES[stageOf(b)], b.agent ?? "No agent", new Date(lastAt(b)).toLocaleDateString("en-CA"), daysQuiet(b, now)]);
  return [["Buyer", "Looking for", "Budget (AED)", "Source", "Stage", "Agent", "Last contact", "Days since"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}

const KINDS: Kind[] = ["new", "call", "viewing", "offer", "deal", "lost"];
const text = (x: unknown): x is string => typeof x === "string";
const amount = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0;
/** Checks saved data before it's used, because anything can end up in a browser's storage. */
export function read(raw: string | null): Data | null {
  try {
    const d = JSON.parse(raw ?? "null") as Data;
    const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 99;
    const states = ["active", "paused", "waiting"];
    const agency = (a: { name: string; plan: PlanId; state: string }) => text(a.name) && Object.hasOwn(PLANS, a.plan) && states.includes(a.state);
    const names = d?.members?.map((m) => m.name);
    const good =
      d?.v === 2 && typeof d.mine === "boolean" && amount(d.saved) && amount(d.fee) && agency(d.agency) &&
      names.every(text) && new Set(names).size === names.length && (d.who === "" || names.includes(d.who)) &&
      d.members.filter((m) => m.owner && m.role === "admin" && m.state === "active").length === 1 &&
      d.members.every((m) => ["agent", "admin"].includes(m.role) && ["active", "invited", "paused"].includes(m.state) && m.can.every((c) => Object.hasOwn(GRANTS, c))) &&
      whole(d.targets.calls) && whole(d.targets.viewings) && whole(d.targets.offers) &&
      d.buyers.every((b) => text(b.id) && text(b.name) && text(b.wants) && text(b.source) && amount(b.value) && (b.agent === null || names.includes(b.agent)) &&
        b.log.length > 0 && b.log.every((e) => amount(e.at) && KINDS.includes(e.kind))) &&
      d.tasks.every((t) => text(t.id) && text(t.what) && text(t.by) && amount(t.due) && typeof t.done === "boolean" && d.buyers.some((b) => b.id === t.buyer)) &&
      d.listings.every((l) => text(l.id) && text(l.title) && amount(l.price) && ["Available", "Reserved", "Sold"].includes(l.state)) &&
      d.others.every((a) => agency(a) && amount(a.agents) && amount(a.open) && amount(a.deals) && (a.touch === null || amount(a.touch)));
    return good ? d : null;
  } catch {
    return null;
  }
}
