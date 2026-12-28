"use client";

import { useState } from "react";
import { isOpen } from "@/lib/crm";
import { changes, readNote, saveNote, whoIn } from "@/lib/note";
import { change } from "@/lib/store";
import { tradeOf } from "@/lib/trade";
import { many, Sheet, type Page } from "./Bits";
import { kindsIn } from "./Homes";
import { mine } from "./Buyers";
import { Icon } from "./Icon";

/** Type what happened, see what would change, then agree. Nothing is saved before that. */
export function NoteBox({ d, me, now, buyer, onDone }: Pick<Page, "d" | "me" | "now"> & { buyer?: string; onDone: () => void }) {
  const [text, setText] = useState("");
  const [pick, setPick] = useState("");
  const [off, setOff] = useState<string[]>([]);
  const t = tradeOf(d.agency);
  const people = mine({ d, me }).filter(isOpen);
  const named = whoIn(text, people);
  const b = people.find((x) => x.id === (buyer ?? (pick || named?.id)));
  const found = readNote(text, now, t, t.areas ? d.listings.map((l) => l.area) : kindsIn(d));
  const list = b && text.trim() ? changes(b, found, now, t) : [];
  const keys = list.map((c) => c.key).filter((k) => !off.includes(k));
  const save = () => {
    if (!b) return;
    change((x, at) => saveNote(x, b.id, found, keys, text, at, me.name), keys.length ? `${many(keys.length, "change")} saved for ${b.name}.` : `Note saved for ${b.name}.`);
    onDone();
  };
  return (
    <div className="form">
      <label className="field">What happened?<textarea value={text} onChange={(e) => { setText(e.target.value); setOff([]); }} rows={3} maxLength={400} placeholder={`Spoke to ${b?.name ?? people[0]?.name ?? "Maya"}. ${t.noteHint}`} /></label>
      {!buyer && text.trim() !== "" && <label className="field">Who is it about?<select value={b?.id ?? ""} onChange={(e) => setPick(e.target.value)}><option value="" disabled>Choose a {t.buyer}</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      {b && text.trim() !== "" && (
        <div aria-live="polite">
          {list.length > 0 ? <h3>Sila will change this</h3> : <p className="soft small">No changes found in this note. You can still keep it in {b.name}&apos;s journey.</p>}
          <ul className="changes">
            {list.map((c) => (
              <li key={c.key}><label><input type="checkbox" checked={!off.includes(c.key)} onChange={() => setOff(off.includes(c.key) ? off.filter((k) => k !== c.key) : [...off, c.key])} /><span>{c.name}<b>{c.from && <>{c.from === "Not asked yet" ? <em>{c.from}</em> : <s>{c.from}</s>}<span className="sr"> changes to </span><i aria-hidden="true"> → </i></>}{c.to}</b></span></label></li>
            ))}
          </ul>
        </div>
      )}
      <p className="soft small">Sila looks for words it knows, like {t.areas ? "areas" : t.items}, budgets and days. It isn&apos;t AI, so check the list before you save.</p>
      <div className="acts"><button type="button" className="btn main" disabled={!b || !text.trim()} onClick={save}>{keys.length ? `Save ${many(keys.length, "change")}` : "Save note"}</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div>
    </div>
  );
}

export function QuickNote(page: Pick<Page, "d" | "me" | "now">) {
  const [on, setOn] = useState(false);
  if (!mine(page).some(isOpen)) return null;
  return (
    <>
      <button type="button" className="btn" onClick={() => setOn(true)}><Icon name="note" />Quick note</button>
      {on && <Sheet label="Quick note" onClose={() => setOn(false)}><h2 className="sheet-title">Quick note</h2><NoteBox {...page} onDone={() => setOn(false)} /></Sheet>}
    </>
  );
}
