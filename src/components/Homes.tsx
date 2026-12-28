"use client";

import type { FormEvent } from "react";
import { wantsOf, wished, type Fit, type Needs } from "@/lib/match";
import type { Buyer, Data } from "@/lib/crm";
import { AREAS } from "@/lib/note";
import { change } from "@/lib/store";
import { FEELS, tradeOf, type Feel, type Trade } from "@/lib/trade";
import { money } from "@/lib/words";

/** Why something fits. Each reason has its own mark and hidden word, so colour isn't needed. */
export function Reasons({ fit, stale }: { fit: Fit; stale?: boolean }) {
  const list = [...fit.yes.map((x) => ["yes", "✓", "Fits: ", x]), ...fit.no.map((x) => ["no", "✕", "Doesn't fit: ", x]), ...fit.ask.map((x) => ["ask", "?", "Not known: ", x]), ...(stale ? [["ask", "!", "", "Check it's still on offer"]] : [])];
  return <ul className="reasons">{list.map(([look, mark, say, x]) => <li key={x} className={look}><b aria-hidden="true">{mark}</b><span className="sr">{say}</span>{x}</li>)}</ul>;
}

export const AreaList = ({ d }: { d: Data }) => <datalist id="areas">{[...new Set([...AREAS, ...d.listings.map((l) => l.area)])].map((a) => <option key={a} value={a} />)}</datalist>;

/** Every kind of product the company already uses, so the same thing isn't typed two ways. */
export const kindsIn = (d: Data) => [...new Set([...d.listings, ...d.buyers].map((x) => x.home).filter(Boolean))].sort();
export const KindList = ({ d }: { d: Data }) => <datalist id="kinds">{kindsIn(d).map((k) => <option key={k} value={k} />)}</datalist>;

/** What they need, budget and what matters. Shared by the new buyer form and "Change". */
export function NeedFields({ d, n }: { d: Data; n?: Needs }) {
  const t = tradeOf(d.agency);
  return (
    <>
      {t.kinds.length ? <label className="field">{t.kindIs}<select name="home" defaultValue={n?.home ?? ""}><option value="">Not asked yet</option>{t.kinds.map((h) => <option key={h}>{h}</option>)}</select></label>
        : <><label className="field">{t.kindIs}<input name="home" list="kinds" maxLength={28} autoComplete="off" placeholder={t.kindHint} defaultValue={n?.home} /></label><KindList d={d} /></>}
      {t.areas && <label className="field">Area<input name="area" list="areas" maxLength={28} autoComplete="off" placeholder="Dubai Marina" defaultValue={n?.area} /></label>}
      <label className="field">Budget in AED<input name="value" type="number" inputMode="numeric" min={0} max={999999999} placeholder={t.budgetHint} defaultValue={n?.value || undefined} /></label>
      {t.areas && <AreaList d={d} />}
      {(t.areas || t.features.length > 0) && <details className="matters" open={!!n}>
        <summary>{n ? "What matters to them" : "Add what matters to them"}</summary>
        {t.areas && <label className="field">Other areas that are fine<input name="also" maxLength={80} autoComplete="off" placeholder="JBR, JLT" defaultValue={n?.also.join(", ")} /></label>}
        {t.features.map((f) => <label className="pair" key={f.id}><span>{f.yes}</span><select name={`has ${f.id}`} defaultValue={n?.feel[f.id] ?? ""}><option value="">Not asked yet</option>{t.feels.map((k) => <option key={k} value={k}>{FEELS[k]}</option>)}</select></label>)}
      </details>}
    </>
  );
}
export function needsIn(form: FormData, t: Trade): Needs {
  const word = (k: string) => String(form.get(k) ?? "").trim();
  return {
    home: word("home"), area: word("area"), value: Math.round(Number(word("value"))) || 0,
    also: [...new Set(word("also").split(",").map((x) => x.trim()).filter(Boolean))],
    feel: Object.fromEntries(t.features.filter((f) => word(`has ${f.id}`)).map((f) => [f.id, word(`has ${f.id}`) as Feel])),
  };
}

export function EditNeeds({ b, d, onDone }: { b: Buyer; d: Data; onDone: () => void }) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next = needsIn(new FormData(e.currentTarget), tradeOf(d.agency));
    change((x) => ({ ...x, buyers: x.buyers.map((y) => (y.id === b.id ? { ...y, ...next } : y)) }), `${b.name}'s wishes saved.`);
    onDone();
  };
  return <form className="form" onSubmit={save}><NeedFields d={d} n={b} /><div className="acts"><button type="submit" className="btn main">Save</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div></form>;
}

export function Wishes({ b, t }: { b: Buyer; t: Trade }) {
  const rows: [string, string][] = [["Looking for", wantsOf(b)], ["Budget", b.value ? money(b.value) : "Not asked yet"]];
  if (b.also.length) rows.push(["Also fine", b.also.join(", ")]);
  for (const feel of Object.keys(FEELS) as Feel[]) { const list = wished(b, feel, t); if (list.length) rows.push([FEELS[feel], list.join(", ")]); }
  return <dl className="facts">{rows.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>;
}
