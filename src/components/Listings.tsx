"use client";

import { useState, type FormEvent } from "react";
import { checkedText, isStale, stateName, STATES, titleOf, type Listing } from "@/lib/match";
import { may } from "@/lib/saas";
import { buyersFor } from "@/lib/steps";
import { change } from "@/lib/store";
import { tradeOf } from "@/lib/trade";
import { ago, daysBetween, price as full } from "@/lib/words";
import { many, Sheet, Tabs, Title, type Page } from "./Bits";
import { mine } from "./Buyers";
import { AreaList, KindList, Reasons } from "./Homes";
import { Icon } from "./Icon";
import { NoHome } from "./More";

const LOOK = { Available: "good", Reserved: "wait", Sold: "off" } as const;
const clear = (e: FormEvent<HTMLInputElement>) => e.currentTarget.setCustomValidity("");

/** Adds a home or product, or checks one. Saving always counts as a check, with today's date and a name. */
export function HomeForm({ l, d, me, onDone }: { l?: Listing; onDone: () => void } & Pick<Page, "d" | "me">) {
  const t = tradeOf(d.agency);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const word = (k: string) => String(form.get(k) ?? "").trim();
    const empty = l ? undefined : (t.areas ? ["area"] : ["name", "home"]).find((k) => !word(k)); // only spaces
    if (empty) { const field = e.currentTarget.elements.namedItem(empty) as HTMLInputElement; field.setCustomValidity("Please fill this in."); field.reportValidity(); return; }
    const what = l ? { home: l.home, area: l.area, ...(l.name !== undefined && { name: l.name }) } : { home: word("home"), area: word("area"), ...(!t.areas && { name: word("name") }) };
    const price = Math.round(Number(form.get("price")));
    const has = { ...Object.fromEntries(Object.entries(l?.has ?? {}).filter(([id]) => !t.features.some((f) => f.id === id))), ...Object.fromEntries(t.features.filter((f) => form.get(`has ${f.id}`)).map((f) => [f.id, form.get(`has ${f.id}`) === "yes"])) };
    change((x, at) => {
      const next: Listing = { id: l?.id ?? crypto.randomUUID(), ...what, price, state: l?.state ?? "Available", has, checked: at, by: me.name, ...(l && l.price !== price ? { was: l.price, prices: [...(l.prices ?? [{ at: l.checked, price: l.price, by: l.by }]), { at, price, by: me.name }].slice(-20) } : { ...(l?.was !== undefined && { was: l.was }), ...(l?.prices && { prices: l.prices }) }) };
      return { ...x, listings: l ? x.listings.map((y) => (y.id === l.id ? next : y)) : [next, ...x.listings] };
    }, `${what.name ?? `${what.home}, ${what.area}`} ${l ? "checked" : "added"}.`);
    onDone();
  };
  return (
    <form className="form" onSubmit={save}>
      <h2>{l ? titleOf(l) : `New ${t.item}`}</h2>
      {!l && !t.areas && <><label className="field">Name<input name="name" maxLength={40} required data-first autoComplete="off" onInput={clear} /></label>
        <label className="field">Kind of product<input name="home" list="kinds" maxLength={28} required autoComplete="off" placeholder={t.kindHint} onInput={clear} /></label><KindList d={d} /></>}
      {!l && t.areas && <><label className="field">Type of home<select name="home">{t.kinds.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="field">Area<input name="area" list="areas" maxLength={28} required autoComplete="off" placeholder="Dubai Marina" onInput={clear} /></label><AreaList d={d} /></>}
      <label className="field">Price in AED<input name="price" type="number" inputMode="numeric" min={1} max={999999999} required placeholder={t.budgetHint} defaultValue={l?.price} /></label>
      {t.features.length > 0 && <details className="matters" open={!!l}><summary>What it has</summary>
        {t.features.map((f) => <label className="pair" key={f.id}><span>{f.yes}</span><select name={`has ${f.id}`} defaultValue={l?.has[f.id] === undefined ? "" : l.has[f.id] ? "yes" : "no"}><option value="">Not known</option><option value="yes">Yes</option><option value="no">No</option></select></label>)}
      </details>}
      <div className="acts"><button type="submit" className="btn main">{l ? "Save check" : `Add ${t.item}`}</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

/** What the company sells: when someone last checked them, and who it suits and why. */
export function Listings({ d, now, me, open }: Page) {
  const [on, setOn] = useState<"new" | string>();
  const t = tradeOf(d.agency);
  const free = d.listings.filter((l) => l.state === "Available");
  const stale = free.filter((l) => isStale(l, now));
  const old = stale.length;
  const want = location.hash.split(":")[0].split("/")[1]; // a home picked in search
  const [tab, setTab] = useState<"free" | "old" | "gone">(() => (want && !free.some((l) => l.id === want) ? "gone" : "free"));
  const sets = { free, old: stale, gone: d.listings.filter((l) => l.state !== "Available") };
  const all = mine({ d, me });
  const canEdit = may(me, "listings");
  const put = (l: Listing, next: Partial<Listing>, note: string) => change((x) => ({ ...x, listings: x.listings.map((y) => (y.id === l.id ? { ...y, ...next } : y)) }), note);
  const picked = d.listings.find((l) => l.id === on);
  return (
    <>
      <Title says={old ? `${many(old, `${t.item} needs`, `${t.items} need`)} a check. Prices and availability change, so look again after a week.` : `Every ${t.item} was checked in the last week.`} side={canEdit && <button type="button" className="btn main" onClick={() => setOn("new")}><Icon name="plus" />Add {t.item}</button>}>{many(free.length, t.item, t.items)} {t.areas ? "available" : "on sale"}</Title>
      <Tabs label="Show" tab={tab} onTab={setTab} tabs={[["free", t.areas ? "On offer" : "On sale", free.length], ["old", "Needs a check", old], ["gone", t.areas ? "Reserved or sold" : "Not on sale", sets.gone.length]]} />
      {sets[tab].length === 0 && <p className="soft">{tab === "old" ? "Nothing to check. Every price is fresh." : `No ${t.items} here yet.`}</p>}
      <div className="grid homes-grid">
        {sets[tab].map((l) => {
          const fit = buyersFor(l, all, d, now);
          const live = l.state !== "Sold";
          const stale = live && isStale(l, now);
          return (
            <section key={l.id} className={`card listing${l.id === want ? " found" : ""}`} ref={l.id === want ? (el) => el?.scrollIntoView({ block: "center" }) : undefined} aria-label={titleOf(l)}>
              <div className="head"><Icon name={t.icon} size={24} />{canEdit ? (
                <select value={l.state} aria-label={`Status of ${titleOf(l)}`} onChange={(e) => { const state = e.target.value as Listing["state"]; put(l, { state }, `${titleOf(l)} is ${stateName(state, t).toLowerCase()}${t.areas ? " now" : ""}.`); }}>{STATES.map((s) => <option key={s} value={s}>{stateName(s, t)}</option>)}</select>
              ) : <span className={`badge ${LOOK[l.state]}`}>{stateName(l.state, t)}</span>}</div>
              <h2>{titleOf(l)}</h2>{l.name && <p className="soft small">{l.home}</p>}<p className="price">{full(l.price)}{l.was !== undefined && <small> was {full(l.was)}</small>}</p>
              {(l.prices?.length ?? 0) > 1 && <details className="matters prices"><summary>Price history</summary><ul className="plain small">{[...l.prices!].reverse().map((p) => <li key={p.at}><b>{full(p.price)}</b><span className="soft">{p.by}, {ago(daysBetween(p.at, now))}</span></li>)}</ul></details>}
              <p className="soft small has">{t.features.filter((f) => l.has[f.id] !== undefined).map((f) => (l.has[f.id] ? f.yes : f.no)).join(", ") || "No details yet"}</p>
              {live && <div className={`check${stale ? " old" : ""}`}><p><b>{checkedText(l, now)}</b><small>by {l.by}{l.asked ? `. ${l.asked} asked for a check` : ""}</small></p>
                {canEdit ? <div className="acts">{stale && <button type="button" className="btn" aria-label={`${titleOf(l)} is still right`} onClick={() => change((x, at) => ({ ...x, listings: x.listings.map((y) => (y.id === l.id ? { ...y, checked: at, by: me.name, asked: undefined } : y)) }), `${titleOf(l)} checked.`)}>Still right</button>}<button type="button" className="text-link" aria-label={`Update ${titleOf(l)}`} onClick={() => setOn(l.id)}>Update</button></div>
                  : stale && (l.asked ? <span className="soft small">Check asked for</span> : <button type="button" className="btn" onClick={() => put(l, { asked: me.name }, "Asked for a check.")}>Ask for a check</button>)}</div>}
              {l.state === "Available" ? fit.length ? (
                <><p className="small gap"><b>{many(fit.length, `${t.buyer} fits`, `${t.buyers} fit`)}</b></p><ul className="homes">{fit.map((m) => <li key={m.it.id}><button type="button" className="btn" onClick={() => open(m.it.id)}>{m.it.name}</button><Reasons fit={{ yes: [], no: m.no, ask: m.ask }} /></li>)}</ul></>
              ) : <p className="soft gap">No {t.buyer} fits yet</p> : <p className="soft gap">Not on {t.areas ? "offer" : "sale"} now</p>}
            </section>
          );
        })}
        {tab === "free" && <NoHome buyers={all} d={d} now={now} open={open} />}
      </div>
      {on && <Sheet label={picked ? `Check ${titleOf(picked)}` : `New ${t.item}`} onClose={() => setOn(undefined)}><HomeForm l={picked} d={d} me={me} onDone={() => setOn(undefined)} /></Sheet>}
    </>
  );
}
