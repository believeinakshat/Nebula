"use client";

import { useState } from "react";
import { has, health, inTouch, isOpen, type Data } from "@/lib/crm";
import { monthly, PLAN_IDS, PLANS, seatsUsed, type Agency, type PlanId } from "@/lib/saas";
import { change } from "@/lib/store";
import { ANY, tradeOf } from "@/lib/trade";
import { Avatar } from "./Avatar";
import { many, Sheet, State, Stat, Tabs, Title } from "./Bits";
import { Icon } from "./Icon";
import { Touch } from "./More";
import { PlanCard } from "./Plan";

type Props = { d: Data; now: number; go: (page: string) => void };
/** Every company as totals. The one in this browser is counted the same way as the made-up ones. */
const agencies = (d: Data, now: number): (Agency & { own?: boolean })[] => [
  ...(d.staff ? [] : [{ ...d.agency, own: true, agents: seatsUsed(d.members), open: d.buyers.filter(isOpen).length, touch: inTouch(d.buyers, now), deals: d.buyers.filter((b) => has(b, "deal")).length }]),
  ...d.others,
];
const keyOf = (a: Agency) => a.id ?? a.name; // two real companies can share a name
const patch = (a: Agency & { own?: boolean }, next: Partial<Pick<Agency, "state" | "plan">>) => (d: Data): Data =>
  a.own ? { ...d, agency: { ...d.agency, ...next } } : { ...d, others: d.others.map((x) => (keyOf(x) === keyOf(a) ? { ...x, ...next } : x)) };
const income = (n: number) => `AED ${n.toLocaleString("en-GB")}`;
const Status = ({ a }: { a: Agency }) => a.state === "active" ? <State look={health(a.touch).look}>{health(a.touch).label}</State> : a.state === "waiting" ? <State look="due">Wants to join</State> : <span className="badge off">Paused</span>;
const next = (a: Agency) => a.state === "waiting" ? "Signed up. Check them and approve." : health(a.touch).next;

function AgencySheet({ a, onClose }: { a: Agency & { own?: boolean }; onClose: () => void }) {
  const move = (state: Agency["state"], note: string) => { change(patch(a, { state }), note); onClose(); };
  return (
    <Sheet label={a.name} side onClose={onClose}>
      <div className="who"><Avatar name={a.name} /><div><h2>{a.name}</h2><p className="soft small">{tradeOf({ type: a.type, features: [] }).name}. {PLANS[a.plan].name}, {income(PLANS[a.plan].price)} a month</p></div></div>
      <p className="gap"><Status a={a} /></p>
      <p className="gap">{a.state === "paused" ? "Nobody in this company can sign in, and it isn't charged." : next(a)}</p>
      <dl className="facts"><div><dt>In touch</dt><dd>{a.touch === null ? "None" : `${a.touch}%`}</dd></div><div><dt>Open customers</dt><dd>{a.open}</dd></div><div><dt>People</dt><dd>{a.agents}</dd></div><div><dt>Deals</dt><dd>{a.deals}</dd></div></dl>
      <h3>Plan</h3>
      <div className="pills small-pills">{PLAN_IDS.map((id: PlanId) => <button key={id} type="button" aria-pressed={id === a.plan} disabled={a.agents > PLANS[id].seats} onClick={() => id !== a.plan && change(patch(a, { plan: id }), "")}>{PLANS[id].name}</button>)}</div>
      <div className="acts gap">
        {a.state === "waiting" && <button type="button" className="btn main" onClick={() => move("active", `${a.name} is approved.`)}>Approve</button>}
        {a.state === "active" && <button type="button" className="btn" onClick={() => move("paused", `${a.name} is paused.`)}>Pause company</button>}
        {a.state === "paused" && <button type="button" className="btn main" onClick={() => move("active", `${a.name} is back.`)}>Turn back on</button>}
      </div>
      <p className="hint gap">You see totals only. Names, calls and budgets stay inside the company.</p>
    </Sheet>
  );
}

export function PlatformHome({ d, now, go }: Props) {
  const [who, setWho] = useState<string>();
  const all = agencies(d, now);
  const live = all.filter((a) => a.state === "active");
  const waiting = all.filter((a) => a.state === "waiting");
  const help = [...waiting, ...live.filter((a) => health(a.touch).look !== "fresh").sort((a, b) => (a.touch ?? -1) - (b.touch ?? -1))];
  const total = monthly(all);
  const picked = all.find((a) => keyOf(a) === who);
  return (
    <>
      <Title says="You see how each company is doing, never who their customers are." side={<button type="button" className="btn" onClick={() => go("agencies")}>See all companies</button>}>{help.length ? `${many(help.length, "company needs", "companies need")} you` : "Every company is doing well"}</Title>
      <div className="cols">
        <div className="left">
          <div className="stats">
            <Stat name="Monthly income" value={income(total)} note="from active plans" badge="Example prices" look="wait" />
            <Stat name="Companies" value={live.length} note="active now" badge={waiting.length ? `${waiting.length} waiting` : "None waiting"} look={waiting.length ? "bad" : "good"} />
            <Stat name="People" value={live.reduce((n, a) => n + a.agents, 0)} note={`${live.reduce((n, a) => n + a.open, 0)} open ${ANY.buyers}`} badge={`${live.reduce((n, a) => n + a.deals, 0)} deals`} look="good" />
          </div>
          <section className="card" aria-labelledby="income">
            <div className="head"><h2 id="income">Income by plan</h2><b>{income(total)}</b></div>
            <ul className="funnel">{PLAN_IDS.map((id) => { const on = live.filter((a) => a.plan === id); const sum = monthly(on); return <li key={id}><span>{PLANS[id].name}<small>{many(on.length, "company", "companies")}</small></span><i><b style={{ width: `${total ? (sum / total) * 100 : 0}%` }} /></i><span>{income(sum)}</span></li>; })}</ul>
          </section>
          <Touch rows={live} />
        </div>
        <div className="right">
          <section className="card tint"><h2>Look here first</h2>
            {help.length ? <ul className="list">{help.map((a) => <li key={keyOf(a)}><button type="button" onClick={() => setWho(keyOf(a))}><Avatar name={a.name} /><span><b>{a.name}</b><small>{next(a)}</small></span><Icon name="next" size={18} /></button></li>)}</ul> : <p className="soft gap">Nobody needs help right now.</p>}
          </section>
        </div>
      </div>
      {picked && <AgencySheet a={picked} onClose={() => setWho(undefined)} />}
    </>
  );
}

export function Agencies({ d, now }: Props) {
  const [who, setWho] = useState<string>();
  const [tab, setTab] = useState<"all" | Agency["state"]>("all");
  const [find, setFind] = useState("");
  const all = agencies(d, now);
  const rows = all.filter((a) => (tab === "all" || a.state === tab) && a.name.toLowerCase().includes(find.trim().toLowerCase()));
  const picked = all.find((a) => keyOf(a) === who);
  const n = (state: Agency["state"]) => all.filter((a) => a.state === state).length;
  return (
    <>
      <Title says="Approve new companies, change plans, or pause one.">{many(all.length, "company", "companies")}</Title>
      <section className="card">
        <div className="head wrap"><Tabs label="Show" tab={tab} onTab={setTab} tabs={[["all", "All", all.length], ["active", "Active", n("active")], ["waiting", "Waiting", n("waiting")], ["paused", "Paused", n("paused")]]} /><input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Search companies" placeholder="Search" /></div>
        {rows.length === 0 ? <p className="soft empty">No company here.</p> : (
          <table className="buyers">
            <thead><tr>{["Company", "Plan", "People", "Open customers", "Deals", "Status"].map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={keyOf(a)} onClick={() => setWho(keyOf(a))}>
                <th scope="row"><button type="button" onClick={(e) => { e.stopPropagation(); setWho(keyOf(a)); }}><Avatar name={a.name} /><span>{a.name}<small>{a.own ? "The one in this browser" : income(PLANS[a.plan].price)}</small></span></button></th>
                <td>{PLANS[a.plan].name}</td><td className="wide">{a.agents}</td><td className="wide">{a.open}</td><td className="wide">{a.deals}</td><td><Status a={a} /></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
      {picked && <AgencySheet a={picked} onClose={() => setWho(undefined)} />}
    </>
  );
}

export function Plans({ d, now }: Props) {
  const live = agencies(d, now).filter((a) => a.state === "active");
  return (
    <>
      <Title says="Example prices. Nobody is charged.">Three plans</Title>
      <div className="grid three">{PLAN_IDS.map((id) => { const on = live.filter((a) => a.plan === id); return <PlanCard key={id} id={id}><span className="badge wait">{many(on.length, "active company", "active companies")}</span><p className="soft small">{income(monthly(on))} a month in all</p></PlanCard>; })}</div>
    </>
  );
}
