"use client";

import { useEffect, useRef, useState } from "react";
import { wantsOf } from "@/lib/match";
import { myDay, type Todo } from "@/lib/day";
import { dueIn, isOpen, progress, type Data } from "@/lib/crm";
import { summary } from "@/lib/steps";
import { change } from "@/lib/store";
import { tradeOf } from "@/lib/trade";
import { dayFrom } from "@/lib/words";
import { Funnel, many, Stat, Title, type Page } from "./Bits";
import { AddBuyer, LogTiles, planCall } from "./Buyers";
import { Reach } from "./Contact";
import { Activity } from "./Home";
import { Icon } from "./Icon";
import { NoHome, Offers } from "./More";
import { QuickNote } from "./Note";
import { AgentScore } from "./Score";
import { goals } from "./Team";
import { BookViewing, HowWas } from "./Viewings";

const ICON = { result: "calendar", new: "people", call: "phone", task: "list", viewing: "calendar", next: "next" } as const;

/** The one thing to do now, with everything needed to finish it. */
function Now({ x, d, me, now, open }: { x: Todo } & Page) {
  const [book, setBook] = useState(false);
  const { b } = x;
  const t = tradeOf(d.agency);
  const head = useRef<HTMLDivElement>(null);
  // The next thing lands where the last button was, so a double tap must not log it too.
  useEffect(() => {
    const el = head.current!;
    if (document.activeElement === document.body) el.focus({ preventScroll: true });
    el.style.pointerEvents = "none";
    const timer = setTimeout(() => { el.style.pointerEvents = ""; }, 500);
    return () => clearTimeout(timer);
  }, []);
  const read = () => change((y) => ({ ...y, buyers: y.buyers.map((z) => (z.id === b.id ? { ...z, handed: null } : z)) }), "");
  const task = (next: Partial<Data["tasks"][number]>, note: string) => change((y) => ({ ...y, tasks: y.tasks.map((z) => (z.id === x.id ? { ...z, ...next } : z)) }), note);
  const see = <button type="button" className="text-link" onClick={() => open(b.id)}>Open {b.name}</button>;
  if (x.kind === "result") return <div ref={head} tabIndex={-1} className="now-in"><HowWas v={x.v} name={b.name} d={d} me={me} />{see}</div>;
  return (
    <div ref={head} tabIndex={-1} className="now-in">
      <h2 className="ask">{x.title}</h2>
      <p className="soft">{x.says}</p>
      {x.kind !== "new" && <p className="soft small">Wants: {wantsOf(b)}</p>}
      {x.kind === "new" && <><ul className="brief">{summary(b, d, now).map((s) => <li key={s}>{s}</li>)}</ul><button type="button" className="btn main" onClick={read}>Got it</button></>}
      {x.kind === "call" && <><Reach b={b} /><p className="mid small"><b>What happened?</b></p><LogTiles b={b} t={t} me={me} /><button type="button" className="btn" onClick={() => planCall(b, me, now, 1, "tomorrow", "No answer.")}>No answer, try tomorrow</button></>}
      {x.kind === "task" && <div className="acts mid"><button type="button" className="btn main" onClick={() => task({ done: true }, "Done.")}>Done</button><button type="button" className="btn" onClick={() => task({ due: dayFrom(now, 1) }, `${dueIn(x.t, now) === "late" ? "Moved" : "Put off"} to tomorrow.`)}>Move to tomorrow</button></div>}
      {x.kind === "viewing" && <p className="soft small">Sila asks how it went afterwards.</p>}
      {x.kind === "next" && (book ? <BookViewing b={b} d={d} me={me} now={now} onDone={() => setBook(false)} /> : (
        <div className="stack"><button type="button" className="btn" onClick={() => planCall(b, me, now, 1, "tomorrow")}>Call tomorrow</button><button type="button" className="btn" onClick={() => planCall(b, me, now, 3, "three days from now")}>Call in 3 days</button><button type="button" className="btn" onClick={() => setBook(true)}>Book a {t.visit}</button></div>
      ))}
      {see}
    </div>
  );
}

/** An agent's day as one list. The top one is ready to go, and any other can be picked first. */
export function AgentHome(page: Page) {
  const { d, now, me, open } = page;
  const t = tradeOf(d.agency);
  const [pick, setPick] = useState<string>();
  const box = useRef<HTMLElement>(null);
  const own = d.buyers.filter((b) => b.agent === me.name);
  const list = myDay(d, me.name, now);
  const x = list.find((y) => y.id === pick) ?? list[0];
  const done = progress(d.buyers, me.name, now);
  const choose = (id: string) => { setPick(id); if (innerWidth <= 900) box.current?.scrollIntoView({ block: "start" }); };
  return (
    <>
      <Title says={list.length ? `Start at the top, ${me.name}. When you finish one, the next is ready.` : own.some(isOpen) ? `Everyone has a plan, ${me.name}. Nice work.` : `Add your first ${t.buyer} to get going.`} side={<><QuickNote d={d} me={me} now={now} /><AddBuyer me={me} d={d} /></>}>
        {list.length ? `${many(list.length, "thing")} to do today` : "You're done for today"}
      </Title>
      <div className="cols">
        <div className="left">
          {x && (
            <div className="day">
              <section ref={box} className="card tint now" aria-label="Do this now"><Now key={x.id} {...page} x={x} /></section>
              <section className="card"><h2>Today&apos;s list</h2>
                <ol className="list">{list.map((y) => <li key={y.id}><button type="button" aria-pressed={y === x} onClick={() => choose(y.id)}><span className={`avatar kind ${y.kind}`}><Icon name={ICON[y.kind]} size={18} /></span><span><b>{y.title}</b><small className={y.kind === "task" && dueIn(y.t, now) === "late" ? "bad" : undefined}>{y.says}</small></span></button></li>)}</ol>
              </section>
            </div>
          )}
          <div className="stats">{goals(t).map(([key, name]) => { const left = d.targets[key] - done[key]; return <Stat key={key} name={name} value={done[key]} note={`Target ${d.targets[key]}`} badge={left > 0 ? `${left} to go` : "Done"} look={left > 0 ? "wait" : "good"} />; })}</div>
        </div>
        <div className="right"><Offers buyers={own} d={d} now={now} open={open} /><NoHome buyers={own} d={d} now={now} open={open} /><AgentScore m={me} d={d} now={now} own /></div>
        <div className="more"><Funnel buyers={own} t={t} /><Activity d={d} agent={me.name} now={now} /></div>
      </div>
    </>
  );
}
