// What changes from one kind of business to another: the words, the wishes and the reasons people give. Everything else in Sila works the same for all of them.
import { lower } from "./words.ts";

export type TradeId = "general" | "homes";
/** Something a product can have. The words for having it and for not having it, and how to spot it in a typed note. */
export type Feature = { id: string; yes: string; no: string; spot: RegExp };
export type Feel = "must" | "nice" | "avoid";
export const FEELS: Record<Feel, string> = { must: "Must have", nice: "Nice to have", avoid: "Avoid" };

type Words = {
  buyer: string; buyers: string; item: string; items: string; visit: string; visits: string; seller: string; sellers: string; firm: string; admin: string;
  /** Nobody looks after this buyer. */
  loose: string;
  stages: readonly [string, string, string, string, string];
};
export type Trade = Words & {
  id: TradeId; name: string; features: Feature[]; feels: Feel[];
  /** Fixed kinds of product, in order. Empty means the company types its own. */
  kinds: readonly string[]; kindIs: string; kindHint: string;
  areas: boolean; least: number; budgetHint: string;
  sources: string[]; waits: string[]; left: string[];
  /** What usually has to happen between an offer and a finished sale. People can change it for each one. */
  closing: string[];
  /** Why people say no. Some reasons say something about what they want, so Sila can ask about it. */
  no: Record<string, [string, Feel] | null>;
  icon: "home" | "box"; visitIcon: "home" | "calendar"; taskHint: string; noteHint: string;
};

const HOMES: Trade = {
  id: "homes", name: "Real estate", buyer: "buyer", buyers: "buyers", item: "home", items: "homes", visit: "viewing", visits: "viewings", seller: "agent", sellers: "agents", firm: "agency", admin: "Agency admin", loose: "No agent",
  stages: ["New", "Talking", "Viewing", "Offer", "Deal"],
  kinds: ["Studio", "1-bed", "2-bed", "3-bed", "4-bed", "Townhouse", "Villa"], kindIs: "Type of home", kindHint: "", areas: true, least: 50_000, budgetHint: "1500000",
  features: [
    { id: "balcony", yes: "Balcony", no: "No balcony", spot: /balcon/ }, { id: "parking", yes: "Parking", no: "No parking", spot: /parking/ },
    { id: "school", yes: "Near a school", no: "No school nearby", spot: /school/ }, { id: "metro", yes: "Near the metro", no: "Far from the metro", spot: /metro/ },
    { id: "view", yes: "Sea view", no: "No sea view", spot: /sea view/ }, { id: "road", yes: "Busy road", no: "Quiet road", spot: /(busy|main|quiet|noisy) road|traffic noise/ },
    { id: "fee", yes: "High service charge", no: "Low service charge", spot: /service charge/ },
  ],
  feels: ["must", "nice", "avoid"], sources: ["Website", "Property portal", "Referral", "Walk-in"], waits: ["Mortgage approval", "Travelling", "Thinking it over"], left: ["Bought elsewhere", "Budget changed", "Not ready yet", "Stopped answering"],
  closing: ["Offer accepted", "ID received", "Funds or mortgage confirmed", "Contract signed", "Deposit paid", "Transfer booked"],
  no: { "Too expensive": null, "Too small": null, "No balcony": ["balcony", "must"], "No parking": ["parking", "must"], "Busy road": ["road", "avoid"], "High service charge": ["fee", "avoid"], "Just not for them": null },
  icon: "home", visitIcon: "home", taskHint: "Send the floor plan", noteHint: "2-bed in Marina or JBR, up to 2.5M, needs parking, call Friday",
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const MOST = 8; // features a company can list
export const FIRST_FEATURES = ["Delivery", "Installation", "Warranty", "Monthly payments"];
/** Tidies what someone typed: no empty ones, no doubles, and none too long. */
export const tidy = (list: string[]) => list.map((x) => x.trim().replace(/\s+/g, " ").slice(0, 28).trim()).filter((x, i, all) => x && all.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i).slice(0, MOST);

const general = (names: string[]): Trade => {
  const features = names.map((yes): Feature => ({ id: yes, yes, no: `No ${lower(yes)}`, spot: new RegExp(`(?<![\\p{L}\\d])${escape(yes.toLowerCase())}`, "u") }));
  return {
    id: "general", name: "Any other business", buyer: "customer", buyers: "customers", item: "product", items: "products", visit: "meeting", visits: "meetings", seller: "salesperson", sellers: "salespeople", firm: "company", admin: "Admin", loose: "Not assigned",
    stages: ["New", "Talking", "Meeting", "Offer", "Deal"],
    kinds: [], kindIs: "What they need", kindHint: "Desks", areas: false, least: 100, budgetHint: "5000",
    features, feels: ["must", "nice"], sources: ["Website", "Referral", "Social media", "Walk-in"], waits: ["Budget approval", "Travelling", "Thinking it over"], left: ["Bought elsewhere", "Budget changed", "Not ready yet", "Stopped answering"],
    closing: ["Offer accepted", "Order confirmed", "Invoice sent", "Payment received", "Handed over"],
    no: { "Too expensive": null, "Not what they need": null, ...Object.fromEntries(features.map((f) => [f.no, [f.id, "must"]])), "Just not for them": null },
    icon: "box", visitIcon: "calendar", taskHint: "Send the price list", noteHint: "Up to 5,000, needs delivery, call Friday",
  };
};
const made = new Map<string, Trade>();
/** The words and wishes for one company. Real estate has its own fixed list, everyone else writes theirs. */
export function tradeOf(a: { type: TradeId; features: string[] }): Trade {
  if (a.type === "homes") return HOMES;
  const key = JSON.stringify(a.features);
  if (!made.has(key)) made.set(key, general(a.features));
  return made.get(key)!;
}
export const TRADES = [general(FIRST_FEATURES), HOMES] as const;
/** The platform team looks after every kind of company, so it uses the general words. */
export const ANY = TRADES[0];
