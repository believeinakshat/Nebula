"use client";

import { useState, type FormEvent } from "react";
import { checkedText, FEATURES, FEATURE_IDS, HOMES, isStale, titleOf, type Home, type Listing } from "@/lib/homes";
import { may } from "@/lib/saas";
import { buyersFor } from "@/lib/steps";
import { change } from "@/lib/store";
import { price as full } from "@/lib/words";
import { many, Sheet, Tabs, Title, type Page } from "./Bits";
import { mine } from "./Buyers";
import { AreaList, Reasons } from "./Homes";
import { Icon } from "./Icon";
import { NoHome } from "./More";

const LOOK = { Available: "good", Reserved: "wait", Sold: "off" } as const;
const clear = (e: FormEvent<HTMLInputElement>) => e.currentTarget.setCustomValidity("");

/** Adds a home or checks one. Saving always counts as a check, with today's date and a name. */
export function HomeForm({ l, d, me, onDone }: { l?: Listing; onDone: () => void } & Pick<Page, "d" | "me">) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const area = l?.area ?? String(form.get("area")).trim();
    if (!area) { const field = e.currentTarget.elements.namedItem("area") as HTMLInputElement; field.setCustomValidity("Please fill this in."); field.reportValidity(); return; }
    const home = l?.home ?? (String(form.get("home")) as Home);
    const price = Math.round(Number(form.get("price")));
    const has = Object.fromEntries(FEATURE_IDS.filter((f) => form.get(f)).map((f) => [f, form.get(f) === "yes"]));
    change((x, at) => {
      const next: Listing = { id: l?.id ?? crypto.randomUUID(), home, area, price, state: l?.state ?? "Available", has, checked: at, by: me.name, ...(l && l.price !== price ? { was: l.price } : l?.was !== undefined && { was: l.was }) };
      return { ...x, listings: l ? x.listings.map((y) => (y.id === l.id ? next : y)) : [next, ...x.listings] };
    }, `${home}, ${area} ${l ? "checked" : "added"}.`);
    onDone();
  };
  return (
    <form className="form" onSubmit={save}>
      <h2>{l ? titleOf(l) : "New home"}</h2>
      {!l && <><label className="field">Type of home<select name="home">{HOMES.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="field">Area<input name="area" list="areas" maxLength={28} required autoComplete="off" placeholder="Dubai Marina" onInput={clear} /></label><AreaList d={d} /></>}
      <label className="field">Price in AED<input name="price" type="number" inputMode="numeric" min={1} max={999999999} required placeholder="1500000" defaultValue={l?.price} /></label>
      <details className="matters" open={!!l}><summary>What it has</summary>
        {FEATURE_IDS.map((f) => <label className="pair" key={f}><span>{FEATURES[f][0]}</span><select name={f} defaultValue={l?.has[f] === undefined ? "" : l.has[f] ? "yes" : "no"}><option value="">Not known</option><option value="yes">Yes</option><option value="no">No</option></select></label>)}
      </details>
      <div className="acts"><button type="submit" className="btn main">{l ? "Save check" : "Add home"}</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

/** The homes the agency sells: when someone last checked them, and which buyers they suit and why. */
export function Listings({ d, now, me, open }: Page) {
  const [on, setOn] = useState<"new" | string>();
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
      <Title says={old ? `${many(old, "home needs", "homes need")} a check. Prices and availability change, so look again after a week.` : "Every home was checked in the last week."} side={canEdit && <button type="button" className="btn main" onClick={() => setOn("new")}><Icon name="plus" />Add home</button>}>{many(free.length, "home")} available</Title>
      <Tabs label="Show" tab={tab} onTab={setTab} tabs={[["free", "On offer", free.length], ["old", "Needs a check", old], ["gone", "Reserved or sold", sets.gone.length]]} />
      {sets[tab].length === 0 && <p className="soft">{tab === "old" ? "Nothing to check. Every price is fresh." : "No homes here yet."}</p>}
      <div className="grid homes-grid">
        {sets[tab].map((l) => {
          const fit = buyersFor(l, all, d, now);
          const live = l.state !== "Sold";
          const stale = live && isStale(l, now);
          return (
            <section key={l.id} className={`card listing${l.id === want ? " found" : ""}`} ref={l.id === want ? (el) => el?.scrollIntoView({ block: "center" }) : undefined} aria-label={titleOf(l)}>
              <div className="head"><Icon name="home" size={24} />{canEdit ? (
                <select value={l.state} aria-label={`Status of ${titleOf(l)}`} onChange={(e) => { const state = e.target.value as Listing["state"]; put(l, { state }, `${titleOf(l)} is ${state.toLowerCase()} now.`); }}>{Object.keys(LOOK).map((s) => <option key={s}>{s}</option>)}</select>
              ) : <span className={`badge ${LOOK[l.state]}`}>{l.state}</span>}</div>
              <h2>{titleOf(l)}</h2><p className="price">{full(l.price)}{l.was !== undefined && <small> was {full(l.was)}</small>}</p>
              <p className="soft small has">{FEATURE_IDS.filter((f) => l.has[f] !== undefined).map((f) => FEATURES[f][l.has[f] ? 0 : 1]).join(", ") || "No details yet"}</p>
              {live && <div className={`check${stale ? " old" : ""}`}><p><b>{checkedText(l, now)}</b><small>by {l.by}{l.asked ? `. ${l.asked} asked for a check` : ""}</small></p>
                {canEdit ? <div className="acts">{stale && <button type="button" className="btn" aria-label={`${titleOf(l)} is still right`} onClick={() => change((x, at) => ({ ...x, listings: x.listings.map((y) => (y.id === l.id ? { ...y, checked: at, by: me.name, asked: undefined } : y)) }), `${titleOf(l)} checked.`)}>Still right</button>}<button type="button" className="text-link" aria-label={`Update ${titleOf(l)}`} onClick={() => setOn(l.id)}>Update</button></div>
                  : stale && (l.asked ? <span className="soft small">Check asked for</span> : <button type="button" className="btn" onClick={() => put(l, { asked: me.name }, "Asked for a check.")}>Ask for a check</button>)}</div>}
              {l.state === "Available" ? fit.length ? (
                <><p className="small gap"><b>{many(fit.length, "buyer fits", "buyers fit")}</b></p><ul className="homes">{fit.map((m) => <li key={m.it.id}><button type="button" className="btn" onClick={() => open(m.it.id)}>{m.it.name}</button><Reasons fit={{ yes: [], no: m.no, ask: m.ask }} /></li>)}</ul></>
              ) : <p className="soft gap">No buyer fits yet</p> : <p className="soft gap">Not on offer now</p>}
            </section>
          );
        })}
        {tab === "free" && <NoHome buyers={all} d={d} now={now} open={open} />}
      </div>
      {on && <Sheet label={picked ? `Check ${titleOf(picked)}` : "New home"} onClose={() => setOn(undefined)}><HomeForm l={picked} d={d} me={me} onDone={() => setOn(undefined)} /></Sheet>}
    </>
  );
}
