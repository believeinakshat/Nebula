// What people want, what each product has, and how well the two fit. Nothing unknown is ever treated as a yes.
import { FEELS, type Feel, type Trade } from "./trade.ts";
import { ago, daysBetween, lower, money } from "./words.ts";

/** `home` is the kind of product, such as "2-bed" or "Desks". Only real estate uses areas. Empty words and a zero budget mean nobody has asked yet. */
export type Needs = { home: string; area: string; also: string[]; value: number; feel: Record<string, Feel> };
export const STATES = ["Available", "Reserved", "Sold"] as const;
export type Listing = {
  id: string; home: string; area: string; /** Products have a name. Homes go by type and area. */ name?: string; price: number; was?: number; state: (typeof STATES)[number];
  has: Record<string, boolean>; checked: number; by: string; asked?: string;
  /** Every price it has had, oldest first. Empty until the first change. */
  prices?: { at: number; price: number; by: string }[];
};
/** A product can be sold again and again, so it's never "sold". It just isn't sold any more. */
export const stateName = (s: Listing["state"], t: Trade) => (t.areas ? s : { Available: "On sale", Reserved: "Out of stock", Sold: "Not sold now" }[s]);

export const wantsOf = (n: Needs) => [n.home, n.area].filter(Boolean).join(", ") || "Not asked yet";
export const titleOf = (l: Listing) => l.name ?? `${l.home}, ${l.area}`;
export const placeOf = (l: Listing) => l.name ?? `${l.home} in ${l.area}`;
export const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const wished = (n: Needs, feel: Feel, t: Trade) => t.features.filter((f) => n.feel[f.id] === feel).map((f) => f.yes);
export const toAsk = (n: Needs, t: Trade) => [!n.home && lower(t.kindIs), t.areas && !n.area && "area", !n.value && "budget", !t.features.some((f) => n.feel[f.id]) && t.features.length > 0 && "must-haves"].filter((x): x is string => !!x);
export const FEEL_IDS = Object.keys(FEELS) as Feel[];

export const STALE = 7; // days before a price needs another look
export const isStale = (l: Listing, now: number) => daysBetween(l.checked, now) > STALE;
export const checkedText = (l: Listing, now: number) => `${isStale(l, now) ? "Last checked" : "Checked"} ${ago(daysBetween(l.checked, now))}`;

export type Fit = { yes: string[]; no: string[]; ask: string[] };
/** Why a product suits someone, what's missing and what nobody knows yet. Null when it breaks something they insist on. */
export function fit(l: Listing, n: Needs, t: Trade): Fit | null {
  const out: Fit = { yes: [], no: [], ask: [] };
  if (!n.home) out.ask.push(t.kindIs);
  else if (same(l.home, n.home)) out.yes.push(l.home);
  else {
    // A bigger flat is still fine. The first five kinds are flats, smallest to biggest.
    const [has, want] = [t.kinds.indexOf(l.home), t.kinds.indexOf(n.home)];
    if (has < 0 || want < 0 || has >= 5 || want >= 5 || has < want) return null;
    out.yes.push(`${l.home}, bigger than asked`);
  }
  if (t.areas) {
    if (!n.area) out.ask.push("Area");
    else if (same(l.area, n.area)) out.yes.push(l.area);
    else if (n.also.some((a) => same(a, l.area))) out.yes.push(`${l.area} is fine too`);
    else return null;
  }
  if (!n.value) out.ask.push("Budget");
  else if (l.price <= n.value) out.yes.push("In budget");
  else if (l.price * 0.95 <= n.value) out.no.push(`${money(l.price - n.value)} over budget`);
  else return null;
  for (const f of t.features) {
    const feel = n.feel[f.id];
    if (!feel) continue;
    const has = l.has[f.id];
    if (has === undefined) { out.ask.push(f.yes); continue; }
    const good = has === (feel !== "avoid");
    if (!good && feel !== "nice") return null;
    (good ? out.yes : out.no).push(has ? f.yes : f.no);
  }
  return out;
}
/** Only for sorting, never shown: more reasons first, and anything nobody has checked lately last. */
export const order = (f: Fit, l: Listing, now: number) => f.yes.length - f.no.length - f.ask.length / 2 - (isStale(l, now) ? 3 : 0);
