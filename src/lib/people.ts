// Reaching people, spotting the same person twice, bringing in a list, and sharing customers out fairly.
import { isOpen, type Buyer, type Data } from "./crm.ts";
import { same } from "./match.ts";
import { assign } from "./steps.ts";
import type { Trade } from "./trade.ts";

export const digits = (phone: string) => phone.replace(/\D/g, "");
/** Long enough to be a real number, and made only of things a number can have. */
export const goodPhone = (phone: string) => /^[+\d\s().-]*$/.test(phone) && digits(phone).length >= 7 && digits(phone).length <= 15;
export const goodEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
/** With the country code, which WhatsApp needs. A number that starts with a single 0 is taken as one from the UAE, like the prices. */
export function world(phone: string) {
  const n = digits(phone);
  return phone.trim().startsWith("+") ? n : n.startsWith("00") ? n.slice(2) : n.startsWith("0") ? `971${n.slice(1)}` : n;
}
export const telLink = (phone: string) => `tel:${phone.trim().startsWith("+") ? "+" : ""}${digits(phone)}`;
export const chatLink = (phone: string) => `https://wa.me/${world(phone)}`;

export type Person = { id?: string; name: string; phone?: string; email?: string };
export type Twin = { b: Buyer; by: "phone" | "email" | "name" };
export const SAME: Record<Twin["by"], string> = { phone: "phone number", email: "email", name: "name" };
/** Someone already in Sila who looks like this person. A phone or email says more than a name, so those count first. */
export function twinOf(p: Person, buyers: Buyer[]): Twin | null {
  const others = buyers.filter((b) => b.id !== p.id);
  const find = (by: Twin["by"], test: (b: Buyer) => boolean) => { const b = others.find(test); return b ? { b, by } : null; };
  return (p.phone && find("phone", (b) => !!b.phone && world(b.phone) === world(p.phone!))) || (p.email && find("email", (b) => !!b.email && same(b.email, p.email!))) || find("name", (b) => same(b.name, p.name)) || null;
}
/** Two open entries for one person become one. Everything logged and planned is kept, and what the kept one says comes first. */
export function merge(d: Data, keep: string, drop: string): Data {
  const [a, b] = [keep, drop].map((id) => d.buyers.find((x) => x.id === id)!);
  const move = <T extends { buyer: string; by: string }>(x: T, open: boolean): T => (x.buyer === drop ? { ...x, buyer: keep, ...(open && a.agent && { by: a.agent }) } : x);
  const byTime = (x: { at: number }, y: { at: number }) => x.at - y.at;
  const one: Buyer = {
    ...b, ...a, home: a.home || b.home, area: a.area || b.area, value: a.value || b.value, also: [...new Set([...a.also, ...b.also])], feel: { ...b.feel, ...a.feel },
    agent: a.agent ?? b.agent, log: [...a.log, ...b.log].sort(byTime), notes: [...a.notes, ...b.notes].sort(byTime), picks: { ...b.picks, ...a.picks },
  };
  return { ...d, buyers: d.buyers.flatMap((x) => (x.id === drop ? [] : x.id === keep ? [one] : [x])), tasks: d.tasks.map((t) => move(t, !t.done)), viewings: d.viewings.map((v) => move(v, v.state === "booked")) };
}

/** Whoever has the fewest open customers. Admins only get some when there's no salesperson. */
export function lightest(d: Data) {
  const team = d.members.filter((m) => m.state === "active" && !m.owner);
  const people = team.some((m) => m.role === "agent") ? team.filter((m) => m.role === "agent") : team;
  const load = (name: string) => d.buyers.filter((b) => b.agent === name && isOpen(b)).length;
  return people.reduce<string | null>((best, m) => (best === null || load(m.name) < load(best) ? m.name : best), null);
}
/** Gives each one to whoever has the fewest at that moment, so nobody ends up with a pile. */
export const shareOut = (d: Data, ids: string[], at: number) => ids.reduce((x, id) => { const who = lightest(x); return who ? assign(x, id, who, at) : x; }, d);
export const FAIR = "fair", NOBODY = "nobody"; // what the "who looks after them" list can say besides a name
export const place = (d: Data, ids: string[], who: string, at: number) => (who === FAIR ? shareOut(d, ids, at) : who === NOBODY ? d : ids.reduce((x, id) => assign(x, id, who, at), d));

/** Rows from a CSV file, or cells copied out of a spreadsheet. Quotes can hold commas and line breaks. */
export function cells(raw: string): string[][] {
  const text = raw.replace(/^\ufeff/, "");
  const first = text.split(/\r?\n/, 1)[0];
  const cut = ["\t", ";", ","].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a));
  const rows: string[][] = [[]];
  let [cell, quoted] = ["", false];
  const end = () => { rows.at(-1)!.push(cell.trim()); cell = ""; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === cut) end();
    else if (c === "\n") { end(); rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  end();
  return rows.map((r) => r.map((x) => x.replace(/^'(?=[=+\-@])/, ""))).filter((r) => r.some(Boolean)); // Sila's own files put a ' before a leading +
}
const HEADS: [Exclude<keyof Found, "line">, RegExp][] = [
  ["phone", /phone|mobile|whatsapp|^tel|^number$/], ["email", /e-?mail/], ["value", /budget|value|price/], ["area", /^(area|location|community)/], ["wants", /looking for|^needs?$|wants|interest|product|type/], ["source", /source|came from|^from$/], ["last", /last contact/], ["note", /^(notes?|comments?|remarks?)$/], ["name", /name|customer|buyer|client|contact|lead/],
];
type Found = { line: number; name: string; phone: string; email: string; wants: string; area: string; value: string; source: string; last: string; note: string };
/** Reads "1.9M", "19,000" and "AED 19K". Anything else is no budget. */
export function amountIn(s: string) {
  const m = s.replace(/aed|dhs?|[,\s]/gi, "").match(/^(\d+(?:\.\d+)?)([mk])?$/i);
  const n = m ? Math.round(Number(m[1]) * ({ m: 1e6, k: 1e3 }[m[2]?.toLowerCase()] ?? 1)) : 0;
  return n <= 999_999_999 ? n : 0;
}
export const MOST_ROWS = 500;
export type Intake = { ready: Buyer[]; skipped: { line: number; name: string; why: string }[]; found: string[]; error?: string };
/** Turns a list into customers. Anyone already in Sila, or twice in the list, is left out and named. Whatever doesn't fit a box is kept as a note. */
export function intake(text: string, d: Data, t: Trade, now: number, by: string, id: () => string): Intake {
  const none = { ready: [], skipped: [], found: [] };
  const [heads, ...rows] = cells(text);
  if (!heads) return { ...none, error: "That list is empty." };
  const at = new Map<string, number>();
  const firstName = heads.findIndex((h) => /^first ?name$/i.test(h)), lastName = heads.findIndex((h) => /^(last ?name|surname)$/i.test(h));
  heads.forEach((h, i) => { const key = HEADS.find(([k, r]) => !at.has(k) && r.test(h.toLowerCase()))?.[0]; if (key && i !== lastName) at.set(key, i); });
  if (!at.has("name")) return { ...none, error: "The first row needs column names, and one of them should be \"Name\"." };
  if (!rows.length) return { ...none, error: "There's nobody under the column names yet." };
  if (rows.length > MOST_ROWS) return { ...none, error: `That's ${rows.length} rows. Bring in up to ${MOST_ROWS} at a time.` };
  const out: Intake = { ready: [], skipped: [], found: [...at.keys()] };
  rows.forEach((row, i) => {
    const get = (k: string) => row[at.get(k) ?? -1] ?? "";
    const x: Omit<Found, "line"> = { name: (firstName >= 0 && lastName >= 0 ? `${row[firstName] ?? ""} ${row[lastName] ?? ""}`.trim() : get("name")).slice(0, 40), phone: get("phone"), email: get("email"), wants: get("wants"), area: get("area"), value: get("value"), source: get("source"), last: get("last"), note: get("note") };
    const line = i + 2;
    if (!x.name) { out.skipped.push({ line, name: "", why: "no name" }); return; }
    const [phone, email] = [goodPhone(x.phone) ? x.phone.slice(0, 24) : "", goodEmail(x.email) ? x.email : ""];
    const twin = twinOf({ name: x.name, phone, email }, [...d.buyers, ...out.ready]);
    if (twin && (twin.by !== "name" || (!phone && !email) || (!twin.b.phone && !twin.b.email))) { out.skipped.push({ line, name: x.name, why: `${out.ready.includes(twin.b) ? "twice in this list" : "already in Sila"}, same ${SAME[twin.by]}` }); return; }
    const [want, ...rest] = /^not asked/i.test(x.wants) ? [""] : t.areas ? x.wants.split(",").map((s) => s.trim()) : [x.wants];
    const home = t.kinds.length ? t.kinds.find((k) => same(k, want)) ?? "" : want.slice(0, 28);
    const last = /^\d{4}-\d{2}-\d{2}$/.test(x.last) ? new Date(`${x.last}T12:00`).getTime() : NaN;
    const spoke = last > 0 && last <= now;
    const lost = [want && !home && `Looking for: ${want}`, x.phone && !phone && `Phone: ${x.phone}`, x.email && !email && `Email: ${x.email}`, x.value && !amountIn(x.value) && !/^not asked/i.test(x.value) && `Budget: ${x.value}`, x.note].filter(Boolean).join(". ");
    out.ready.push({
      id: id(), name: x.name, home, area: t.areas ? (x.area || rest.join(", ")).slice(0, 28) : "", also: [], feel: {}, value: amountIn(x.value), source: x.source.slice(0, 28) || "Imported list", agent: null,
      ...(phone && { phone }), ...(email && { email }), log: [{ at: spoke ? last : now, kind: "new" }, ...(spoke ? [{ at: last, kind: "call" as const }] : [])], notes: lost ? [{ at: now, by, text: lost.slice(0, 500) }] : [],
    });
  });
  return out;
}
