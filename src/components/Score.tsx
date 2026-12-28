"use client";

import { useState } from "react";
import { scoreNow, useSession } from "@/lib/cloud";
import { AGENT_BAND, agentMark, bandOf, BUYER_BAND, buyerMark, isOld, toScore, type Score } from "@/lib/score";
import { tradeOf } from "@/lib/trade";
import type { Buyer } from "@/lib/crm";
import type { Member } from "@/lib/saas";
import { ago, daysBetween } from "@/lib/words";
import { many, type Page } from "./Bits";
import { mine } from "./Buyers";

/** The number and a word, so it never depends on colour alone. */
export function ScoreTag({ s, team }: { s?: Score; team?: boolean }) {
  if (!s) return <span className="soft">Not yet</span>;
  const band = bandOf(s.n);
  return <span className={`rating is-${band}`}>{s.n !== null && <b>{s.n}</b>}{(team ? AGENT_BAND : BUYER_BAND)[band]}</span>;
}

/** Asks for scores in small rounds, and says how far it got. */
function useScoring(what: "buyers" | "agents", id?: string) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const run = async () => {
    setBusy("Scoring…"); setError("");
    const says = await scoreNow(what, id, (done, all) => setBusy(`Scoring, ${done} of ${all} done…`));
    setBusy(""); setError(says);
  };
  return { busy, error, run };
}
export function ScoreBar({ d, now, me, what }: Pick<Page, "d" | "now" | "me"> & { what: "buyers" | "agents" }) {
  const online = useSession().at === "in";
  const { busy, error, run } = useScoring(what);
  const t = tradeOf(d.agency);
  if (!d.scores) return null;
  if (!online) return <p className="hint score-bar"><span>These AI scores are examples, written in advance. With an account, Claude scores your own {what === "buyers" ? t.buyers : t.sellers}.</span></p>;
  const n = what === "buyers" ? toScore(mine({ d, me }), d, now).length : 0;
  if (what === "buyers" && !n && !busy && !error) return null;
  return (
    <div className="hint score-bar"><span role="status">{error ? <span className="bad">{error}</span> : busy || (what === "buyers" ? `${many(n, `${t.buyer} needs`, `${t.buyers} need`)} a new AI score.` : "Claude looks at the last 30 days of work, never at who someone is.")}</span>
      <button type="button" className="btn" disabled={!!busy} onClick={run}>{busy ? "Working…" : error ? "Try again" : what === "buyers" ? "Score with AI" : "Score the team with AI"}</button></div>
  );
}

function Card({ s, old, team, id, now, quiet }: { s?: Score; old: boolean; team?: boolean; id?: string; now: number; quiet?: boolean }) {
  const online = useSession().at === "in";
  const { busy, error, run } = useScoring(team ? "agents" : "buyers", id);
  return (
    <section className="tint-box ai">
      <div className="head"><h3>AI score</h3><ScoreTag s={s} team={team} /></div>
      {s ? <><ul className="brief">{s.why.map((x) => <li key={x}>{x}</li>)}</ul>{s.next && <p className="gap"><b>Next:</b> {s.next}</p>}</> : <p className="soft gap">Not scored yet.</p>}
      {s && <p className="soft small gap">{online ? `By Claude, ${ago(daysBetween(s.at, now))}.` : "An example, written in advance."} {team ? "Use it to start a conversation, not to decide pay or a job." : "It's an opinion, so trust what you know."}</p>}
      {old && s && <p className="small due-text">Things have changed since this score.</p>}
      {error && <p className="bad small" role="alert">{error}</p>}
      {online && !quiet && (old || !s) && <button type="button" className="btn gap" disabled={!!busy} onClick={run}>{busy ? "Scoring…" : s ? "Score again" : "Score with AI"}</button>}
    </section>
  );
}
export const BuyerScore = ({ b, d, now }: { b: Buyer } & Pick<Page, "d" | "now">) => {
  const s = d.scores?.buyers[b.id];
  return d.scores ? <Card s={s} old={!!s && isOld(s, buyerMark(b, d), now)} id={b.id} now={now} /> : null;
};
/** Admins see everyone's. Everyone sees their own, word for word the same. */
export const AgentScore = ({ m, d, now, own }: { m: Member; own?: boolean } & Pick<Page, "d" | "now">) => {
  const s = d.scores?.agents[m.name];
  return d.scores && (s || !own) ? <Card team quiet={own} s={s} old={!own && !!s && isOld(s, agentMark(m.name, d), now)} id={m.id} now={now} /> : null;
};
