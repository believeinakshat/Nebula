"use client";

import { useState, type FormEvent } from "react";
import { callList, dueIn, isOpen, type Data, type Task } from "@/lib/nebula";
import { change } from "@/lib/store";
import { dayFrom } from "@/lib/words";
import { unplanned } from "@/lib/steps";
import { BuyerRow, many, Sheet, Title, type Page } from "./Bits";
import { mine } from "./Buyers";
import { Icon } from "./Icon";
import { Week } from "./More";
import { myViewings, ViewingList } from "./Viewings";

const day = (at: number) => new Date(at).toLocaleDateString("en-CA");
/** Tasks for this person. Admins see the whole team's. */
export const myTasks = ({ d, me }: Pick<Page, "d" | "me">) => (me.role === "admin" ? d.tasks : d.tasks.filter((t) => t.by === me.name));

export function AddTask({ d, me, now, buyer, onDone }: Pick<Page, "d" | "me" | "now"> & { buyer?: string; onDone: () => void }) {
  const choices = mine({ d, me }).filter(isOpen);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const field = e.currentTarget.elements.namedItem("what") as HTMLInputElement;
    const what = field.value.trim();
    if (!what) { field.setCustomValidity("Please fill this in."); field.reportValidity(); return; }
    const who = buyer ?? String(form.get("buyer"));
    const by = d.buyers.find((b) => b.id === who)?.agent ?? me.name;
    const due = new Date(`${form.get("due")}T00:00`).getTime();
    change((x) => ({ ...x, tasks: [...x.tasks, { id: crypto.randomUUID(), buyer: who, what, due, done: false, by }] }), by === me.name ? "Task added." : `Task added for ${by}.`);
    onDone();
  };
  return (
    <form className="form" onSubmit={save}>
      {!buyer && <h2>New task</h2>}
      {!buyer && <label className="field">Buyer<select name="buyer">{choices.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
      <label className="field">What needs doing?<input name="what" maxLength={60} required autoComplete="off" placeholder="Send the floor plan" onInput={(e) => e.currentTarget.setCustomValidity("")} /></label>
      <label className="field">By when?<input name="due" type="date" required min={day(now)} defaultValue={day(now)} /></label>
      <div className="acts"><button type="submit" className="btn main">Add task</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

export function TaskList({ tasks, d, now, me, open }: { tasks: Task[] } & Page) {
  const tick = (t: Task) => change((x: Data) => ({ ...x, tasks: x.tasks.map((y) => (y.id === t.id ? { ...y, done: !t.done } : y)) }), t.done ? "Back on the list." : "Done.");
  return (
    <ul className="tasks">
      {tasks.map((t) => {
        const when = dueIn(t, now);
        const name = d.buyers.find((b) => b.id === t.buyer)!.name;
        return (
          <li key={t.id} className={t.done ? "ticked" : undefined}>
            <label><input type="checkbox" checked={t.done} onChange={() => tick(t)} /><span>{t.what}<small className={when === "late" && !t.done ? "bad" : undefined}>{when === "late" ? "Late" : when === "today" ? "Today" : new Date(t.due).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}{me.role === "admin" ? `, ${t.by}` : ""}</small></span></label>
            <button type="button" className="text-link" onClick={() => open(t.buyer)}>{name}</button>
          </li>
        );
      })}
    </ul>
  );
}

export function Tasks(page: Page) {
  const { d, now, me, open } = page;
  const [on, setOn] = useState(false);
  const calls = callList(mine(page), now);
  const views = myViewings(d, me);
  const bare = unplanned(mine(page), d).filter((b) => !calls.includes(b));
  const list = [...myTasks(page)].sort((a, b) => a.due - b.due);
  const live = list.filter((t) => !t.done);
  const today = live.filter((t) => dueIn(t, now) !== "later");
  const later = live.filter((t) => dueIn(t, now) === "later");
  const done = list.filter((t) => t.done);
  const block = (name: string, tasks: Task[], none: string) => <section className="card"><h2>{name}</h2>{tasks.length ? <TaskList {...page} tasks={tasks} /> : <p className="soft gap">{none}</p>}</section>;
  return (
    <>
      <Title says="Nebula adds the calls by itself. The tasks are the ones you write down." side={mine(page).some(isOpen) && <button type="button" className="btn main" onClick={() => setOn(true)}><Icon name="plus" />Add task</button>}>{many(calls.length + today.length + views.filter((v) => v.at < dayFrom(now, 1)).length, "thing")} to do today</Title>
      <div className="halves">
        <div className="left"><section className="card"><h2>Calls</h2>{calls.length ? <ul className="list">{calls.map((b) => <BuyerRow key={b.id} b={b} now={now} open={open} />)}</ul> : <p className="soft gap">Nobody is waiting for a call.</p>}</section>
          {bare.length > 0 && <section className="card"><h2>No next step</h2><p className="soft small">Plan something, so nobody is forgotten.</p><ul className="list">{bare.map((b) => <BuyerRow key={b.id} b={b} now={now} open={open} />)}</ul></section>}</div>
        <div className="left"><section className="card"><h2>Viewings</h2>{views.length ? <ViewingList {...page} list={views} /> : <p className="soft gap">Nothing booked.</p>}</section>{block("Today", today, "Nothing else today.")}{block("Later", later, "Nothing planned yet.")}{done.length > 0 && block("Done", done, "")}</div>
      </div>
      <Week {...page} />
      {on && <Sheet label="New task" onClose={() => setOn(false)}><AddTask d={d} me={me} now={now} onDone={() => setOn(false)} /></Sheet>}
    </>
  );
}
