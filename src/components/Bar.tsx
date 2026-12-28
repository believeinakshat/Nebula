"use client";

import { useState } from "react";
import type { Data } from "@/lib/crm";
import { isOpen } from "@/lib/crm";
import { may } from "@/lib/saas";
import { tradeOf } from "@/lib/trade";
import { Sheet, type Page } from "./Bits";
import { BuyerForm, mine } from "./Buyers";
import { type PageLink, Extras } from "./Header";
import { Icon } from "./Icon";
import { ImportForm } from "./Import";
import { HomeForm } from "./Listings";
import { NoteBox } from "./Note";
import { AddTask } from "./Tasks";

type Add = "menu" | "note" | "buyer" | "list" | "task" | "home";
/** On a phone the menu and the Add button stay at the bottom, where a thumb can reach them. */
export function Bar({ pages, page, d, me, now }: { pages: readonly PageLink[]; page: string; d: Data; now: number; me?: Page["me"] }) {
  const [add, setAdd] = useState<Add>();
  const [more, setMore] = useState(false);
  const close = () => setAdd(undefined);
  const link = ([id, name, icon]: PageLink) => <a key={id} href={`#${id}`} aria-current={id === page ? "page" : undefined}><Icon name={icon} />{name}</a>;
  if (!me) return <nav className="bar" aria-label="Main menu">{pages.map(link)}</nav>;
  const t = tradeOf(d.agency);
  const first = pages.filter(([id]) => ["home", "buyers", "tasks"].includes(id));
  const rest = pages.filter((x) => !first.includes(x));
  const some = mine({ d, me }).some(isOpen);
  const can: [Add, string, "note" | "people" | "list" | "up" | "home" | "box", boolean][] = [["note", "Quick note", "note", some], ["task", "New task", "list", some], ["buyer", `New ${t.buyer}`, "people", may(me, "add")], ["home", `New ${t.item}`, t.icon, may(me, "listings")], ["list", `Bring in a list of ${t.buyers}`, "up", may(me, "add")]];
  return (
    <>
      <nav className="bar" aria-label="Main menu">
        {first.slice(0, 2).map(link)}
        <button type="button" className="plus" onClick={() => setAdd("menu")} aria-label="Add something"><Icon name="plus" size={26} /></button>
        {first.slice(2).map(link)}
        <button type="button" onClick={() => setMore(true)} aria-current={rest.some(([id]) => id === page) ? "page" : undefined}><Icon name="more" />More</button>
      </nav>
      {more && <Sheet label="More" low onClose={() => setMore(false)}><h2 className="sheet-title">More</h2><nav className="menu" aria-label="More pages" onClick={(e) => (e.target as HTMLElement).closest("a") && setMore(false)}>{rest.map(link)}</nav><div className="acts gap"><Extras about /></div></Sheet>}
      {add === "menu" && <Sheet label="Add" low onClose={close}><h2 className="sheet-title">Add</h2><div className="menu">{can.filter((x) => x[3]).map(([id, name, icon]) => <button key={id} type="button" onClick={() => setAdd(id)}><Icon name={icon} />{name}</button>)}</div></Sheet>}
      {add === "note" && <Sheet key="note" label="Quick note" onClose={close}><h2 className="sheet-title">Quick note</h2><NoteBox d={d} me={me} now={now} onDone={close} /></Sheet>}
      {add === "task" && <Sheet key="task" label="New task" onClose={close}><AddTask d={d} me={me} now={now} onDone={close} /></Sheet>}
      {add === "buyer" && <Sheet key="buyer" label={`New ${t.buyer}`} onClose={close}><BuyerForm d={d} me={me} onDone={close} /></Sheet>}
      {add === "list" && <Sheet key="list" label="Bring in a list" onClose={close}><ImportForm d={d} me={me} now={now} onDone={close} /></Sheet>}
      {add === "home" && <Sheet key="home" label={`New ${t.item}`} onClose={close}><HomeForm d={d} me={me} onDone={close} /></Sheet>}
    </>
  );
}
