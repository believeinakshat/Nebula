"use client";

import { useState } from "react";
import { isOpen } from "@/lib/nebula";
import { changes, readNote, saveNote, whoIn } from "@/lib/note";
import { change } from "@/lib/store";
import { many, Sheet, type Page } from "./Bits";
import { mine } from "./Buyers";
import { Icon } from "./Icon";

/** Type what happened, see what would change, then agree. Nothing is saved before that. */
export function NoteBox({ d, me, now, buyer, onDone }: Pick<Page, "d" | "me" | "now"> & { buyer?: string; onDone: () => void }) {
  const [text, setText] = useState("");
  const [pick, setPick] = useState("");
  const [off, setOff] = useState<string[]>([]);
  const people = mine({ d, me }).filter(isOpen);
  const named = whoIn(text, people);
  const b = people.find((x) => x.id === (buyer ?? (pick || named?.id)));
  const found = readNote(text, now, d.listings.map((l) => l.area));
  const list = b && text.trim() ? changes(b, found, now) : [];
  const keys = list.map((c) => c.key).filter((k) => !off.includes(k));
  const save = () => {
    if (!b) return;
    change((x, at) => saveNote(x, b.id, found, keys, text, at, me.name), keys.length ? `${many(keys.length, "change")} saved for ${b.name}.` : `Note saved for ${b.name}.`);
    onDone();
  };
  return (
    <div className="form">
      <label className="field">What happened?<textarea value={text} onChange={(e) => { setText(e.target.value); setOff([]); }} rows={3} maxLength={400} placeholder={`Spoke to ${b?.name ?? people[0]?.name ?? "Maya"}. 2-bed in Marina or JBR, up to 2.5M, needs parking, call Friday`} /></label>
      {!buyer && text.trim() !== "" && <label className="field">Who is it about?<select value={b?.id ?? ""} onChange={(e) => setPick(e.target.value)}><option value="" disabled>Choose a buyer</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      {b && text.trim() !== "" && (
        <div aria-live="polite">
          {list.length > 0 ? <h3>Nebula will change this</h3> : <p className="soft small">No changes found in this note. You can still keep it in {b.name}&apos;s journey.</p>}
          <ul className="changes">
            {list.map((c) => (
              <li key={c.key}><label><input type="checkbox" checked={!off.includes(c.key)} onChange={() => setOff(off.includes(c.key) ? off.filter((k) => k !== c.key) : [...off, c.key])} /><span>{c.name}<b>{c.from && <>{c.from === "Not asked yet" ? <em>{c.from}</em> : <s>{c.from}</s>}<span className="sr"> changes to </span><i aria-hidden="true"> → </i></>}{c.to}</b></span></label></li>
            ))}
          </ul>
        </div>
      )}
      <p className="soft small">Nebula looks for words it knows, like areas, budgets and days. It isn&apos;t AI, so check the list before you save.</p>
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
