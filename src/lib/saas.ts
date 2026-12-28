// The business side: plans, seats, and what each person in a company may do.
import type { Trade, TradeId } from "./trade.ts";


/** Example prices. Nothing in this demo takes a payment. */
export const PLANS = {
  starter: { name: "Starter", price: 490, seats: 3, says: "For a small team finding its feet." },
  growth: { name: "Growth", price: 1490, seats: 10, says: "For a company with a few busy salespeople." },
  scale: { name: "Scale", price: 3990, seats: 40, says: "For several teams under one roof." },
} as const;
export type PlanId = keyof typeof PLANS;
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

export const GRANTS = {
  add: (t: Trade) => `Add ${t.buyers}`,
  deal: () => "Record deals",
  listings: (t: Trade) => `Add and update ${t.items}`,
  seeAll: (t: Trade) => `See the whole team's ${t.buyers}`,
  export: (t: Trade) => `Download ${t.buyers}`,
};
export type Grant = keyof typeof GRANTS;
export const EVERYDAY: Grant[] = ["add", "deal"];

/** `id` and `email` only exist for real accounts. */
export type Member = { id?: string; email?: string; name: string; role: "agent" | "admin"; owner: boolean; state: "active" | "invited" | "paused"; can: Grant[] };
export type Agency = { id?: string; name: string; type: TradeId; plan: PlanId; state: "active" | "paused" | "waiting"; agents: number; open: number; touch: number | null; deals: number };

/** Admins may do everything. Agents may do what their admin switched on. */
export const may = (m: Member, what: Grant) => m.role === "admin" || m.can.includes(what);
/** Invited people hold a seat too, so nobody accepts an invite and finds the plan full. */
export const seatsUsed = (members: Member[]) => members.filter((m) => m.state !== "paused").length;
export const fits = (members: Member[], plan: PlanId) => seatsUsed(members) <= PLANS[plan].seats;
export const hasRoom = (members: Member[], plan: PlanId) => seatsUsed(members) < PLANS[plan].seats;
/** What the platform earns each month. Only active agencies pay. */
export const monthly = (agencies: { plan: PlanId; state: Agency["state"] }[]) =>
  agencies.reduce((n, a) => n + (a.state === "active" ? PLANS[a.plan].price : 0), 0);
