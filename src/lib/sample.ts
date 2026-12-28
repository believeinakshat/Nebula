import type { Buyer, Data, Entry, Kind, Listing, Task } from "./nebula.ts";
import { EVERYDAY, type Agency, type Member } from "./saas.ts";

// Made-up people. Each line is: name, what they want, budget, where they came from, agent, then what happened and how many days ago.
const PEOPLE: [string, string, number, string, string | null, string][] = [
  ["Maya", "2-bed, Dubai Marina", 1900000, "Website", "Sara", "new 20, call 20, call 18, call 15, call 12, viewing 8"],
  ["Rohan", "Villa, Arabian Ranches", 4200000, "Referral", "Sara", "new 21, call 20, call 17, viewing 13, call 10, call 6, call 3, offer 1"],
  ["Priya", "1-bed, JVC", 950000, "Property portal", "Sara", "new 14, call 13, call 9, call 8, call 4"],
  ["Tom", "Studio, Business Bay", 780000, "Website", "Sara", "new 0"],
  ["Lena", "3-bed, Downtown", 3400000, "Property portal", "Sara", "new 8, call 7, call 5, call 2, call 0"],
  ["Hana", "2-bed, Dubai Hills", 2600000, "Referral", "Sara", "new 34, call 30, viewing 22, call 16, offer 12, call 8, deal 5"],
  ["Yusuf", "2-bed, JLT", 1400000, "Walk-in", "Omar", "new 17, call 16, call 13, call 10, viewing 5"],
  ["Chen", "Townhouse, Damac Hills", 2300000, "Property portal", "Omar", "new 20, call 19, call 18, call 14, call 11"],
  ["Elif", "Studio, JVC", 620000, "Website", "Omar", "new 4"],
  ["Marco", "1-bed, Dubai Creek", 1500000, "Property portal", "Omar", "new 15, call 15, call 12, call 9"],
  ["Ines", "3-bed, Palm Jumeirah", 6800000, "Referral", "Nadia", "new 19, call 18, call 15, viewing 9, call 6, call 4, offer 2, call 0"],
  ["Ravi", "2-bed, Sports City", 1100000, "Website", "Nadia", "new 9, call 9, call 7, call 5, viewing 1"],
  ["Sofia", "Villa, The Springs", 5100000, "Referral", "Nadia", "new 13, call 12, call 9, call 6, call 3, call 1"],
  ["Jonas", "1-bed, Dubai Marina", 1600000, "Property portal", "Nadia", "new 30, call 28, viewing 19, call 14, offer 10, call 7, deal 3"],
  ["Aisha", "1-bed, Dubai Hills", 1300000, "Website", null, "new 3"],
  ["Ben", "2-bed, Al Furjan", 1200000, "Walk-in", null, "new 0"],
];

export function sample(now: number): Data {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const when = (days: number, order: number) => {
    if (days === 0) return Math.max(midnight, now - (9 - order) * 6e5);
    const day = new Date(midnight);
    day.setDate(day.getDate() - days);
    return day.getTime() + (10 + order) * 36e5;
  };
  const buyers = PEOPLE.map(([name, wants, value, source, agent, story], i): Buyer => ({
    id: `s${i}`, name, wants, value, source, agent,
    log: story.split(", ").map((part, order): Entry => {
      const [kind, days] = part.split(" ");
      return { at: when(Number(days), order), kind: kind as Kind, ...(agent && kind !== "new" && { by: agent }) };
    }),
  }));
  const day = (n: number) => { const x = new Date(midnight); x.setDate(x.getDate() + n); return x.getTime(); };
  const id = (name: string) => buyers.find((b) => b.name === name)!.id;
  const tasks = TASKS.map(([buyer, what, due, by], i): Task => ({ id: `t${i}`, buyer: id(buyer), what, due: day(due), done: false, by }));
  const listings = LISTINGS.map(([title, price, state], i): Listing => ({ id: `l${i}`, title, price, state }));
  return {
    v: 2, mine: false, saved: now, who: "Sara", agency: { name: "Blue Dhow Homes", plan: "growth", state: "active" }, fee: 2,
    members: MEMBERS.map((m) => ({ ...m, can: [...m.can] })), targets: { calls: 3, viewings: 2, offers: 1 }, buyers, tasks, listings, others: OTHERS.map((a) => ({ ...a })),
  };
}

const MEMBERS: Member[] = [
  { name: "Layla", role: "admin", owner: true, state: "active", can: [] },
  { name: "Sara", role: "agent", owner: false, state: "active", can: [...EVERYDAY, "listings"] },
  { name: "Omar", role: "agent", owner: false, state: "active", can: EVERYDAY },
  { name: "Nadia", role: "agent", owner: false, state: "active", can: [...EVERYDAY, "seeAll"] },
];
// Buyer, what to do, days from now, who does it.
const TASKS: [string, string, number, string][] = [
  ["Rohan", "Send the offer letter", 0, "Sara"],
  ["Maya", "Share two more flats", -1, "Sara"],
  ["Lena", "Book a viewing for Saturday", 2, "Sara"],
  ["Yusuf", "Ask about the mortgage", 0, "Omar"],
  ["Ines", "Check the paperwork", 1, "Nadia"],
];
const LISTINGS: [string, number, Listing["state"]][] = [
  ["2-bed, Dubai Marina", 1_850_000, "Available"],
  ["Villa, Arabian Ranches", 4_100_000, "Reserved"],
  ["1-bed, JVC", 890_000, "Available"],
  ["3-bed, Downtown", 3_300_000, "Available"],
  ["2-bed, JLT", 1_350_000, "Available"],
  ["2-bed, Dubai Hills", 2_600_000, "Sold"],
];
/** Other made-up agencies on the platform. Only totals, because the platform team never sees a buyer. */
const OTHERS: Agency[] = [
  { name: "Tall Palm Estates", plan: "scale", state: "active", agents: 19, open: 142, touch: 93, deals: 21 },
  { name: "Coral Gate Realty", plan: "growth", state: "active", agents: 4, open: 18, touch: 67, deals: 3 },
  { name: "Red Dune Realty", plan: "growth", state: "active", agents: 6, open: 31, touch: 48, deals: 2 },
  { name: "Lantern Homes", plan: "starter", state: "waiting", agents: 1, open: 0, touch: null, deals: 0 },
];
