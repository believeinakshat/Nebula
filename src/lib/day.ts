// One list for a salesperson's day, in the order that makes sense to do it.
import { dueIn, isOpen, reason, type Buyer, type Data, type Task, type Viewing } from "./crm.ts";
import { needCall, titleIn, unplanned } from "./steps.ts";
import { tradeOf } from "./trade.ts";
import { clock, dayFrom, dayName, upper } from "./words.ts";

export type Todo = { id: string; b: Buyer; title: string; says: string } & (
  | { kind: "result" | "viewing"; v: Viewing } | { kind: "task"; t: Task } | { kind: "new" | "call" | "next" });

/** Each buyer shows up once for a call, a handover or a missing plan. Tasks and viewings always get their own line. */
export function myDay(d: Data, name: string, now: number): Todo[] {
  const own = d.buyers.filter((b) => b.agent === name && isOpen(b));
  const who = (id: string) => d.buyers.find((b) => b.id === id)!;
  const home = (v: Viewing) => titleIn(d, v);
  const t = tradeOf(d.agency);
  const views = d.viewings.filter((v) => v.state === "booked" && v.by === name && v.at < dayFrom(now, 1)).sort((a, b) => a.at - b.at);
  const past = views.filter((v) => v.at <= now);
  const busy = new Set(past.map((v) => v.buyer));
  const once = (list: Buyer[]) => list.filter((b) => !busy.has(b.id) && busy.add(b.id));
  return [
    ...past.map((v): Todo => ({ id: v.id, kind: "result", v, b: who(v.buyer), title: `How did ${who(v.buyer).name}'s ${t.visit} go?`, says: home(v) })),
    ...once(own.filter((b) => b.handed)).map((b): Todo => ({ id: `new-${b.id}`, kind: "new", b, title: `Meet ${b.name}`, says: b.handed!.from ? `Handed over by ${b.handed!.from}` : "New to you" })),
    ...once(needCall(own, d, now)).map((b): Todo => ({ id: `call-${b.id}`, kind: "call", b, title: `Call ${b.name}`, says: reason(b, now) })),
    ...d.tasks.filter((t) => t.by === name && !t.done && dueIn(t, now) !== "later").sort((a, b) => a.due - b.due)
      .map((x): Todo => ({ id: x.id, kind: "task", t: x, b: who(x.buyer), title: x.what, says: `For ${who(x.buyer).name}, ${dueIn(x, now) === "late" ? `was due ${dayName(x.due, now)}` : "today"}` })),
    ...views.filter((v) => v.at > now).map((v): Todo => ({ id: v.id, kind: "viewing", v, b: who(v.buyer), title: `${upper(t.visit)} with ${who(v.buyer).name} at ${clock(v.at)}`, says: home(v) })),
    ...once(unplanned(own, d)).map((b): Todo => ({ id: `next-${b.id}`, kind: "next", b, title: `Plan what's next with ${b.name}`, says: upper(reason(b, now)) })),
  ];
}
