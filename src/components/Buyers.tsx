"use client";

import { useState, type FormEvent } from "react";
import { ago, callList, daysBetween, daysQuiet, dueIn, has, isOpen, log, lookOf, matches, money, reason, stageOf, STAGES, toCsv, type Buyer, type Data, type Kind } from "@/lib/nebula";
import { may } from "@/lib/saas";
import { change } from "@/lib/store";
import { Avatar } from "./Avatar";
import { many, Sheet, State, Steps, Tabs, Title, type Page } from "./Bits";
import { Icon } from "./Icon";
import { AddTask } from "./Tasks";

const SAID: Record<Kind, string> = { new: "New enquiry", call: "Call", viewing: "Viewing", offer: "Offer", deal: "Deal done", lost: "Not buying any more" };
const TILES = [["call", "phone", "Call"], ["viewing", "home", "Viewing"], ["offer", "file", "Offer"], ["deal", "key", "Deal done"]] as const;
const edit = (id: string, next: (b: Buyer) => Buyer) => (d: Data): Data => ({ ...d, buyers: d.buyers.map((b) => (b.id === id ? next(b) : b)) });

/** The buyers this person may see. */
export const mine = ({ d, me }: Pick<Page, "d" | "me">) => (may(me, "seeAll") ? d.buyers : d.buyers.filter((b) => b.agent === me.name));
/** People who can look after buyers. */
export const sellers = (d: Data) => d.members.filter((m) => m.state === "active" && !m.owner);
export const record = (b: Buyer, kind: Kind, by: string) =>
  change((d, at) => edit(b.id, (x) => log(x, kind, at, by))(d), kind === "deal" ? `Deal done with ${b.name}!` : kind === "lost" ? `${b.name} moved to finished.` : `${SAID[kind]} with ${b.name} saved.`);

/** One tap says what happened, and the stage, targets and team page follow. */
export function LogTiles({ b, me, after }: { b: Buyer; me: Page["me"]; after?: () => void }) {
  const tiles = TILES.filter(([kind]) => kind !== "deal" || may(me, "deal"));
  return (
    <>
      <div className="tiles">
        {tiles.map(([kind, icon, name]) => <button key={kind} type="button" className={`tile ${kind}`} onClick={() => { record(b, kind, me.name); after?.(); }}><Icon name={icon} />{name}</button>)}
      </div>
      {tiles.length < TILES.length && <p className="soft small gap">Your admin records the deals here.</p>}
    </>
  );
}

export function BuyerSheet({ b, d, now, me, onClose }: { b: Buyer; onClose: () => void } & Pick<Page, "d" | "now" | "me">) {
  const [task, setTask] = useState(false);
  const open = isOpen(b);
  const give = (agent: string | null) => { change(edit(b.id, (x) => ({ ...x, agent })), agent ? `${b.name} is with ${agent} now.` : `${b.name} has no agent now.`); onClose(); };
  const homes = d.listings.filter((l) => l.state === "Available" && matches(l, [b]).length);
  const tasks = d.tasks.filter((t) => t.buyer === b.id && !t.done);
  return (
    <Sheet label={b.name} side onClose={onClose}>
      <div className="who"><Avatar name={b.name} /><div><h2>{b.name}</h2><p className="soft small">{b.wants}</p></div></div>
      <div className="stage-line"><Steps stage={stageOf(b)} /><b>{has(b, "lost") ? "Finished" : STAGES[stageOf(b)]}</b></div>
      <p className={`why ${lookOf(b, now)}`}>{reason(b, now)}.</p>
      <dl className="facts"><div><dt>Budget</dt><dd>{money(b.value)}</dd></div><div><dt>Came from</dt><dd>{b.source}</dd></div><div><dt>Agent</dt><dd>{b.agent ?? "Nobody yet"}</dd></div></dl>
      {open && <section className="tint-box"><h3 className="ask">What happened?</h3><LogTiles b={b} me={me} after={onClose} /></section>}
      {open && me.role === "admin" && (
        <>
          <h3>Who looks after {b.name}?</h3>
          <div className="pills small-pills">
            {sellers(d).map((m) => <button key={m.name} type="button" aria-pressed={m.name === b.agent} onClick={() => m.name !== b.agent && give(m.name)}>{m.name}<b>{d.buyers.filter((x) => x.agent === m.name && isOpen(x)).length}</b></button>)}
            {b.agent && <button type="button" onClick={() => give(null)}>Nobody</button>}
          </div>
        </>
      )}
      {homes.length > 0 && open && <><h3>Homes that fit</h3><ul className="plain">{homes.map((l) => <li key={l.id}><span>{l.title}</span><b>{money(l.price)}</b></li>)}</ul></>}
      {open && (
        <>
          <h3>To do</h3>
          {tasks.length > 0 && <ul className="plain">{tasks.map((t) => <li key={t.id}><span>{t.what}</span><span className={dueIn(t, now) === "late" ? "bad" : "soft"}>{dueIn(t, now) === "late" ? "Late" : new Date(t.due).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></li>)}</ul>}
          {task ? <AddTask d={d} me={me} now={now} buyer={b.id} onDone={() => { setTask(false); onClose(); }} /> : <button type="button" className="text-link" onClick={() => setTask(true)}>Add a task</button>}
        </>
      )}
      <h3>Journey</h3>
      <ol className="journey">
        {b.log.map((e, i) => ({ ...e, i })).reverse().map((e) => <li key={e.i}><b>{SAID[e.kind]}</b><span>{e.by ? `${e.by}, ` : ""}{ago(daysBetween(e.at, now))}</span></li>)}
      </ol>
      {open && <button type="button" className="text-link" onClick={() => { record(b, "lost", me.name); onClose(); }}>Not buying any more</button>}
    </Sheet>
  );
}

const SOURCES = ["Website", "Property portal", "Referral", "Walk-in"];
export function AddBuyer({ me }: { me: Page["me"] }) {
  const [on, setOn] = useState(false);
  if (!may(me, "add")) return null;
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const [name, wants, source] = ["name", "wants", "source"].map((k) => String(form.get(k)).trim());
    const value = Math.round(Number(form.get("value")));
    const field = e.currentTarget.elements.namedItem(name ? "wants" : "name") as HTMLInputElement;
    if (!name || !wants) { field.setCustomValidity("Please fill this in."); field.reportValidity(); return; }
    change((d, at) => ({ ...d, mine: true, buyers: [...d.buyers, { id: crypto.randomUUID(), name, wants, value, source, agent: me.role === "agent" ? me.name : null, log: [{ at, kind: "new" }] }] }), `${name} added.`);
    setOn(false);
  };
  const clear = (e: FormEvent<HTMLInputElement>) => e.currentTarget.setCustomValidity("");
  return (
    <>
      <button type="button" className="btn main" onClick={() => setOn(true)}><Icon name="plus" />Add buyer</button>
      {on && (
        <Sheet label="New buyer" onClose={() => setOn(false)}>
          <form className="form" onSubmit={save}>
            <h2>New buyer</h2>
            <label className="field">Name<input name="name" maxLength={24} required autoComplete="off" onInput={clear} /></label>
            <label className="field">Looking for<input name="wants" maxLength={40} required autoComplete="off" placeholder="2-bed, Dubai Marina" onInput={clear} /></label>
            <label className="field">Budget in AED<input name="value" type="number" inputMode="numeric" min={0} max={999999999} required placeholder="1500000" /></label>
            <label className="field">Came from<select name="source">{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <p className="soft small">Saved only in this browser. Please don&apos;t add phone numbers or other private details.</p>
            <div className="acts"><button type="submit" className="btn main">Add buyer</button><button type="button" className="btn" onClick={() => setOn(false)}>Cancel</button></div>
          </form>
        </Sheet>
      )}
    </>
  );
}

export function Buyers({ d, now, me, open }: Page) {
  const [tab, setTab] = useState<"all" | "call" | "loose" | "done">("all");
  const [find, setFind] = useState("");
  const all = mine({ d, me });
  const team = may(me, "seeAll");
  const calls = callList(all, now);
  const live = all.filter(isOpen);
  const sets = { all: [...calls, ...live.filter((b) => !calls.includes(b))], call: calls, loose: live.filter((b) => !b.agent), done: all.filter((b) => !isOpen(b)) };
  const word = find.trim().toLowerCase();
  const rows = sets[tab].filter((b) => `${b.name} ${b.wants} ${b.agent ?? ""} ${b.source}`.toLowerCase().includes(word));
  const save = () => {
    const url = URL.createObjectURL(new Blob(["\ufeff", toCsv(all, now)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "nebula-buyers.csv" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <Title says={team ? "Everyone your agency is helping." : "Everyone you look after."} side={<>{may(me, "export") && <button type="button" className="btn" onClick={save}><Icon name="down" />Save as CSV</button>}<AddBuyer me={me} /></>}>{many(live.length, "open buyer")}</Title>
      <section className="card">
        <div className="head wrap">
          <Tabs label="Show" tab={tab} onTab={setTab} tabs={[["all", "Open", live.length], ["call", "To call", calls.length], ...(team ? [["loose", "No agent", sets.loose.length] as ["loose", string, number]] : []), ["done", "Finished", sets.done.length]]} />
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Search buyers" placeholder="Search" />
        </div>
        {rows.length === 0 ? <p className="soft empty">{word ? "No buyer matches that." : "Nobody here right now."}</p> : (
          <table className="buyers">
            <thead><tr>{["Buyer", "Stage", "Budget", ...(team ? ["Agent"] : []), "Last contact", "Status"].map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id} onClick={() => open(b.id)}>
                  <th scope="row"><button type="button" onClick={(e) => { e.stopPropagation(); open(b.id); }}><Avatar name={b.name} /><span>{b.name}<small>{b.wants}</small></span></button></th>
                  <td>{STAGES[stageOf(b)]}</td>
                  <td className="wide">{money(b.value)}</td>
                  {team && <td className="wide">{b.agent ?? "No agent"}</td>}
                  <td className="wide">{ago(daysQuiet(b, now))}</td>
                  <td><State look={lookOf(b, now)}>{has(b, "lost") ? "Not buying" : undefined}</State></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
