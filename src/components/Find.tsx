"use client";

import { useEffect, useState } from "react";
import { stateName, titleOf, wantsOf } from "@/lib/match";
import { digits } from "@/lib/people";
import { tradeOf } from "@/lib/trade";
import { price } from "@/lib/words";
import { Avatar } from "./Avatar";
import { Sheet, type Page } from "./Bits";
import { mine } from "./Buyers";
import { Icon } from "./Icon";

/** One search for people, products and pages. Enter opens the first result. */
export function Find({ d, me, go, open, pages }: Pick<Page, "d" | "me" | "go" | "open"> & { pages: readonly (readonly [string, string, ...string[]])[] }) {
  const [on, setOn] = useState(false);
  const [text, setText] = useState("");
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.("input, textarea, select");
      if (document.querySelector("dialog[open]") || !((e.key === "/" && !typing) || (e.key === "k" && (e.ctrlKey || e.metaKey)))) return;
      e.preventDefault(); setText(""); setOn(true);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (s: string) => words.every((w) => s.toLowerCase().includes(w));
  const t = tradeOf(d.agency);
  const people = mine({ d, me });
  const found = [
    ...people.filter((b) => hit(`${b.name} ${wantsOf(b)} ${b.email ?? ""} ${b.phone ? `${b.phone} ${digits(b.phone)}` : ""}`)).map((b) => ({ id: b.id, icon: <Avatar name={b.name} />, name: b.name, says: wantsOf(b), run: () => open(b.id) })),
    ...d.listings.filter((l) => words.length && hit(`${titleOf(l)} ${l.home}`)).map((l) => ({ id: l.id, icon: <span className="avatar"><Icon name={t.icon} size={18} /></span>, name: titleOf(l), says: `${price(l.price)}, ${stateName(l.state, t).toLowerCase()}`, run: () => go(`listings/${l.id}`) })),
    ...pages.filter(([, name]) => words.length && hit(name)).map(([id, name]) => ({ id, icon: <span className="avatar"><Icon name="next" size={18} /></span>, name, says: "Page", run: () => go(id) })),
  ].slice(0, 8);
  const run = (x?: (typeof found)[number]) => { if (x) { setOn(false); x.run(); } };
  return (
    <>
      <button type="button" className="btn find" onClick={() => { setText(""); setOn(true); }} aria-label={`Find a ${t.buyer} or ${t.item}`} title={`Find a ${t.buyer} or ${t.item} (press /)`}><Icon name="find" /><span>Find</span></button>
      {on && (
        <Sheet label="Find" onClose={() => setOn(false)}>
          <form className="form" onSubmit={(e) => { e.preventDefault(); run(found[0]); }}>
            <label className="field finder">Find a {t.buyer}, {t.item} or page<input type="text" enterKeyHint="go" data-first autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} placeholder={t.areas ? "Maya, JBR, calendar" : "Maya, desks, calendar"} /></label>
          </form>
          {found.length ? <ul className="list">{found.map((x) => <li key={x.id}><button type="button" onClick={() => run(x)}>{x.icon}<span><b>{x.name}</b><small>{x.says}</small></span><Icon name="next" size={18} /></button></li>)}</ul> : <p className="soft gap">Nothing matches &quot;{text}&quot;.</p>}
        </Sheet>
      )}
    </>
  );
}
