// What buyers want, what each home has, and how well the two fit. Nothing unknown is ever treated as a yes.
import { ago, daysBetween, money } from "./words.ts";

export const HOMES = ["Studio", "1-bed", "2-bed", "3-bed", "4-bed", "Townhouse", "Villa"] as const;
const FLATS = 5; // the first five are flats, smallest to biggest
export type Home = (typeof HOMES)[number];

/** Each feature in words: when a home has it, and when it doesn't. */
export const FEATURES = {
  balcony: ["Balcony", "No balcony"], parking: ["Parking", "No parking"], school: ["Near a school", "No school nearby"], metro: ["Near the metro", "Far from the metro"],
  view: ["Sea view", "No sea view"], road: ["Busy road", "Quiet road"], fee: ["High service charge", "Low service charge"],
} as const;
export type Feature = keyof typeof FEATURES;
export const FEATURE_IDS = Object.keys(FEATURES) as Feature[];
export const FEELS = { must: "Must have", nice: "Nice to have", avoid: "Avoid" } as const;
export type Feel = keyof typeof FEELS;

/** Empty words and a zero budget mean nobody has asked yet. */
export type Needs = { home: Home | ""; area: string; also: string[]; value: number; feel: Partial<Record<Feature, Feel>> };
export type Listing = {
  id: string; home: Home; area: string; price: number; was?: number; state: "Available" | "Reserved" | "Sold";
  has: Partial<Record<Feature, boolean>>; checked: number; by: string; asked?: string;
};

export const wantsOf = (n: Needs) => [n.home, n.area].filter(Boolean).join(", ") || "Not asked yet";
export const titleOf = (l: Listing) => `${l.home}, ${l.area}`;
export const placeOf = (l: Listing) => `${l.home} in ${l.area}`;
export const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const wished = (n: Needs, feel: Feel) => FEATURE_IDS.filter((f) => n.feel[f] === feel).map((f) => FEATURES[f][0]);
export const toAsk = (n: Needs) => [!n.home && "type of home", !n.area && "area", !n.value && "budget", !Object.keys(n.feel).length && "must-haves"].filter((x): x is string => !!x);

export const STALE = 7; // days before a listing needs another look
export const isStale = (l: Listing, now: number) => daysBetween(l.checked, now) > STALE;
export const checkedText = (l: Listing, now: number) => `${isStale(l, now) ? "Last checked" : "Checked"} ${ago(daysBetween(l.checked, now))}`;

export type Fit = { yes: string[]; no: string[]; ask: string[] };
/** Why a home suits a buyer, what's missing and what nobody knows yet. Null when it breaks something they insist on. */
export function fit(l: Listing, n: Needs): Fit | null {
  const out: Fit = { yes: [], no: [], ask: [] };
  if (!n.home) out.ask.push("Type of home");
  else if (l.home === n.home) out.yes.push(l.home);
  else {
    const [has, want] = [HOMES.indexOf(l.home), HOMES.indexOf(n.home)];
    if (has >= FLATS || want >= FLATS || has < want) return null;
    out.yes.push(`${l.home}, bigger than asked`);
  }
  if (!n.area) out.ask.push("Area");
  else if (same(l.area, n.area)) out.yes.push(l.area);
  else if (n.also.some((a) => same(a, l.area))) out.yes.push(`${l.area} is fine too`);
  else return null;
  if (!n.value) out.ask.push("Budget");
  else if (l.price <= n.value) out.yes.push("In budget");
  else if (l.price * 0.95 <= n.value) out.no.push(`${money(l.price - n.value)} over budget`);
  else return null;
  for (const f of FEATURE_IDS) {
    const feel = n.feel[f];
    if (!feel) continue;
    const has = l.has[f];
    if (has === undefined) { out.ask.push(FEATURES[f][0]); continue; }
    const good = has === (feel !== "avoid");
    if (!good && feel !== "nice") return null;
    (good ? out.yes : out.no).push(FEATURES[f][has ? 0 : 1]);
  }
  return out;
}
/** Only for sorting, never shown: more reasons first, and homes nobody has checked lately last. */
export const order = (f: Fit, l: Listing, now: number) => f.yes.length - f.no.length - f.ask.length / 2 - (isStale(l, now) ? 3 : 0);
