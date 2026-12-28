"use client";

import { useState } from "react";
import type { Buyer } from "@/lib/crm";
import { titleOf } from "@/lib/match";
import { chose, homesFor, reasonsFor } from "@/lib/steps";
import { change } from "@/lib/store";
import { tradeOf } from "@/lib/trade";
import { dayFrom, price } from "@/lib/words";
import { Sheet, type Page } from "./Bits";
import { Icon } from "./Icon";
import { Mark } from "./Mark";

const long = (at: number) => new Date(at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const asThem = (why: string) => why.replace("for them", "for me").replace("they need", "I need");
/** What a buyer sees. Nothing internal is on here: no notes, no scores, no budget talk and nobody else's name. */
export function Choose({ b, d, me, now, onClose }: { b: Buyer; onClose: () => void } & Pick<Page, "d" | "me" | "now">) {
  const t = tradeOf(d.agency);
  const [list] = useState(() => homesFor(b, d, now).slice(0, 6).map((m) => m.it)); // stays put while they choose
  const [picks, setPicks] = useState<Record<string, { said: "yes" | "no"; why?: string }>>(() => Object.fromEntries(list.flatMap((l) => (b.picks?.[l.id] ? [[l.id, { said: b.picks[l.id].said }]] : []))));
  const [day, setDay] = useState(0);
  const [time, setTime] = useState("10:00");
  const [done, setDone] = useState(false);
  const say = (id: string, said: "yes" | "no", why?: string) => setPicks((x) => ({ ...x, [id]: { said, ...(why && { why }) } }));
  const send = () => {
    const [h, m] = time.split(":").map(Number);
    const at = new Date(dayFrom(now, day)).setHours(h || 0, m || 0);
    change((x, saved) => chose(x, b.id, picks, day ? { at, day: long(at) } : null, saved, me.name, crypto.randomUUID()), `${b.name}'s answers saved.`);
    setDone(true);
  };
  return (
    <Sheet label={`For ${b.name}`} whole onClose={onClose}>
      <div className="who"><Mark size={46} /><div><h2>{d.agency.name}</h2><p className="soft small">Picked for {b.name}</p></div></div>
      {done ? (
        <div className="stop"><h2 className="ask">Thank you, {b.name}</h2><p className="soft">{b.agent ?? d.agency.name} will get back to you.</p><div className="acts gap"><button type="button" className="btn main" onClick={onClose}>Close</button></div></div>
      ) : (
        <>
          <p className="ask gap">Which of these do you like?</p>
          <div className="grid">
            {list.map((l) => { const p = picks[l.id]; return (
              <section key={l.id} className="card choice" aria-label={titleOf(l)}>
                <Icon name={t.icon} size={24} /><h3>{titleOf(l)}</h3>{l.name && <p className="soft small">{l.home}</p>}<p className="price">{price(l.price)}</p>
                <p className="soft small">{t.features.filter((f) => l.has[f.id] !== undefined).map((f) => (l.has[f.id] ? f.yes : f.no)).join(", ")}</p>
                <div className="two gap"><button type="button" className="btn" aria-pressed={p?.said === "yes"} onClick={() => say(l.id, "yes")}>I like it</button><button type="button" className="btn" aria-pressed={p?.said === "no"} onClick={() => say(l.id, "no")}>Not for me</button></div>
                {p?.said === "no" && <div className="chips" role="group" aria-label="Why not?">{reasonsFor(l, t).map((why) => <button key={why} type="button" className="btn" aria-pressed={p.why === why} onClick={() => say(l.id, "no", p.why === why ? undefined : why)}>{asThem(why)}</button>)}</div>}
              </section>
            ); })}
          </div>
          <div className="when"><label className="field">Would you like to {t.areas ? "see one" : "meet"}?<select value={day} onChange={(e) => setDay(Number(e.target.value))}><option value={0}>Not yet</option>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{long(dayFrom(now, n))}</option>)}</select></label>
            {day > 0 && <label className="field">What time?<input type="time" value={time} required onChange={(e) => setTime(e.target.value)} /></label>}
            <button type="button" className="btn main" disabled={!Object.keys(picks).length && !day} onClick={send}>That&apos;s all</button></div>
        </>
      )}
    </Sheet>
  );
}
