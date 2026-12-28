"use client";

import { useState } from "react";
import { fits, PLAN_IDS, PLANS, seatsUsed, type PlanId } from "@/lib/saas";
import { useSession } from "@/lib/cloud";
import { sample } from "@/lib/sample";
import { change } from "@/lib/store";
import { tidy, tradeOf } from "@/lib/trade";
import { clock, dayName, upper } from "@/lib/words";
import { many, Title, type Page } from "./Bits";

export const PlanCard = ({ id, on, children }: { id: PlanId; on?: boolean; children: React.ReactNode }) => (
  <section className={`card plan${on ? " on" : ""}`} aria-label={PLANS[id].name}>
    <h2>{PLANS[id].name}</h2><p className="price">AED {PLANS[id].price.toLocaleString("en-GB")}<small> a month</small></p>
    <p className="soft">{PLANS[id].says}</p><p><b>Up to {PLANS[id].seats} people</b></p>{children}
  </section>
);

/** Who changed what, for as long as this browser keeps it. */
function Record({ d, now }: Pick<Page, "d" | "now">) {
  const [all, setAll] = useState(false);
  const trail = d.trail ?? [];
  return (
    <section className="card"><h2>Who changed what</h2>
      {trail.length ? <ul className="plain record">{(all ? trail : trail.slice(0, 8)).map((x, i) => <li key={trail.length - i}><span><b>{x.who || "Platform team"}</b><small>{x.what}</small></span><span className="soft small">{upper(dayName(x.at, now))}, {clock(x.at)}</span></li>)}</ul> : <p className="soft gap">Nothing has been changed yet.</p>}
      {!all && trail.length > 8 && <button type="button" className="text-link" onClick={() => setAll(true)}>Show all {trail.length}</button>}
    </section>
  );
}

/** The company's own subscription and settings. */
export function Plan({ d, me, now }: Page) {
  const online = useSession().at === "in";
  const t = tradeOf(d.agency);
  const used = seatsUsed(d.members);
  const plan = PLANS[d.agency.plan];
  const fee = (by: number) => change((x) => ({ ...x, fee: Math.min(10, Math.max(0.5, x.fee + by)) }), "", "Fee changed.");
  return (
    <>
      <Title says={`${d.agency.name} uses ${used} of ${plan.seats} seats.`}>You&apos;re on {plan.name}</Title>
      <div className="grid three">
        {PLAN_IDS.map((id) => {
          const over = used - PLANS[id].seats;
          return (
            <PlanCard key={id} id={id} on={id === d.agency.plan}>
              {id === d.agency.plan ? <span className="badge good">Your plan</span>
                : !me.owner ? <p className="soft small">Only the owner can change the plan.</p>
                : fits(d.members, id) ? <button type="button" className="btn main" onClick={() => change((x) => ({ ...x, agency: { ...x.agency, plan: id } }), `You're on ${PLANS[id].name} now.`)}>Move to {PLANS[id].name}</button>
                : <p className="soft small">Pause {many(over, "person", "people")} first to fit.</p>}
            </PlanCard>
          );
        })}
      </div>
      <p className="hint">These are example prices. Nobody is charged.</p>
      <div className="halves">
        <section className="card">
          <h2>{upper(t.firm)} details</h2>
          <form className="form gap" onSubmit={(e) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get("agency")).trim(); if (name) change((x) => ({ ...x, mine: true, agency: { ...x.agency, name } }), "Name saved."); }}>
            <label className="field">{upper(t.firm)} name<input name="agency" key={d.agency.name} defaultValue={d.agency.name} maxLength={28} required autoComplete="off" /></label>
            <div className="acts"><button type="submit" className="btn">Save name</button></div>
          </form>
          {!t.areas && <form className="form gap" onSubmit={(e) => { e.preventDefault(); const features = tidy(String(new FormData(e.currentTarget).get("features")).split(",")); change((x) => ({ ...x, mine: true, agency: { ...x.agency, features } }), "List saved."); }}>
            <label className="field">What your products can have<input name="features" key={d.agency.features.join()} defaultValue={d.agency.features.join(", ")} maxLength={240} autoComplete="off" placeholder="Delivery, Installation, Warranty" aria-describedby="features" /></label>
            <p id="features" className="soft small">Up to 8, with a comma between them. Sila uses them to match products to customers. If you rename one, what you saved under the old name stops counting.</p>
            <div className="acts"><button type="submit" className="btn">Save list</button></div>
          </form>}
          {t.areas && <div className="step"><span id="fee">Your fee on a sale</span><button type="button" className="round" onClick={() => fee(-0.5)} aria-label="Lower fee">−</button><output aria-labelledby="fee">{d.fee}%</output><button type="button" className="round" onClick={() => fee(0.5)} aria-label="Higher fee">+</button></div>}
        </section>
        {online ? <section className="card"><h2>Who can see your data</h2><p className="soft gap">Your team, and no other company. {upper(t.sellers)} see their own {t.buyers} unless you let them see everyone&apos;s.</p><p className="soft gap">Sila&apos;s platform pages only show totals. As with any online service, whoever runs the database could still open it.</p><p className="soft gap">Admins can save all {t.buyers} as a file on the {upper(t.buyers)} page.</p>{d.scores && <><h2 className="gap">What AI scoring sends</h2><p className="soft gap">Budgets, wishes, calls, {t.visits} and notes go to Claude, made by Anthropic, which may keep them for 30 days. Sila cuts out the names it knows, plus emails and phone numbers. A name it doesn&apos;t know could still be in a note.</p><p className="soft gap">Sila also keeps the numbers behind each score, without names or notes, so it can train its own model later.</p></>}</section> : <section className="card">
          <h2>Use your own {t.buyers}</h2>
          <p className="soft gap">Start empty, or go back to a made-up {t.firm}.</p>
          <div className="acts gap">
            <button type="button" className="btn" onClick={() => change((x) => ({ ...x, mine: true, trail: undefined, buyers: [], tasks: [], viewings: [], listings: [] }), `${upper(t.buyers)}, plans and ${t.items} cleared.`)}>Clear everything</button>
            <button type="button" className="btn" onClick={() => change((x, at) => ({ ...sample(at, d.agency.type), who: "Layla" }), `The sample ${t.firm} is back.`)}>Use the sample</button>
          </div>
        </section>}
      </div>
      {!online && <Record d={d} now={now} />}
    </>
  );
}
