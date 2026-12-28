"use client";

import { useState, type FormEvent } from "react";
import { titleOf } from "@/lib/homes";
import type { Buyer, Data, Viewing } from "@/lib/nebula";
import { homesFor, NO, seen, type Outcome } from "@/lib/steps";
import { change } from "@/lib/store";
import { clock, dayFrom, dayName, upper } from "@/lib/words";
import type { Page } from "./Bits";

const iso = (at: number) => new Date(at).toLocaleDateString("en-CA");

/** Homes that fit come first in the list, then the rest on offer. */
export function BookViewing({ b, d, me, now, home, onDone }: { b: Buyer; home?: string; onDone: () => void } & Pick<Page, "d" | "me" | "now">) {
  const fits = homesFor(b, d, now).map((m) => m.it);
  const rest = d.listings.filter((l) => l.state === "Available" && !fits.includes(l));
  if (!fits.length && !rest.length) return <p className="soft gap">No home is on offer right now. Add a listing first.</p>;
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const at = new Date(`${form.get("day")}T${form.get("time")}`).getTime();
    const by = b.agent ?? me.name;
    change((x) => ({ ...x, viewings: [...x.viewings, { id: crypto.randomUUID(), buyer: b.id, listing: String(form.get("listing")), at, by, state: "booked" }] }), `Viewing with ${b.name} booked for ${dayName(at, now)} at ${clock(at)}.`);
    onDone();
  };
  return (
    <form className="form" onSubmit={save}>
      <label className="field">Which home?<select name="listing" defaultValue={home}>
        {fits.length > 0 && <optgroup label="Fits">{fits.map((l) => <option key={l.id} value={l.id}>{titleOf(l)}</option>)}</optgroup>}
        {rest.length > 0 && <optgroup label="Other homes">{rest.map((l) => <option key={l.id} value={l.id}>{titleOf(l)}</option>)}</optgroup>}
      </select></label>
      <div className="two"><label className="field">Day<input name="day" type="date" required min={iso(now)} defaultValue={iso(dayFrom(now, 1))} /></label><label className="field">Time<input name="time" type="time" required defaultValue="11:00" /></label></div>
      <div className="acts"><button type="submit" className="btn main">Book viewing</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

const HOW: [Outcome, string][] = [["liked", "Liked it"], ["unsure", "Not sure"], ["no", "Said no"], ["missed", "Didn't show up"]];
export const OUTCOME = { liked: "liked it", unsure: "not sure", no: "said no" };
/** One tap says how a viewing went. "Said no" asks why, because the reason improves the next match. */
export function HowWas({ v, name, d, me }: { v: Viewing; name: string } & Pick<Page, "d" | "me">) {
  const [no, setNo] = useState(false);
  const home = titleOf(d.listings.find((l) => l.id === v.listing)!);
  const save = (how: Outcome, why?: string) => change((x, at) => seen(x, v.id, how, at, me.name, why), how === "missed" ? `${name} didn't show up. Plan another time.` : `Viewing with ${name} saved.`);
  return (
    <div className="how">
      <h3 className="ask">{no ? "Why did they say no?" : `How did ${name}'s viewing go?`}</h3>
      <p className="soft small mid">{home}</p>
      <div className="chips">
        {no ? <>{Object.keys(NO).map((why) => <button key={why} type="button" className="btn" onClick={() => save("no", why)}>{why}</button>)}<button type="button" className="text-link" onClick={() => setNo(false)}>Back</button></>
          : HOW.map(([how, say]) => <button key={how} type="button" className="btn" onClick={() => (how === "no" ? setNo(true) : save(how))}>{say}</button>)}
      </div>
    </div>
  );
}

/** Viewings still to come, and past ones nobody has reported on. */
export function ViewingList({ list, d, now, me, open }: { list: Viewing[] } & Page) {
  return (
    <ul className="tasks">
      {list.map((v) => {
        const name = d.buyers.find((b) => b.id === v.buyer)!.name;
        return (
          <li key={v.id}>
            <div className="line"><span>{titleOf(d.listings.find((l) => l.id === v.listing)!)}<small className={v.at <= now ? "bad" : undefined}>{v.at <= now ? "How did it go?" : `${upper(dayName(v.at, now))} at ${clock(v.at)}`}{me.role === "admin" ? `, ${v.by}` : ""}</small></span></div>
            <button type="button" className="text-link" onClick={() => open(v.buyer)}>{name}</button>
          </li>
        );
      })}
    </ul>
  );
}
export const myViewings = (d: Data, me: Page["me"]) => d.viewings.filter((v) => v.state === "booked" && (me.role === "admin" || v.by === me.name)).sort((a, b) => a.at - b.at);
