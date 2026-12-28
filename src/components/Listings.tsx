"use client";

import { useState, type FormEvent } from "react";
import { matches, money, type Listing } from "@/lib/nebula";
import { may } from "@/lib/saas";
import { change } from "@/lib/store";
import { many, Sheet, Title, type Page } from "./Bits";
import { mine } from "./Buyers";
import { Icon } from "./Icon";

const LOOK = { Available: "good", Reserved: "wait", Sold: "off" } as const;

/** The homes the agency sells, each with the buyers it suits. */
export function Listings({ d, me, open }: Page) {
  const [on, setOn] = useState(false);
  const free = d.listings.filter((l) => l.state === "Available");
  const all = mine({ d, me });
  const canEdit = may(me, "listings");
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const [home, area] = ["home", "area"].map((k) => String(form.get(k)).trim());
    const field = e.currentTarget.elements.namedItem("area") as HTMLInputElement;
    if (!area) { field.setCustomValidity("Please fill this in."); field.reportValidity(); return; }
    change((x) => ({ ...x, listings: [{ id: crypto.randomUUID(), title: `${home}, ${area}`, price: Math.round(Number(form.get("price"))), state: "Available" }, ...x.listings] }), `${home}, ${area} added.`);
    setOn(false);
  };
  return (
    <>
      <Title says="Each home shows the buyers who asked for it and can afford it." side={canEdit && <button type="button" className="btn main" onClick={() => setOn(true)}><Icon name="plus" />Add listing</button>}>{many(free.length, "home")} available</Title>
      <div className="grid">
        {d.listings.map((l) => {
          const fit = l.state === "Available" ? matches(l, all) : [];
          return (
            <section key={l.id} className="card listing" aria-label={l.title}>
              <div className="head"><Icon name="home" size={24} />{canEdit ? (
                <select value={l.state} aria-label={`Status of ${l.title}`} onChange={(e) => { const state = e.target.value as Listing["state"]; change((x) => ({ ...x, listings: x.listings.map((y) => (y.id === l.id ? { ...y, state } : y)) }), `${l.title} is ${state.toLowerCase()} now.`); }}>{Object.keys(LOOK).map((s) => <option key={s}>{s}</option>)}</select>
              ) : <span className={`badge ${LOOK[l.state]}`}>{l.state}</span>}</div>
              <h2>{l.title}</h2><p className="price">{money(l.price)}</p>
              <div className="fit">{fit.length ? <>{many(fit.length, "buyer fits", "buyers fit")}{fit.map((b) => <button key={b.id} type="button" className="btn" onClick={() => open(b.id)}>{b.name}</button>)}</> : <span className="soft">{l.state === "Available" ? "No buyer fits yet" : "Not on offer now"}</span>}</div>
            </section>
          );
        })}
      </div>
      {on && (
        <Sheet label="New listing" onClose={() => setOn(false)}>
          <form className="form" onSubmit={save}>
            <h2>New listing</h2>
            <label className="field">Type of home<select name="home">{["Studio", "1-bed", "2-bed", "3-bed", "Townhouse", "Villa"].map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="field">Area<input name="area" maxLength={28} required autoComplete="off" placeholder="Dubai Marina" onInput={(e) => e.currentTarget.setCustomValidity("")} /></label>
            <label className="field">Price in AED<input name="price" type="number" inputMode="numeric" min={1} max={999999999} required placeholder="1500000" /></label>
            <div className="acts"><button type="submit" className="btn main">Add listing</button><button type="button" className="btn" onClick={() => setOn(false)}>Cancel</button></div>
          </form>
        </Sheet>
      )}
    </>
  );
}
