"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "@/lib/cloud";
import { wantsOf } from "@/lib/match";
import { FAIR, intake, MOST_ROWS, NOBODY, place, type Intake } from "@/lib/people";
import { may } from "@/lib/saas";
import { change } from "@/lib/store";
import { tradeOf } from "@/lib/trade";
import { many, Sheet, type Page } from "./Bits";
import { WhoField, whoIn } from "./Contact";
import { Icon } from "./Icon";

/** Brings in a list from a spreadsheet. Nothing is saved until someone has seen what was understood. */
export function ImportForm({ d, me, now, onDone }: Pick<Page, "d" | "me" | "now"> & { onDone: () => void }) {
  const [got, setGot] = useState<Intake>();
  const [text, setText] = useState("");
  const [bad, setBad] = useState("");
  const online = useSession().at === "in";
  const t = tradeOf(d.agency);
  const read = (list: string) => { const x = intake(list, d, t, now, me.name, () => crypto.randomUUID()); setBad(x.error ?? ""); setGot(x.error ? undefined : x); };
  const pick = async (file?: File) => {
    if (!file) return;
    if (/\.(xlsx?|numbers|ods|pdf|docx?)$/i.test(file.name)) { setBad("That file can't be read here. In your spreadsheet, choose Save as or Download, then CSV."); return; }
    if (file.size > 2_000_000) { setBad(`That file is too big. Bring in up to ${MOST_ROWS} rows at a time.`); return; }
    read(await file.text().catch(() => ""));
  };
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const own = me.role !== "admin";
    const who = own ? NOBODY : whoIn(new FormData(e.currentTarget));
    const list = got!.ready.map((b) => (own ? { ...b, agent: me.name } : b));
    change((x, at) => place({ ...x, mine: true, buyers: [...x.buyers, ...list] }, list.map((b) => b.id), who, at),
      `${many(list.length, t.buyer, t.buyers)} added${who === FAIR ? " and shared out" : own || who === NOBODY ? "" : ` for ${who}`}.`);
    onDone();
  };
  if (!got) return (
    <div className="form">
      <h2>Bring in a list</h2>
      <p className="soft">Save your spreadsheet as a CSV file, then choose it here. You&apos;ll see what Sila understood before anything is added.</p>
      <label className="btn main pick"><Icon name="up" />Choose a CSV file<input type="file" className="sr" accept=".csv,.tsv,.txt,text/csv" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <label className="field">Or paste the rows, with the column names on top<textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Name, Phone, Email, Looking for, Budget\nNoura, +44 7700 900321, noura@example.com, ${t.areas ? '"2-bed, JLT", 1.4M' : "Desks, 12000"}`} /></label>
      {bad && <p className="bad" role="alert">{bad}</p>}
      <div className="acts"><button type="button" className="btn" disabled={!text.trim()} onClick={() => read(text)}>Read the rows</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div>
      <p className="soft small">{online ? `Saved online for your ${t.firm} once you add them.` : "The list is read in this browser and never sent anywhere."}</p>
    </div>
  );
  const { ready, skipped } = got;
  return (
    <form className="form" onSubmit={save}>
      <h2>{ready.length ? `${many(ready.length, t.buyer, t.buyers)} ready to add` : "Nobody new in this list"}</h2>
      {ready.length > 0 && <ul className="plain found">{ready.slice(0, 5).map((b) => <li key={b.id}><span><b>{b.name}</b><small>{[wantsOf(b), b.phone, b.email].filter(Boolean).join(" · ")}</small></span></li>)}{ready.length > 5 && <li className="soft">and {ready.length - 5} more</li>}</ul>}
      {skipped.length > 0 && <details className="matters" open={!ready.length}><summary>{many(skipped.length, "row")} left out</summary><ul className="plain">{skipped.slice(0, 40).map((x) => <li key={x.line}><span>{x.name || `Row ${x.line}`}</span><span className="soft small">{x.why}</span></li>)}</ul></details>}
      {ready.length > 0 && <WhoField d={d} me={me} many />}
      <div className="acts">{ready.length > 0 && <button type="submit" className="btn main">Add {ready.length === 1 ? "them" : `all ${ready.length}`}</button>}<button type="button" className="btn" onClick={() => setGot(undefined)}>Choose another list</button></div>
      {ready.length > 0 && <p className="soft small">Anything Sila couldn&apos;t place is kept as a note on that person.</p>}
    </form>
  );
}
export function ImportList({ d, me, now }: Pick<Page, "d" | "me" | "now">) {
  const [on, setOn] = useState(false);
  if (!may(me, "add")) return null;
  return (
    <>
      <button type="button" className="btn" onClick={() => setOn(true)}><Icon name="up" />Bring in a list</button>
      {on && <Sheet label="Bring in a list" onClose={() => setOn(false)}><ImportForm d={d} me={me} now={now} onDone={() => setOn(false)} /></Sheet>}
    </>
  );
}
