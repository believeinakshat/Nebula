"use client";

import { useState, type FormEvent } from "react";
import { invite as sendInvite, useSession } from "@/lib/cloud";
import { isOpen, lookOf, progress, type Data } from "@/lib/crm";
import { EVERYDAY, GRANTS, hasRoom, may, PLANS, seatsUsed, type Grant, type Member } from "@/lib/saas";
import { unplanned } from "@/lib/steps";
import { tradeOf, type Trade } from "@/lib/trade";
import { upper } from "@/lib/words";
import { change } from "@/lib/store";
import { Avatar } from "./Avatar";
import { many, Sheet, Title, type Page } from "./Bits";
import { AgentScore, ScoreBar, ScoreTag } from "./Score";
import { Icon } from "./Icon";
import { ByAgent, Latest } from "./More";

export const goals = (t: Trade) => [["calls", "Calls today"], ["viewings", `${upper(t.visits)} this week`], ["offers", "Offers this week"]] as const;
const role = (m: Member, t: Trade) => (m.owner ? "Owner" : m.role === "admin" ? t.admin : upper(t.seller));
const a = (word: string) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;
const set = (name: string, next: Partial<Member>) => (d: Data): Data => ({ ...d, members: d.members.map((m) => (m.name === name ? { ...m, ...next } : m)) });

/** Sila doesn't send the invite itself, so the admin does, from their own email. */
function Share({ m, agency }: { m: Pick<Member, "name" | "email">; agency: string }) {
  const [copied, setCopied] = useState(false);
  const link = location.origin + location.pathname;
  const text = `Hi ${m.name},\n\nJoin ${agency} on Sila: ${link}\n\nCreate an account with this email address (${m.email}), and the invite will be waiting for you.`;
  return (
    <div className="gap"><p className="soft">{m.name} needs an account made with <b>{m.email}</b>. The invite is waiting there.</p>
      <div className="acts gap"><a className="btn main" href={`mailto:${encodeURIComponent(m.email!)}?subject=${encodeURIComponent(`Join ${agency} on Sila`)}&body=${encodeURIComponent(text)}`}>Write the email</a>
        <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => {})}>{copied ? "Copied" : "Copy the message"}</button></div></div>
  );
}

/** What one person may do. Changes work at once. */
function Access({ m, d, me, now, onClose }: { m: Member; d: Data; me: Member; now: number; onClose: () => void }) {
  const t = tradeOf(d.agency);
  const boss = t.admin.charAt(0).toLowerCase() + t.admin.slice(1);
  const theirs = d.buyers.filter((b) => b.agent === m.name && isOpen(b)).length;
  const online = useSession().at === "in";
  const locked = m.owner || m.name === me.name;
  const done = (next: (d: Data) => Data, note: string) => { change(next, note); onClose(); };
  const grant = (g: Grant) => change(set(m.name, { can: m.can.includes(g) ? m.can.filter((x) => x !== g) : [...m.can, g] }), "", `${GRANTS[g](t)}: ${m.can.includes(g) ? "off" : "on"} for ${m.name}.`);
  return (
    <Sheet label={`${m.name}'s access`} side onClose={onClose}>
      <div className="who"><Avatar name={m.name} /><div><h2>{m.name}</h2><p className="soft small">{role(m, t)}, {many(theirs, `open ${t.buyer}`, `open ${t.buyers}`)}{m.email && <><br />{m.email}</>}</p></div></div>
      {online && m.state === "invited" && m.email && <Share m={m} agency={d.agency.name} />}
      {m.state === "active" && !m.owner && <AgentScore m={m} d={d} now={now} />}
      <h3>What {m.name} can do</h3>
      {m.role === "admin" ? <p className="soft gap">{m.owner ? "The owner can do everything, and is the only one who can change the plan." : `${t.admin}s can do everything except change the plan.`}</p> : (
        <ul className="switches">
          {(Object.keys(GRANTS) as Grant[]).map((g) => <li key={g}><label><span>{GRANTS[g](t)}</span><input type="checkbox" role="switch" checked={may(m, g)} onChange={() => grant(g)} /></label></li>)}
        </ul>
      )}
      {locked ? <p className="hint gap">{m.owner ? "The owner always keeps full access, so nobody gets locked out." : "Ask another admin to change your own access."}</p> : (
        <div className="acts gap">
          {m.state === "invited" && !online && <button type="button" className="btn main" onClick={() => done(set(m.name, { state: "active" }), `${m.name} joined the team.`)}>Accept as {m.name}</button>}
          {m.state === "active" && <button type="button" className="btn" onClick={() => done(set(m.name, { role: m.role === "admin" ? "agent" : "admin" }), m.role === "admin" ? `${m.name} is ${a(t.seller)} now.` : `${m.name} is an ${boss} now.`)}>{m.role === "admin" ? `Make ${t.seller}` : `Make ${boss}`}</button>}
          {m.state === "paused"
            ? <button type="button" className="btn" disabled={!hasRoom(d.members, d.agency.plan)} onClick={() => done(set(m.name, { state: "active" }), `${m.name} is back.`)}>Turn access on</button>
            : <button type="button" className="btn" onClick={() => done((x) => ({ ...set(m.name, { state: "paused" })(x), buyers: x.buyers.map((b) => (b.agent === m.name && isOpen(b) ? { ...b, agent: null } : b)) }), theirs ? `${m.name} is paused. ${many(theirs, `${t.buyer} needs`, `${t.buyers} need`)} someone new.` : `${m.name} is paused.`)}>{m.state === "invited" ? "Cancel invite" : "Pause access"}</button>}
        </div>
      )}
      {m.state === "active" && !locked && theirs > 0 && <p className="soft small gap">Pausing frees a seat. {m.name}&apos;s open {t.buyers} go back to &quot;{t.loose}&quot;, and the work stays in {m.name}&apos;s name.</p>}
    </Sheet>
  );
}

export function Team({ d, now, me, go, open }: Page) {
  const [who, setWho] = useState<string>();
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  const online = useSession().at === "in";
  const t = tradeOf(d.agency);
  const GOALS = goals(t);
  const plan = PLANS[d.agency.plan];
  const used = seatsUsed(d.members);
  const picked = d.members.find((m) => m.name === who);
  const of = (n: number, goal: number) => <span className={n >= goal ? "good" : undefined}>{n} of {goal}</span>;
  const HEADS = ["Person", "Role", ...(d.scores ? ["AI score"] : []), "Open", "Gone quiet", "No next step", "Calls today", `${upper(t.visits)}, week`, "Offers, week", "Deals"];
  const invite = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const field = e.currentTarget.elements.namedItem("person") as HTMLInputElement;
    const name = field.value.trim();
    if (!name || d.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) { field.setCustomValidity(name ? "That name is taken." : "Type a name first."); field.reportValidity(); return; }
    if (online) {
      const email = String(form.get("email")).trim().toLowerCase();
      const button = e.currentTarget.querySelector<HTMLButtonElement>("[type=submit]")!;
      button.disabled = true; setError("");
      void sendInvite(name, email, String(form.get("role"))).then((says) => { button.disabled = false; setError(says); if (!says) { setOn(false); setWho(name); } });
      return;
    }
    change((x) => ({ ...x, mine: true, members: [...x.members, { name, role: form.get("role") === "admin" ? "admin" : "agent", owner: false, state: "invited", can: [...EVERYDAY] }] }), `${name} is invited.`);
    setOn(false);
  };
  const aim = (key: keyof Data["targets"], name: string, by: number) => change((x) => ({ ...x, targets: { ...x.targets, [key]: Math.min(99, Math.max(1, x.targets[key] + by)) } }), "", `Target changed: ${name.toLowerCase()}.`);
  const full = !hasRoom(d.members, d.agency.plan);
  return (
    <>
      <Title says={full ? "Every seat is taken. Pause someone or move to a bigger plan." : "Choose a person to change what they can do."} side={full ? <button type="button" className="btn main" onClick={() => go("plan")}>See plans</button> : <button type="button" className="btn main" onClick={() => { setError(""); setOn(true); }}><Icon name="plus" />Invite someone</button>}>{used} of {plan.seats} seats used</Title>
      <section className="card">
        <ScoreBar d={d} now={now} me={me} what="agents" />
        <table className="team">
          <thead><tr>{HEADS.map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead>
          <tbody>
            {d.members.map((m) => {
              const own = d.buyers.filter((b) => b.agent === m.name && isOpen(b));
              const p = progress(d.buyers, m.name, now);
              const quiet = own.filter((b) => lookOf(b, now) === "quiet").length;
              const bare = unplanned(own, d).length;
              const cells = m.owner || m.state !== "active" ? null : [...(d.scores ? [<ScoreTag key="s" team s={d.scores.agents[m.name]} />] : []), own.length, quiet ? <span key="q" className="bad">{quiet}</span> : 0, bare ? <span key="n" className="bad">{bare}</span> : 0, of(p.calls, d.targets.calls), of(p.viewings, d.targets.viewings), of(p.offers, d.targets.offers), p.deals];
              return (
                <tr key={m.name} onClick={() => setWho(m.name)}>
                  <th scope="row"><button type="button" onClick={(e) => { e.stopPropagation(); setWho(m.name); }}><Avatar name={m.name} />{m.name}</button></th>
                  <td data-head="Role">{role(m, t)}</td>
                  {cells ? cells.map((cell, i) => <td key={i} data-head={HEADS[i + 2]}>{cell}</td>) : <td colSpan={HEADS.length - 2} className="soft rest">{m.owner ? `Runs the ${t.firm}` : m.state === "invited" ? "Invited, not joined yet" : "Paused, can't sign in"}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2>Targets for each person</h2>
        <div className="aims">
          {GOALS.map(([key, name]) => (
            <div className="step" key={key}>
              <span id={`goal-${key}`}>{name}</span>
              <button type="button" className="round" onClick={() => aim(key, name, -1)} aria-label={`Fewer ${name.toLowerCase()}`}>−</button>
              <output aria-labelledby={`goal-${key}`}>{d.targets[key]}</output>
              <button type="button" className="round" onClick={() => aim(key, name, 1)} aria-label={`More ${name.toLowerCase()}`}>+</button>
            </div>
          ))}
        </div>
      </section>
      <div className="halves"><ByAgent d={d} /><Latest t={t} buyers={d.buyers} now={now} open={open} n={5} /></div>
      {picked && <Access m={picked} d={d} me={me} now={now} onClose={() => setWho(undefined)} />}
      {on && (
        <Sheet label="Invite someone" onClose={() => setOn(false)}>
          <form className="form" onSubmit={invite}>
            <h2>Invite someone</h2>
            <label className="field">Name<input name="person" maxLength={20} required autoComplete="off" onInput={(e) => e.currentTarget.setCustomValidity("")} /></label>
            {online && <label className="field">Email<input name="email" type="email" required maxLength={254} autoComplete="off" /></label>}
            <label className="field">Role<select name="role"><option value="agent">{upper(t.seller)}</option><option value="admin">{t.admin}</option></select></label>
            {error && <p className="bad" role="alert">{error}</p>}
            <p className="soft small">{online ? "Next, you'll get a message to send them." : "This is a demo, so no email goes out. Open the person afterwards to accept the invite for them."}</p>
            <div className="acts"><button type="submit" className="btn main">Invite</button><button type="button" className="btn" onClick={() => setOn(false)}>Cancel</button></div>
          </form>
        </Sheet>
      )}
    </>
  );
}
