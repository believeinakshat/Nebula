"use client";

import { fits, PLAN_IDS, PLANS, seatsUsed, type PlanId } from "@/lib/saas";
import { useSession } from "@/lib/cloud";
import { sample } from "@/lib/sample";
import { change } from "@/lib/store";
import { many, Title, type Page } from "./Bits";

export const PlanCard = ({ id, on, children }: { id: PlanId; on?: boolean; children: React.ReactNode }) => (
  <section className={`card plan${on ? " on" : ""}`} aria-label={PLANS[id].name}>
    <h2>{PLANS[id].name}</h2><p className="price">AED {PLANS[id].price.toLocaleString("en-GB")}<small> a month</small></p>
    <p className="soft">{PLANS[id].says}</p><p><b>Up to {PLANS[id].seats} people</b></p>{children}
  </section>
);

/** The agency's own subscription and settings. */
export function Plan({ d, me }: Page) {
  const online = useSession().at === "in";
  const used = seatsUsed(d.members);
  const now = PLANS[d.agency.plan];
  const fee = (by: number) => change((x) => ({ ...x, fee: Math.min(10, Math.max(0.5, x.fee + by)) }), "");
  return (
    <>
      <Title says={`${d.agency.name} uses ${used} of ${now.seats} seats.`}>You&apos;re on {now.name}</Title>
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
          <h2>Agency details</h2>
          <form className="form gap" onSubmit={(e) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get("agency")).trim(); if (name) change((x) => ({ ...x, mine: true, agency: { ...x.agency, name } }), "Name saved."); }}>
            <label className="field">Agency name<input name="agency" key={d.agency.name} defaultValue={d.agency.name} maxLength={28} required autoComplete="off" /></label>
            <div className="acts"><button type="submit" className="btn">Save name</button></div>
          </form>
          <div className="step"><span id="fee">Your fee on a sale</span><button type="button" className="round" onClick={() => fee(-0.5)} aria-label="Lower fee">−</button><output aria-labelledby="fee">{d.fee}%</output><button type="button" className="round" onClick={() => fee(0.5)} aria-label="Higher fee">+</button></div>
        </section>
        {online ? <section className="card"><h2>Who can see your data</h2><p className="soft gap">Your team, and no other agency. Agents see their own buyers unless you let them see everyone&apos;s.</p><p className="soft gap">Nebula&apos;s platform pages only show totals. As with any online service, whoever runs the database could still open it.</p><p className="soft gap">Admins can save all buyers as a file on the Buyers page.</p>{d.scores && <><h2 className="gap">What AI scoring sends</h2><p className="soft gap">Budgets, wishes, calls, viewings and notes go to Claude, made by Anthropic, which may keep them for 30 days. Nebula cuts out the names it knows, plus emails and phone numbers. A name it doesn&apos;t know could still be in a note.</p><p className="soft gap">Nebula also keeps the numbers behind each score, without names or notes, so it can train its own model later.</p></>}</section> : <section className="card">
          <h2>Use your own buyers</h2>
          <p className="soft gap">Start with an empty agency, or go back to the made-up one.</p>
          <div className="acts gap">
            <button type="button" className="btn" onClick={() => change((x) => ({ ...x, mine: true, buyers: [], tasks: [], viewings: [], listings: [] }), "Buyers, plans and homes cleared.")}>Clear everything</button>
            <button type="button" className="btn" onClick={() => change((x, at) => ({ ...sample(at), who: "Layla" }), "The sample agency is back.")}>Use the sample</button>
          </div>
        </section>}
      </div>
    </>
  );
}
