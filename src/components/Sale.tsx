"use client";

import { useState, type FormEvent } from "react";
import { amounts, closingOf, expected, isSale, left, month, monthName, setAmount, tick } from "@/lib/closing";
import { has, isOpen, money, priceOf, type Buyer, type Closing } from "@/lib/crm";
import { logged } from "@/lib/steps";
import { change } from "@/lib/store";
import { tradeOf } from "@/lib/trade";
import { ago, daysBetween, price } from "@/lib/words";
import { many, type Page } from "./Bits";

const MOST_STEPS = 12;
/** What an estate agency keeps of a sale. Everyone else keeps the whole price. */
export const shareOf = (d: Page["d"]) => (tradeOf(d.agency).areas ? d.fee : 100);

/** From the first offer on: what it's for, what still has to happen, and when it could close. */
export function Sale({ b, d, me, now }: { b: Buyer } & Pick<Page, "d" | "me" | "now">) {
  const [on, setOn] = useState<"amount" | "list">();
  if (!isSale(b)) return null;
  const t = tradeOf(d.agency);
  const sold = has(b, "deal");
  const past = amounts(b);
  const last = b.log.findLast((e) => e.kind === "offer" || e.kind === "deal")!;
  const steps = closingOf(b, t);
  const todo = left(b, t).length;
  const put = (next: (x: Buyer) => Buyer, note: string, what?: string) => change((x) => ({ ...x, buyers: x.buyers.map((y) => (y.id === b.id ? next(y) : y)) }), note, what);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const n = Math.round(Number(new FormData(e.currentTarget).get("amount")));
    if (!(n > 0)) return;
    if (sold || last.amount === undefined) put((x) => setAmount(x, n), `${price(n)} saved for ${b.name}.`);
    else change((x, at) => logged(x, b.id, "offer", at, me.name, undefined, n), `New offer for ${b.name}: ${price(n)}.`);
    setOn(undefined);
  };
  const list = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const names = String(new FormData(e.currentTarget).get("steps")).split("\n").map((x) => x.trim().slice(0, 60)).filter((x, i, all) => x && all.indexOf(x) === i).slice(0, MOST_STEPS);
    put((x) => ({ ...x, closing: names.map((what): Closing => steps.find((c) => c.what === what) ?? { what }) }), "Steps saved.", `Closing steps changed for ${b.name}.`);
    setOn(undefined);
  };
  const months = Array.from({ length: 6 }, (_, i) => month(now, i));
  if (b.expect && !months.includes(b.expect)) months.unshift(b.expect);
  const asks = on === "amount" || (last.amount === undefined && past.length === 0);
  const made = Math.round((priceOf(b) * shareOf(d)) / 100);
  return (
    <section className="sale">
      <div className="head"><h3>{sold ? "The deal" : "The offer"}</h3>{!asks && <button type="button" className="text-link" onClick={() => setOn("amount")}>{sold ? "Change the amount" : "New offer"}</button>}</div>
      {asks ? (
        <form className="row" onSubmit={save}><input name="amount" type="number" inputMode="numeric" min={1} max={999999999} required aria-label={sold ? "Sold for, in AED" : "Offer in AED"} placeholder={sold ? "Sold for, in AED" : "How much, in AED?"} /><button type="submit" className="btn">Save</button>{on === "amount" && <button type="button" className="text-link" onClick={() => setOn(undefined)}>Back</button>}</form>
      ) : <p className="price">{price(priceOf(b))}{t.areas && <small> {money(made)} fee</small>}</p>}
      {past.length > 1 && <ul className="plain small">{past.slice(1).map((e) => <li key={e.at} className="soft"><span>Before: {price(e.amount!)}</span><span>{e.by ? `${e.by}, ` : ""}{ago(daysBetween(e.at, now))}</span></li>)}</ul>}
      {!sold && isOpen(b) && <label className="pair"><span>Could close in</span><select value={b.expect ?? ""} onChange={(e) => { const at = Number(e.target.value); put((x) => ({ ...x, expect: at || undefined }), "", at ? `${b.name} could close in ${monthName(at)}.` : `No closing month for ${b.name}.`); }}><option value="">Not sure yet</option>{months.map((at) => <option key={at} value={at}>{monthName(at)}</option>)}</select></label>}
      <div className="head"><h3>{todo ? `${many(todo, "step")} left` : steps.length ? "Every step is done" : "No steps"}</h3>{on !== "list" && <button type="button" className="text-link" onClick={() => setOn("list")}>Change steps</button>}</div>
      {on === "list" ? (
        <form className="form gap" onSubmit={list}><label className="field">One step on each line<textarea name="steps" rows={7} defaultValue={steps.map((c) => c.what).join("\n")} /></label><div className="acts"><button type="submit" className="btn main">Save steps</button><button type="button" className="btn" onClick={() => setOn(undefined)}>Cancel</button></div></form>
      ) : <ul className="changes ticks">{steps.map((c, i) => <li key={c.what}><label><input type="checkbox" checked={!!c.at} onChange={() => change((x, at) => ({ ...x, buyers: x.buyers.map((y) => (y.id === b.id ? tick(y, t, i, at, me.name) : y)) }), "", `${c.what}: ${c.at ? "not done after all" : "done"}, for ${b.name}.`)} /><span><b>{c.what}</b>{c.at && <small>{c.by}, {ago(daysBetween(c.at, now))}</small>}</span></label></li>)}</ul>}
    </section>
  );
}

/** Money that might come in. It's kept well away from money that did. */
export function Expected({ d, now, buyers }: { buyers: Buyer[] } & Pick<Page, "d" | "now">) {
  const t = tradeOf(d.agency);
  const rows = expected(buyers, shareOf(d), now);
  const top = Math.max(1, ...rows.map((r) => r.sum));
  const all = rows.reduce((n, r) => n + r.sum, 0);
  return (
    <section className="card" aria-labelledby="expected">
      <div className="head"><h2 id="expected">Could still come in</h2><b>{money(all)}</b></div>
      <p className="soft small">{all ? `If every offer goes through${t.areas ? `, at ${d.fee}%` : ""}. None of it is earned yet.` : `Offers show up here, by the month they could close.`}</p>
      <ul className="funnel">{rows.map((r) => <li key={r.name}><span>{r.name}<small>{many(r.n, "offer")}</small></span><i><b style={{ width: `${(r.sum / top) * 100}%` }} /></i><span>{money(r.sum)}</span></li>)}</ul>
    </section>
  );
}
