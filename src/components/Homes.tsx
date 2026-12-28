"use client";

import type { FormEvent } from "react";
import { FEATURES, FEATURE_IDS, FEELS, HOMES, wantsOf, wished, type Feel, type Fit, type Home, type Needs } from "@/lib/homes";
import type { Buyer, Data } from "@/lib/nebula";
import { AREAS } from "@/lib/note";
import { change } from "@/lib/store";
import { money } from "@/lib/words";

/** Why a home fits. Each reason has its own mark and hidden word, so colour isn't needed. */
export function Reasons({ fit, stale }: { fit: Fit; stale?: boolean }) {
  const list = [...fit.yes.map((x) => ["yes", "✓", "Fits: ", x]), ...fit.no.map((x) => ["no", "✕", "Doesn't fit: ", x]), ...fit.ask.map((x) => ["ask", "?", "Not known: ", x]), ...(stale ? [["ask", "!", "", "Check it's still on offer"]] : [])];
  return <ul className="reasons">{list.map(([look, mark, say, x]) => <li key={x} className={look}><b aria-hidden="true">{mark}</b><span className="sr">{say}</span>{x}</li>)}</ul>;
}

export const AreaList = ({ d }: { d: Data }) => <datalist id="areas">{[...new Set([...AREAS, ...d.listings.map((l) => l.area)])].map((a) => <option key={a} value={a} />)}</datalist>;

/** Home, area, budget and what matters. Shared by the new buyer form and "Change". */
export function NeedFields({ d, n }: { d: Data; n?: Needs }) {
  return (
    <>
      <label className="field">Type of home<select name="home" defaultValue={n?.home ?? ""}><option value="">Not asked yet</option>{HOMES.map((h) => <option key={h}>{h}</option>)}</select></label>
      <label className="field">Area<input name="area" list="areas" maxLength={28} autoComplete="off" placeholder="Dubai Marina" defaultValue={n?.area} /></label>
      <label className="field">Budget in AED<input name="value" type="number" inputMode="numeric" min={0} max={999999999} placeholder="1500000" defaultValue={n?.value || undefined} /></label>
      <AreaList d={d} />
      <details className="matters" open={!!n}>
        <summary>{n ? "What matters to them" : "Add what matters to them"}</summary>
        <label className="field">Other areas that are fine<input name="also" maxLength={80} autoComplete="off" placeholder="JBR, JLT" defaultValue={n?.also.join(", ")} /></label>
        {FEATURE_IDS.map((f) => <label className="pair" key={f}><span>{FEATURES[f][0]}</span><select name={f} defaultValue={n?.feel[f] ?? ""}><option value="">Not asked yet</option>{Object.entries(FEELS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>)}
      </details>
    </>
  );
}
export function needsIn(form: FormData): Needs {
  const word = (k: string) => String(form.get(k) ?? "").trim();
  return {
    home: word("home") as Home | "", area: word("area"), value: Math.round(Number(word("value"))) || 0,
    also: [...new Set(word("also").split(",").map((x) => x.trim()).filter(Boolean))],
    feel: Object.fromEntries(FEATURE_IDS.filter((f) => word(f)).map((f) => [f, word(f) as Feel])),
  };
}

export function EditNeeds({ b, d, onDone }: { b: Buyer; d: Data; onDone: () => void }) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next = needsIn(new FormData(e.currentTarget));
    change((x) => ({ ...x, buyers: x.buyers.map((y) => (y.id === b.id ? { ...y, ...next } : y)) }), `${b.name}'s wishes saved.`);
    onDone();
  };
  return <form className="form" onSubmit={save}><NeedFields d={d} n={b} /><div className="acts"><button type="submit" className="btn main">Save</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div></form>;
}

export function Wishes({ b }: { b: Buyer }) {
  const rows: [string, string][] = [["Looking for", wantsOf(b)], ["Budget", b.value ? money(b.value) : "Not asked yet"]];
  if (b.also.length) rows.push(["Also fine", b.also.join(", ")]);
  for (const feel of Object.keys(FEELS) as Feel[]) { const list = wished(b, feel); if (list.length) rows.push([FEELS[feel], list.join(", ")]); }
  return <dl className="facts">{rows.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>;
}
