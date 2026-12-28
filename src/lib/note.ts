// Reads one typed note with plain word rules. It isn't AI: it only finds words it knows, and nothing is saved until someone agrees.
import { same } from "./match.ts";
import type { Buyer, Data } from "./crm.ts";
import { logged } from "./steps.ts";
import { FEELS, tradeOf, type Feel, type Trade } from "./trade.ts";
import { dayFrom, dayName, money, upper } from "./words.ts";

export const AREAS = ["Dubai Marina", "JBR", "JLT", "JVC", "Business Bay", "Downtown", "Dubai Hills", "Palm Jumeirah", "Dubai Creek", "Arabian Ranches", "Damac Hills", "Al Furjan", "Sports City", "The Springs"];
const SHORT: Record<string, string> = { marina: "Dubai Marina", palm: "Palm Jumeirah", creek: "Dubai Creek", springs: "The Springs", furjan: "Al Furjan" };
const NUMBER: Record<string, number> = { one: 1, two: 2, three: 3, four: 4 };
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WHEN = new RegExp(`\\b(?:(?:by|on|this|next) )?(today|tomorrow|${DAYS.join("|")}|in (\\d+|one|two|three|four) days?|next week)\\b`, "i");
const TO_DO = /\b(call|ring|phone|follow up|send|share|book|meet|email|message|ask|check|show)\b/i;

export type Found = { home?: string; area?: string; also?: string[]; value?: number; feel: Record<string, Feel>; step?: { what: string; due: number; call: boolean }; called: boolean };

function dueOf(word: string, now: number) {
  const w = word.toLowerCase();
  if (w === "today") return dayFrom(now, 0);
  if (w === "tomorrow") return dayFrom(now, 1);
  if (w === "next week") return dayFrom(now, 7);
  const count = /^in (\w+)/.exec(w)?.[1];
  if (count) return dayFrom(now, NUMBER[count] ?? Number(count));
  return dayFrom(now, (DAYS.indexOf(w) - new Date(now).getDay() + 7) % 7 || 7); // a day's name always means the next one
}
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `more` holds what the company already uses: areas for real estate, kinds of product for everyone else. */
export function readNote(raw: string, now: number, t: Trade, more: string[] = []): Found {
  const text = raw.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();
  const out: Found = { feel: {}, called: false };
  const bits = text.split(/[;!?\n]|\.(?!\d)|,(?!\d{3})|\bbut\b|\band (?=would|likes?|prefers?|wants?|call|send|book|follow|email|share|ask)/i).map((x) => x.trim()).filter(Boolean);

  const beds = /\b(\d|one|two|three|four)[- ]?(?:bed(?:room)?s?|br|bhk)\b/i.exec(text);
  const word = /\b(studio|townhouse|villa)\b/i.exec(text)?.[1];
  const home = word ? upper(word.toLowerCase()) : beds && `${NUMBER[beds[1].toLowerCase()] ?? beds[1]}-bed`;
  if (home && t.kinds.includes(home)) out.home = home;
  if (!t.kinds.length) {
    // The first kind of product the note names, longest names first. "Desk" also finds "Desks".
    const hits = [...new Set(more.filter(Boolean))].sort((a, b) => b.length - a.length).flatMap((name) => {
      const hit = new RegExp(`(?<![\\p{L}\\d])${escape(name.toLowerCase().replace(/s$/, ""))}(?:s|es)?(?![\\p{L}\\d])`, "u").exec(text.toLowerCase());
      const bit = hit && text.slice(0, hit.index).split(/[,.;]|\bbut\b/i).at(-1)!;
      return hit && !/\b(not|avoid|no|except)\b|n't/i.test(bit!) ? [{ name, at: hit.index }] : [];
    });
    if (hits.length) out.home = hits.sort((a, b) => a.at - b.at)[0].name;
  }

  // Longest names first, so "Damac Hills" isn't read as part of something else.
  const names = [...new Map([...AREAS, ...more].filter(Boolean).map((a) => [a.toLowerCase(), a])), ...Object.entries(SHORT)].sort((a, b) => b[0].length - a[0].length);
  const spots: [number, string][] = [];
  let left = text;
  if (t.areas) for (const [find, area] of names) {
    left = left.replace(new RegExp(`(?<![\\w-])${escape(find)}(?![\\w-])`, "gi"), (hit, at: number) => {
      const bit = left.slice(0, at).split(/[,.;]|\bbut\b/i).at(-1)!;
      if (!/\b(not|avoid|no|except)\b|n't/i.test(bit)) spots.push([at, area]);
      return "#".repeat(hit.length);
    });
  }
  const areas = [...new Set(spots.sort((a, b) => a[0] - b[0]).map(([, a]) => a))];
  if (areas.length) { out.area = areas[0]; if (areas[1]) out.also = areas.slice(1); }

  const sums = [...text.matchAll(/\b(\d+(?:\.\d+)?) ?(m|mn|mil|million|k|thousand)\b/gi)].map((x) => Number(x[1]) * (/^m/i.test(x[2]) ? 1e6 : 1e3));
  sums.push(...[...text.matchAll(/\b(\d{1,3}(?:,\d{3})+|\d{6,9})\b/g)].map((x) => Number(x[1].replaceAll(",", ""))));
  // Small sums could be anything, so they only count next to a word about money.
  if (t.least < 50_000) sums.push(...[...text.matchAll(/\b(?:aed|dhs?|budget(?: is| of)?|up to|under|below|max(?:imum)?|around|about) ?(\d{3,5})\b(?![,.]?\d| ?(?:k|m|days?|people|units?|pieces?)\b)/gi)].map((x) => Number(x[1])));
  const value = Math.round(Math.max(0, ...sums));
  if (value >= t.least && value <= 999_999_999) out.value = value;

  for (const bit of bits) for (const f of t.features) {
    const low = bit.toLowerCase();
    if (!f.spot.test(low)) continue;
    if (/(doesn't|don't|does not|do not) (need|mind|care)|no need|not (needed|important)|fine with|ok(ay)? with/.test(low)) continue;
    if (f.id === "road" || f.id === "fee") out.feel[f.id] = "avoid";
    else if (/\bavoid|hates?\b|(doesn't|don't) want/.test(low)) { if (t.feels.includes("avoid")) out.feel[f.id] = "avoid"; }
    else if (!/\b(no|without)\b/.test(low)) out.feel[f.id] = /\b(must|needs?|has to|have to|essential)\b/.test(low) ? "must" : "nice";
  }

  for (const bit of bits) {
    const [when, act] = [WHEN.exec(bit), TO_DO.exec(bit)];
    if (!when || !act || out.step) continue;
    const what = bit.slice(act.index).replace(WHEN, "").replace(/\s+/g, " ").trim().slice(0, 60);
    out.step = { what: upper(what), due: dueOf(when[1], now), call: /^(call|ring|phone|follow up)$/i.test(act[1]) };
  }
  out.called = bits.some((x) => /\b(called|spoke|talked|rang|phoned)\b/i.test(x) && !/n't|\bnot\b/i.test(x)) && !/no answer|voicemail|(didn't|did not) (answer|pick)/i.test(text);
  return out;
}

/** The buyer a note names. More than one, or none, means someone has to choose. */
export function whoIn(text: string, buyers: Buyer[]) {
  const hits = buyers.filter((b) => new RegExp(`(?<![\\p{L}\\d])${escape(b.name)}(?![\\p{L}\\d])`, "iu").test(text));
  return hits.length === 1 ? hits[0] : null;
}

export type Change = { key: string; name: string; from: string; to: string };
const none = "Not asked yet";
/** Everything the note would change, with what's there now. Things already known don't show up. */
export function changes(b: Buyer, f: Found, now: number, t: Trade): Change[] {
  const list: (Change | false | "" | 0 | undefined)[] = [
    f.called && { key: "called", name: "Log", from: "", to: "Call today" },
    f.home && f.home !== b.home && { key: "home", name: t.areas ? "Home" : "Needs", from: b.home || none, to: f.home },
    f.area && !same(f.area, b.area) && { key: "area", name: "Area", from: b.area || none, to: f.area },
    f.also && f.also.some((a) => !b.also.some((x) => same(a, x))) && { key: "also", name: "Also fine", from: b.also.join(", ") || none, to: [...new Set([...b.also, ...f.also])].join(", ") },
    f.value && f.value !== b.value && { key: "value", name: "Budget", from: b.value ? money(b.value) : none, to: money(f.value) },
    ...t.features.map(({ id: x, yes: name }) => f.feel[x] && f.feel[x] !== b.feel[x] && { key: `has ${x}`, name, from: b.feel[x] ? FEELS[b.feel[x]] : none, to: FEELS[f.feel[x]] }),
    f.step && { key: "step", name: "Next step", from: "", to: `${f.step.what}, ${dayName(f.step.due, now)}` },
  ];
  return list.filter((x): x is Change => !!x);
}

/** Saves only the changes that were agreed to, and keeps the note as it was typed. */
export function saveNote(d: Data, id: string, f: Found, keys: string[], text: string, at: number, by: string): Data {
  const yes = (k: string) => keys.includes(k);
  const next = yes("called") ? logged(d, id, "call", at, by) : d;
  const buyers = next.buyers.map((b): Buyer => (b.id !== id ? b : {
    ...b, home: yes("home") ? f.home! : b.home, area: yes("area") ? f.area! : b.area, value: yes("value") ? f.value! : b.value,
    also: yes("also") ? [...new Set([...b.also, ...f.also!])] : b.also,
    feel: { ...b.feel, ...Object.fromEntries(tradeOf(d.agency).features.filter(({ id: x }) => yes(`has ${x}`) && f.feel[x]).map(({ id: x }) => [x, f.feel[x]])) },
    notes: [...b.notes, { at, by, text: text.trim() }],
  }));
  const agent = d.buyers.find((b) => b.id === id)?.agent ?? by;
  const tasks = yes("step") ? [...next.tasks, { id: crypto.randomUUID(), buyer: id, what: f.step!.what, due: f.step!.due, done: false, by: agent, call: f.step!.call }] : next.tasks;
  return { ...next, buyers, tasks };
}
