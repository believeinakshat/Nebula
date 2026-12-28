// Turns what the database sends into the same shape the demo uses, and works out what changed. No network in here.
import { goodBuyer, goodListing, goodScore, goodTask, goodViewing, type Buyer, type Data, type Task, type Viewing } from "./crm.ts";
import type { Listing } from "./match.ts";
import type { Agency, Member } from "./saas.ts";
import type { Score } from "./score.ts";
import { tradeOf, type TradeId } from "./trade.ts";

type Row = { v: number; body: { id: string } };
export type ScoreRows = Record<"buyers" | "agents", (Score & { id: string })[]> | null;
type Person = Member & { id: string };
export type Invite = { id: string; agency: string; type: TradeId; name: string; role: Member["role"] };
export type Loaded = {
  staff: boolean; me: Person | null; agency: (Data["agency"] & Pick<Data, "fee" | "targets">) | null; emails: Record<string, string> | null; invites: Invite[];
  members: Person[]; buyers: Row[]; tasks: Row[]; viewings: Row[]; listings: Row[];
};
export const TABLES = ["listings", "buyers", "tasks", "viewings"] as const;
export type Versions = Map<string, number>;
export type Change = { t: string; id?: string; v?: number; body: unknown };

const fine = (check: () => boolean) => { try { return check(); } catch { return false; } };
/** A row that makes no sense is left out, so one bad entry can't break everyone's screen. */
export function toData(x: Loaded, now: number, scores: ScoreRows = null): Data {
  const team = x.members.length ? x.members : [x.me!];
  const t = tradeOf(x.agency!);
  const names = team.map((m) => m.name);
  const good = <T,>(rows: Row[], check: (row: T) => boolean) => rows.map((r) => r.body as T).filter((r) => fine(() => check(r)));
  const buyers = good<Buyer>(x.buyers, (b) => goodBuyer(b, names, t));
  const listings = good<Listing>(x.listings, (l) => goodListing(l, t));
  const known = new Set(buyers.map((b) => b.id));
  const homes = new Set(listings.map((l) => l.id));
  const byKey = (rows: (Score & { id: string })[], key: (id: string) => string | undefined) =>
    Object.fromEntries(rows.flatMap(({ id, ...s }) => { const k = key(id); return k && fine(() => goodScore(s)) ? [[k, s]] : []; }));
  const { fee, targets, ...agency } = x.agency!;
  return {
    v: 4, mine: true, saved: now, who: x.me!.name, agency, fee, targets, buyers, listings, others: [],
    ...(scores && { scores: { buyers: byKey(scores.buyers, (id) => id), agents: byKey(scores.agents, (id) => team.find((m) => m.id === id)?.name) } }),
    members: team.map((m) => ({ ...m, ...(x.emails?.[m.id] && { email: x.emails[m.id] }) })),
    tasks: good<Task>(x.tasks, (k) => goodTask(k) && known.has(k.buyer)), viewings: good<Viewing>(x.viewings, (v) => goodViewing(v) && known.has(v.buyer) && (homes.has(v.listing) || (v.listing === "" && !t.areas))),
  };
}
export const versionsOf = (x: Loaded): Versions => new Map(TABLES.flatMap((t) => x[t].map((r): [string, number] => [`${t}/${r.body.id}`, r.v])));
/** The platform team's view: companies as totals, and none of their own. */
export const toStaff = (others: Agency[], now: number): Data => ({
  v: 4, mine: true, staff: true, saved: now, who: "", agency: { name: "", plan: "starter", state: "active", type: "general", features: [] }, fee: 2, targets: { calls: 3, viewings: 2, offers: 1 }, members: [], buyers: [], tasks: [], viewings: [], listings: [], others,
});

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/** Only what's different, with the version each change was based on. */
export function diff(from: Data, to: Data, versions: Versions): Change[] {
  const out: Change[] = [];
  const about = (d: Data) => ({ name: d.agency.name, plan: d.agency.plan, features: d.agency.features, fee: d.fee, targets: d.targets });
  if (!same(about(from), about(to))) out.push({ t: "agency", body: about(to) });
  const access = (m: Member) => ({ role: m.role, state: m.state, can: m.can });
  for (const m of to.members) {
    const old = from.members.find((x) => x.id === m.id);
    if (old && !same(access(old), access(m))) out.push({ t: "members", id: m.id, body: access(m) });
  }
  for (const t of TABLES) {
    if (from[t] === to[t]) continue;
    const old = new Map<string, unknown>(from[t].map((r) => [r.id, r]));
    for (const r of to[t]) {
      if (!same(old.get(r.id), r)) out.push({ t, id: r.id, v: versions.get(`${t}/${r.id}`), body: r });
      old.delete(r.id);
    }
    for (const id of old.keys()) out.push({ t, id, v: versions.get(`${t}/${id}`), body: null });
  }
  return out;
}
/** What the versions are once those changes are saved. */
export function bump(versions: Versions, changes: Change[]) {
  for (const { t, id, v, body } of changes) {
    if (!(TABLES as readonly string[]).includes(t)) continue;
    if (body === null) versions.delete(`${t}/${id}`); else versions.set(`${t}/${id}`, (v ?? 0) + 1);
  }
}
