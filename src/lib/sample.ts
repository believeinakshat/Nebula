import type { Listing } from "./match.ts";
import type { Buyer, Data, Entry, Kind, Task, Viewing } from "./crm.ts";
import { EVERYDAY, type Agency, type Member } from "./saas.ts";
import { agentMark, buyerMark, type Score } from "./score.ts";
import { month } from "./closing.ts";
import { FIRST_FEATURES, tradeOf, type Feel, type TradeId } from "./trade.ts";
import { dayFrom } from "./words.ts";

// Made-up people. Each line is: name, what they want, budget, where they came from, agent, then what happened and how many days ago.
type Extra = Record<string, { also?: string[]; feel?: Record<string, Feel>; why?: string; wait?: [string, number]; from?: string }>;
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
  ["Sofia", "Villa, The Springs", 5100000, "Referral", "Nadia", "new 13, call 12 Omar, call 9 Omar, call 6 Omar, call 3, call 1"],
  ["Jonas", "1-bed, Dubai Marina", 1600000, "Property portal", "Nadia", "new 30, call 28, viewing 19, call 14, offer 10, call 7, deal 3"],
  ["Aisha", "1-bed, Dubai Hills", 1300000, "Website", null, "new 3"],
  ["Ben", "2-bed, Al Furjan", 1200000, "Walk-in", null, "new 0"],
  ["Dina", "1-bed, Business Bay", 1100000, "Website", "Omar", "new 26, call 25, call 19, lost 12"],
  ["Karl", "2-bed, Downtown", 2700000, "Property portal", "Nadia", "new 31, call 30, viewing 24, call 18, lost 15"],
  ["Noor", "Studio, JLT", 700000, "Website", "Omar", "new 23, call 22, lost 11"],
];
/** More about some of them: other areas that are fine, what matters, and why they left or are waiting. */
const MORE: Extra = {
  Maya: { also: ["JBR"], feel: { parking: "must", view: "nice", fee: "avoid" } },
  Priya: { also: ["JLT"], feel: { metro: "nice", balcony: "nice" } },
  Lena: { feel: { school: "must", parking: "nice", road: "avoid" } },
  Rohan: { feel: { parking: "must" } },
  Yusuf: { feel: { metro: "must" } },
  Ravi: { wait: ["Mortgage approval", 5] },
  Sofia: { feel: { school: "must" }, from: "Omar" },
  Dina: { why: "Budget changed" }, Karl: { why: "Bought elsewhere" }, Noor: { why: "Stopped answering" },
};

/** The same people as customers of an office supplier, so both samples tell the same story. Each is: what they need, and their budget. */
const NEEDS: Record<string, [string, number]> = {
  Maya: ["Desks", 19_000], Rohan: ["Meeting room", 84_000], Priya: ["Chairs", 9_500], Tom: ["Printer", 3_800], Lena: ["Meeting room", 46_000], Hana: ["Desks", 26_000], Yusuf: ["Coffee machine", 14_000],
  Chen: ["Phone booth", 23_000], Elif: ["Printer", 3_200], Marco: ["Phone booth", 15_000], Ines: ["Meeting room", 68_000], Ravi: ["Chairs", 11_000], Sofia: ["Lounge", 51_000], Jonas: ["Chairs", 16_000],
  Aisha: ["Chairs", 6_500], Ben: ["Lounge", 12_000], Dina: ["Coffee machine", 11_000], Karl: ["Meeting room", 27_000], Noor: ["Printer", 3_000],
};
const MORE_GENERAL: Extra = {
  Maya: { feel: { Delivery: "must", "Monthly payments": "nice" } }, Priya: { feel: { Warranty: "nice", "Monthly payments": "nice" } }, Lena: { feel: { Installation: "must", Delivery: "nice" } },
  Rohan: { feel: { Installation: "must" } }, Yusuf: { feel: { Warranty: "must" } }, Ravi: { wait: ["Budget approval", 5] }, Sofia: { feel: { Installation: "must" }, from: "Omar" },
  Dina: { why: "Budget changed" }, Karl: { why: "Bought elsewhere" }, Noor: { why: "Stopped answering" },
};

/** Phone numbers come from the range Ofcom keeps free for films and books, and example.com belongs to nobody, so nobody real gets a call. */
const contact = (name: string, i: number) => (name === "Ben" ? {} : { phone: `+44 7700 900${101 + i}`, ...(i % 3 !== 1 && { email: `${name.toLowerCase()}@example.com` }) });
/** What each offer was for: real estate first, then the office supplier. */
const AMOUNTS: Record<string, [number, number]> = { Rohan: [4_050_000, 82_000], Ines: [6_600_000, 66_000], Hana: [2_550_000, 25_000], Jonas: [1_580_000, 15_500] };

/** A made-up company to look around in: an office supplier, or an estate agency. */
export function sample(now: number, type: TradeId = "general"): Data {
  const estate = type === "homes";
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const when = (days: number, order: number) => {
    if (days === 0) return Math.max(midnight, now - (9 - order) * 6e5);
    const day = new Date(midnight);
    day.setDate(day.getDate() - days);
    return day.getTime() + (10 + order) * 36e5;
  };
  const buyers = PEOPLE.map(([name, wants, budget, from1, agent, story], i): Buyer => {
    const [home, area = ""] = estate ? wants.split(", ") : [NEEDS[name][0]];
    const value = estate ? budget : NEEDS[name][1];
    const source = !estate && from1 === "Property portal" ? "Social media" : from1;
    const { also = [], feel = {}, why, wait, from } = (estate ? MORE : MORE_GENERAL)[name] ?? {};
    return {
    id: `s${i}`, name, home, area, also: [...also], feel: { ...feel }, value, source, agent, notes: [],
    ...(wait && { wait: { why: wait[0], until: dayFrom(now, wait[1]) } }), ...(from && { handed: { from, at: when(4, 0) } }),
    ...contact(name, i), ...(name === "Ines" && { expect: month(now), closing: tradeOf({ type, features: [] }).closing.map((what, n) => (n < 2 ? { what, at: when(1, n), by: "Nadia" } : { what })) }), ...(name === "Rohan" && { expect: month(now, 1) }),
    log: story.split(", ").map((part, order): Entry => {
      const [kind, days, by = agent] = part.split(" ");
      return { at: when(Number(days), order), kind: kind as Kind, ...(by && kind !== "new" && { by }), ...(kind === "lost" && why && { why }), ...(kind === "offer" && { amount: AMOUNTS[name][estate ? 0 : 1] }) };
    }),
    };
  });
  const day = (n: number) => dayFrom(now, n);
  const id = (name: string) => buyers.find((b) => b.name === name)!.id;
  const tasks = (estate ? TASKS : TASKS_GENERAL).map(([buyer, what, due, by], i): Task => ({ id: `t${i}`, buyer: id(buyer), what, due: day(due), done: false, by }));
  const listings = (estate ? LISTINGS : PRODUCTS).map(([title, price, state, checked, by, has, more], i): Listing => {
    const [home, second] = title.split(", ");
    return { id: `l${i}`, home, ...(estate ? { area: second } : { area: "", name: second }), price, state, checked: when(checked, 0), by, has: { ...has }, ...more, ...(more?.was && { prices: [{ at: when(40, 0), price: more.was, by }, { at: when(checked, 0), price, by }] }) };
  });
  const viewings = VIEWINGS.map(([buyer, home, days, hour, by, more], i): Viewing => ({ id: `v${i}`, buyer: id(buyer), listing: listings[home].id, at: day(days) + hour * 36e5, by, state: "booked", ...more, ...(!estate && more?.why && { why: "No installation" }) }));
  const data: Data = {
    v: 4, mine: false, saved: now, who: "Sara", agency: { name: estate ? "Blue Dhow Homes" : "Blue Dhow Office", plan: "growth", state: "active", type, features: estate ? [] : [...FIRST_FEATURES] }, fee: 2,
    members: MEMBERS.map((m) => ({ ...m, can: [...m.can] })), targets: { calls: 3, viewings: 2, offers: 1 }, buyers, tasks, viewings, listings, others: OTHERS.map((a) => ({ ...a })),
  };
  const scored = ([n, next, ...why]: Scored, mark: string): Score => ({ n, why, next, at: now, mark });
  const [scores, work] = estate ? [SCORES, WORK] : [SCORES_GENERAL, WORK_GENERAL];
  data.scores = {
    buyers: Object.fromEntries(buyers.flatMap((b) => (scores[b.name] ? [[b.id, scored(scores[b.name], buyerMark(b, data))]] : []))),
    agents: Object.fromEntries(Object.entries(work).map(([name, x]) => [name, scored(x, agentMark(name, data))])),
  };
  return data;
}

type Scored = [number, string, ...string[]];
// Example scores, written in advance for the demo. The demo never calls Claude. Each is: score, what to do next, then the reasons.
const SCORES: Record<string, Scored> = {
  Maya: [61, "Call and offer the 2-bed in JBR, which has a balcony.", "Four calls and a viewing in three weeks.", "Said no to the last flat because it had no balcony.", "No contact for 8 days."],
  Rohan: [88, "Send the offer letter today.", "Made an offer yesterday.", "Regular calls for three weeks.", "The offer letter hasn't gone out yet."],
  Priya: [72, "Ask how they feel about the walk to the metro.", "Has a viewing booked for today.", "Four calls in two weeks.", "Hasn't seen a home yet."],
  Tom: [48, "Call today and ask which other areas would work.", "Knows what they want: a studio in Business Bay.", "Nobody has called yet.", "No studio there is on offer right now."],
  Lena: [70, "Book a viewing of the 3-bed in Downtown.", "Four calls in a week, the last one today.", "A 3-bed in Downtown fits the budget and is near a school.", "Nothing is planned next."],
  Yusuf: [64, "Call and settle the mortgage question.", "Liked the JLT flat, which is near the metro.", "Nobody has spoken to them in the 5 days since.", "The mortgage is still an open question."],
  Chen: [27, "Call and ask if they'd look at other areas.", "Four calls but no viewing.", "No contact for 11 days.", "No townhouse is on offer."],
  Elif: [22, "Call today, before another agency does.", "Waiting 4 days for a first call.", "No studio is on offer right now."],
  Marco: [34, "Call and ask what has changed.", "Three calls but no viewing.", "No contact for 9 days.", "Nothing on offer in Dubai Creek."],
  Ines: [91, "Check the paperwork tomorrow, as planned.", "Made an offer 2 days ago.", "Talked today.", "The paperwork still needs checking."],
  Ravi: [55, "Check in when the mortgage answer is due.", "Saw a home yesterday.", "Waiting for mortgage approval.", "Nothing on offer in Sports City."],
  Sofia: [52, "Ask which other areas they'd consider for a villa.", "Five calls in two weeks, the last one yesterday.", "No viewing yet.", "No villa in The Springs is on offer."],
  Aisha: [30, "Give them to an agent today.", "Enquired 3 days ago and nobody has called.", "Nobody is looking after them."],
  Ben: [41, "Give them to an agent while the visit is fresh.", "Walked in today.", "No agent yet.", "Nothing on offer in Al Furjan."],
};
const WORK: Record<string, Scored> = {
  Sara: [73, "Plan a call together with the buyer who went quiet.", "Calls most new buyers within a day or two.", "A deal and a new offer in the last week.", "One open buyer has gone quiet."],
  Omar: [36, "Go through the quiet buyers together and plan a call with each.", "Three of four open buyers have gone quiet.", "One enquiry has waited 4 days for a first call.", "Got one buyer to a viewing they liked."],
  Nadia: [84, "Talk through what would get the last buyer to a viewing.", "No open buyer has gone quiet.", "A deal and a new offer in the last few days.", "One buyer has had no viewing after several calls."],
};
const SCORES_GENERAL: Record<string, Scored> = {
  Maya: [61, "Call and offer the standing desks, which come with installation.", "Four calls and a meeting in three weeks.", "Said no to the oak desks because nobody installs them.", "No contact for 8 days."],
  Rohan: [88, "Send the offer letter today.", "Got an offer yesterday.", "Regular calls for three weeks.", "The offer letter hasn't gone out yet."],
  Priya: [72, "Ask how they feel about paying in one go.", "Has a meeting booked for today.", "Four calls in two weeks.", "The chairs don't come with monthly payments."],
  Tom: [48, "Call today and ask what the printer has to do.", "Knows what they want: a printer.", "Nobody has called yet.", "No printer is on sale right now."],
  Lena: [70, "Book a meeting about the table and screen.", "Four calls in a week, the last one today.", "The meeting table and screen fits the budget and comes installed.", "Nothing is planned next."],
  Yusuf: [64, "Call and settle the service question.", "Liked the coffee machine at the meeting.", "Nobody has spoken to them in the 5 days since.", "The service contract is still an open question."],
  Chen: [27, "Call and ask if something else would do.", "Four calls but no meeting.", "No contact for 11 days.", "No phone booth is on sale."],
  Elif: [22, "Call today, before another supplier does.", "Waiting 4 days for a first call.", "No printer is on sale right now."],
  Marco: [34, "Call and ask what has changed.", "Three calls but no meeting.", "No contact for 9 days.", "No phone booth is on sale."],
  Ines: [91, "Check the paperwork tomorrow, as planned.", "Got an offer 2 days ago.", "Talked today.", "The paperwork still needs checking."],
  Ravi: [58, "Check in when the budget answer is due.", "Had a meeting yesterday.", "The mesh chairs fit the budget.", "Waiting for budget approval."],
  Sofia: [52, "Ask what the lounge has to include.", "Five calls in two weeks, the last one yesterday.", "No meeting yet.", "No lounge furniture is on sale."],
  Aisha: [30, "Give them to a salesperson today.", "Got in touch 3 days ago and nobody has called.", "Nobody is looking after them."],
  Ben: [41, "Give them to a salesperson while the visit is fresh.", "Walked in today.", "Not assigned to anyone yet.", "No lounge furniture is on sale."],
};
const WORK_GENERAL: Record<string, Scored> = {
  Sara: [73, "Plan a call together with the customer who went quiet.", "Calls most new customers within a day or two.", "A deal and a new offer in the last week.", "One open customer has gone quiet."],
  Omar: [36, "Go through the quiet customers together and plan a call with each.", "Three of four open customers have gone quiet.", "One enquiry has waited 4 days for a first call.", "Got one customer to a meeting that went well."],
  Nadia: [84, "Talk through what would get the last customer to a meeting.", "No open customer has gone quiet.", "A deal and a new offer in the last few days.", "One customer has had no meeting after several calls."],
};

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
  ["Yusuf", "Ask about the mortgage", 0, "Omar"],
  ["Ines", "Check the paperwork", 1, "Nadia"],
];
const TASKS_GENERAL: typeof TASKS = [
  ["Rohan", "Send the offer letter", 0, "Sara"],
  ["Maya", "Share two more desk sets", -1, "Sara"],
  ["Yusuf", "Ask about the service contract", 0, "Omar"],
  ["Ines", "Check the paperwork", 1, "Nadia"],
];
// What and where, price, status, days since someone checked it, who checked, and what it has. Anything left out isn't known.
const LISTINGS: [string, number, Listing["state"], number, string, Listing["has"], Partial<Listing>?][] = [
  ["2-bed, Dubai Marina", 1_850_000, "Available", 2, "Sara", { balcony: false, parking: true, view: true, fee: false }],
  ["Villa, Arabian Ranches", 4_100_000, "Reserved", 3, "Sara", { parking: true, school: true, road: false }],
  ["1-bed, JVC", 890_000, "Available", 1, "Sara", { balcony: true, parking: true, metro: false, road: false }],
  ["3-bed, Downtown", 3_300_000, "Available", 3, "Layla", { balcony: true, parking: true, school: true, road: false, fee: true }, { was: 3_450_000 }],
  ["2-bed, JLT", 1_350_000, "Available", 12, "Layla", { metro: true, parking: true, view: false }, { asked: "Omar" }],
  ["2-bed, JBR", 1_950_000, "Available", 4, "Sara", { balcony: true, parking: true, view: true }],
  ["2-bed, Dubai Hills", 2_600_000, "Sold", 5, "Sara", { balcony: true, parking: true, school: true }],
];
const PRODUCTS: typeof LISTINGS = [
  ["Desks, Oak desk set", 18_500, "Available", 2, "Sara", { Delivery: true, Installation: false, "Monthly payments": true }],
  ["Meeting room, Glass meeting room", 82_000, "Reserved", 3, "Sara", { Delivery: true, Installation: true, Warranty: true }],
  ["Chairs, Mesh chair set", 8_900, "Available", 1, "Sara", { Delivery: true, Warranty: true, "Monthly payments": false }],
  ["Meeting room, Meeting table and screen", 45_000, "Available", 3, "Layla", { Delivery: true, Installation: true, Warranty: true }, { was: 48_000 }],
  ["Coffee machine, Bean-to-cup machine", 13_500, "Available", 12, "Layla", { Delivery: true, Warranty: true }, { asked: "Omar" }],
  ["Desks, Standing desk set", 19_500, "Available", 4, "Sara", { Delivery: true, Installation: true, Warranty: true }],
  ["Desks, Walnut desk set", 26_000, "Sold", 5, "Sara", { Delivery: true, Installation: true }],
];
// Buyer, which home or product above, days from now, hour, who shows it, and how it went.
const VIEWINGS: [string, number, number, number, string, Partial<Viewing>?][] = [
  ["Maya", 0, -8, 12, "Sara", { state: "done", said: "no", why: "No balcony" }],
  ["Yusuf", 4, -5, 17, "Omar", { state: "done", said: "liked" }],
  ["Priya", 2, 0, 16, "Sara"],
];
/** Other made-up companies on the platform. Only totals, because the platform team never sees a customer. */
const OTHERS: Agency[] = [
  { name: "Tall Palm Estates", type: "homes", plan: "scale", state: "active", agents: 19, open: 142, touch: 93, deals: 21 },
  { name: "Coral Gate Fitness", type: "general", plan: "growth", state: "active", agents: 4, open: 18, touch: 67, deals: 3 },
  { name: "Red Dune Motors", type: "general", plan: "growth", state: "active", agents: 6, open: 31, touch: 48, deals: 2 },
  { name: "Lantern Homes", type: "homes", plan: "starter", state: "waiting", agents: 1, open: 0, touch: null, deals: 0 },
];
