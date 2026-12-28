"use client";

import { useState } from "react";
import { titleOf, toAsk, wantsOf } from "@/lib/match";
import { has, isOpen, stageOf, type Buyer, type Data, type Kind } from "@/lib/crm";
import { assign, booked, hint, homesFor, isLate, lookIn, nextOf, stepText, summary, takeHint, titleIn, visitName, whyIn } from "@/lib/steps";
import { change } from "@/lib/store";
import { tradeOf, type Trade } from "@/lib/trade";
import { ago, dayFrom, daysBetween, lower, price, upper } from "@/lib/words";
import { Avatar } from "./Avatar";
import { Sheet, Steps, type Page } from "./Bits";
import { LogTiles, planCall, record, sellers } from "./Buyers";
import { Choose } from "./Choose";
import { EditContact, Reach, SamePerson } from "./Contact";
import { Icon } from "./Icon";
import { EditNeeds, Reasons, Wishes } from "./Homes";
import { NoteBox } from "./Note";
import { Sale } from "./Sale";
import { BuyerScore } from "./Score";
import { AddTask } from "./Tasks";
import { BookViewing, HowWas, outcome } from "./Viewings";

const said = (t: Trade): Record<Kind, string> => ({ new: "New enquiry", call: "Call", viewing: upper(t.visit), offer: "Offer", deal: "Deal done", lost: "Not buying any more" });
type Doing = "contact" | "choose" | "task" | "view" | "wait" | "wish" | "note" | "left";

/** Everything open for one buyer. Plans take one tap, because a step nobody writes down gets forgotten. */
function Next({ b, d, now, me, doing, setDoing }: { b: Buyer; doing?: Doing; setDoing: (x?: Doing) => void } & Pick<Page, "d" | "now" | "me">) {
  const t = tradeOf(d.agency);
  const next = nextOf(b, d);
  const wait = (why: string, days: number) => { change((x) => ({ ...x, buyers: x.buyers.map((y) => (y.id === b.id ? { ...y, wait: { why, until: dayFrom(now, days) } } : y)) }), `No reminders for ${b.name} for ${days} days.`); setDoing(); };
  const tasks = d.tasks.filter((x) => x.buyer === b.id && !x.done).sort((x, y) => x.due - y.due);
  const plans = [...booked(d, b.id).map((v) => ({ id: v.id, step: { what: visitName(d, v), due: v.at, kind: "viewing" as const }, drop: (x: Data): Data => ({ ...x, viewings: x.viewings.map((y) => (y.id === v.id ? { ...y, state: "off" } : y)) }), say: "Cancel" })),
    ...tasks.map((k) => ({ id: k.id, step: { what: k.what, due: k.due, kind: "task" as const }, drop: (x: Data): Data => ({ ...x, tasks: x.tasks.map((y) => (y.id === k.id ? { ...y, done: true } : y)) }), say: "Done" }))];
  return (
    <section>
      <h3>Next step</h3>
      {plans.length > 0 && <ul className="plain">{plans.map((p) => <li key={p.id}><span className={isLate(p.step, now) ? "bad" : undefined}>{stepText(p.step, now)}</span><button type="button" className="text-link" aria-label={`${p.say}: ${p.step.what}`} onClick={() => change(p.drop, p.say === "Done" ? "Done." : `${upper(t.visit)} cancelled.`)}>{p.say}</button></li>)}</ul>}
      {!plans.length && <p className={next ? "soft gap" : "bad gap"}>{next ? `${stepText(next, now)}${next.kind === "wait" ? `: ${lower(next.what)}` : ""}.` : `Nothing is planned with ${b.name}. What's next?`}</p>}
      {doing === "task" ? <AddTask d={d} me={me} now={now} buyer={b.id} onDone={() => setDoing()} />
        : doing === "view" ? <BookViewing b={b} d={d} me={me} now={now} onDone={() => setDoing()} />
        : doing === "wait" ? <div className="chips">{t.waits.map((why) => <button key={why} type="button" className="btn" onClick={() => wait(why, 7)}>{why}</button>)}<p className="soft small">Sila stops reminding you for a week.</p><button type="button" className="text-link" onClick={() => setDoing()}>Back</button></div>
        : <div className="chips"><button type="button" className="btn" onClick={() => planCall(b, me, now, 1, "tomorrow")}>Call tomorrow</button><button type="button" className="btn" onClick={() => planCall(b, me, now, 3, "three days from now")}>Call in 3 days</button><button type="button" className="btn" onClick={() => setDoing("view")}>Book a {t.visit}</button><button type="button" className="btn" onClick={() => setDoing("wait")}>Waiting</button><button type="button" className="btn" onClick={() => setDoing("task")}>Add a task</button></div>}
    </section>
  );
}

export function BuyerSheet({ b, d, now, me, onClose }: { b: Buyer; onClose: () => void } & Pick<Page, "d" | "now" | "me">) {
  const [doing, setDoing] = useState<Doing>();
  const [home, setHome] = useState<string>();
  const open = isOpen(b);
  const t = tradeOf(d.agency);
  const SAID = said(t);
  const due = booked(d, b.id).find((v) => v.at <= now);
  const learn = open ? hint(b, d) : null;
  const homes = open ? homesFor(b, d, now) : [];
  const ask = toAsk(b, t);
  const give = (agent: string | null) => change((x, at) => assign(x, b.id, agent, at), agent ? `${b.name} is with ${agent} now, plans included.` : t.areas ? `${b.name} has no agent now.` : `Nobody looks after ${b.name} now.`);
  const [all, setAll] = useState(false);
  const read = () => change((x) => ({ ...x, buyers: x.buyers.map((y) => (y.id === b.id ? { ...y, handed: null } : y)) }), "");
  const story = [...b.log.map((e, i) => ({ at: e.at, i, name: SAID[e.kind], by: e.by, more: e.why ?? (e.amount !== undefined ? price(e.amount) : undefined) })), ...b.notes.map((n, i) => ({ at: n.at, i: i + 0.5, name: "Note", by: n.by, more: n.text })),
    ...d.viewings.filter((v) => v.buyer === b.id && (v.said || v.state === "missed")).map((v) => ({ at: v.at, i: 99, name: titleIn(d, v), by: v.by, more: v.said ? `${outcome(v.said, t)}${v.why ? `, ${lower(v.why)}` : ""}` : "didn't show up" })),
    ...Object.entries(b.picks ?? {}).flatMap(([id, p]) => { const l = d.listings.find((x) => x.id === id); return l ? [{ at: p.at, i: 50, name: titleOf(l), by: b.name, more: p.said === "yes" ? "picked it from the list" : `said no from the list${p.why ? `, ${lower(p.why)}` : ""}` }] : []; })].sort((x, y) => y.at - x.at || y.i - x.i);
  return (
    <Sheet label={b.name} side onClose={onClose} foot={open && doing !== "note" && (
      <div className="log"><p><b>What happened?</b><button type="button" className="text-link" onClick={() => setDoing("note")}><Icon name="note" size={16} />Type a note instead</button></p><LogTiles b={b} t={t} me={me} /></div>
    )}>
      <div className="who"><Avatar name={b.name} /><div><h2>{b.name}</h2><p className="soft small">{wantsOf(b)}</p></div></div>
      {doing === "contact" ? <EditContact b={b} onDone={() => setDoing(undefined)} /> : <><Reach b={b} /><button type="button" className="text-link" onClick={() => setDoing("contact")}>{b.phone || b.email ? "Change contact details" : "Add a phone or email"}</button></>}
      <SamePerson b={b} d={d} me={me} />
      <div className="stage-line"><Steps stage={stageOf(b)} /><b>{has(b, "lost") ? "Finished" : t.stages[stageOf(b)]}</b></div>
      <p className={`why ${lookIn(b, d, now)}`}>{whyIn(b, d, now)}.</p>
      {b.handed && b.agent === me.name && (
        <section className="tint-box"><h3 className="ask">{b.handed.from ? `Handed over by ${b.handed.from}` : "New to you"}</h3><ul className="brief">{summary(b, d, now).map((x) => <li key={x}>{x}</li>)}</ul><div className="acts mid"><button type="button" className="btn" onClick={read}>Got it</button></div></section>
      )}
      {doing === "note" ? <section className="tint-box"><NoteBox d={d} me={me} now={now} buyer={b.id} onDone={() => setDoing(undefined)} /></section>
        : due && <section className="tint-box"><HowWas key={due.id} v={due} name={b.name} d={d} me={me} /></section>}
      {learn && <section className="hint learn"><p>{b.name} said no to {learn.home}: {lower(learn.why)}. Save &quot;{learn.name}&quot; as {learn.feel === "avoid" ? "something to avoid" : "a must-have"}?</p><div className="acts"><button type="button" className="btn" onClick={() => change((x) => takeHint(x, b.id, learn, true), `${b.name}'s wishes saved.`)}>Yes, save it</button><button type="button" className="text-link" onClick={() => change((x) => takeHint(x, b.id, learn, false), "")}>No</button></div></section>}
      {open && <BuyerScore b={b} d={d} now={now} />}
      <Sale b={b} d={d} me={me} now={now} />
      {open && <Next b={b} d={d} now={now} me={me} doing={doing} setDoing={(x) => { setHome(undefined); setDoing(x); }} />}
      {open && (
        <>
          <div className="head"><h3>{upper(t.items)} that fit</h3>{homes.length > 0 && <button type="button" className="text-link" onClick={() => setDoing("choose")}>Let {b.name} choose</button>}</div>
          {homes.length === 0 && <p className="soft gap">Nothing on offer fits right now.</p>}
          <ul className="homes">
            {homes.map((m) => (
              <li key={m.it.id}><div className="head"><b>{titleOf(m.it)}</b><b>{price(m.it.price)}</b></div><Reasons fit={m} stale={m.stale} />{b.picks?.[m.it.id] && <p className="good small">{b.name} likes this one</p>}
                {home === m.it.id ? <BookViewing b={b} d={d} me={me} now={now} home={m.it.id} onDone={() => setHome(undefined)} /> : !booked(d, b.id).some((v) => v.listing === m.it.id) ? <button type="button" className="text-link" aria-label={`Book a ${t.visit} ${t.areas ? "of" : "about"} ${titleOf(m.it)}`} onClick={() => { setDoing(undefined); setHome(m.it.id); }}>Book a {t.visit}</button> : <p className="good small">{upper(t.visit)} booked</p>}</li>
            ))}
          </ul>
        </>
      )}
      <div className="head"><h3>What they want</h3>{open && doing !== "wish" && <button type="button" className="text-link" onClick={() => setDoing("wish")}>Change</button>}</div>
      {doing === "wish" ? <EditNeeds b={b} d={d} onDone={() => setDoing(undefined)} /> : <Wishes b={b} t={t} />}
      {open && ask.length > 0 && doing !== "wish" && <p className="soft small">Still to ask: {ask.join(", ")}.</p>}
      {open && me.role === "admin" && (
        <>
          <h3>Who looks after {b.name}?</h3>
          <div className="pills small-pills">
            {sellers(d).map((m) => <button key={m.name} type="button" aria-pressed={m.name === b.agent} onClick={() => m.name !== b.agent && give(m.name)}>{m.name}<b>{d.buyers.filter((x) => x.agent === m.name && isOpen(x)).length}</b></button>)}
            {b.agent && <button type="button" onClick={() => give(null)}>Nobody</button>}
          </div>
        </>
      )}
      <h3>Journey</h3>
      <p className="soft small">Came from: {lower(b.source)}. {upper(t.seller)}: {b.agent ?? "nobody yet"}.</p>
      <ol className="journey">
        {(all ? story : story.slice(0, 4)).map((e) => <li key={`${e.name}${e.i}${e.at}`}><b>{e.name}{e.more && <small>{e.more}</small>}</b><span>{e.by ? `${e.by}, ` : ""}{ago(daysBetween(e.at, now))}</span></li>)}
      </ol>
      {!all && story.length > 4 && <button type="button" className="text-link" onClick={() => setAll(true)}>Show all {story.length}</button>}
      {open && (doing === "left"
        ? <><h3>Why did {b.name} stop?</h3><div className="chips">{t.left.map((why) => <button key={why} type="button" className="btn" onClick={() => { record(t, b, "lost", me.name, why); onClose(); }}>{why}</button>)}<button type="button" className="text-link" onClick={() => setDoing(undefined)}>Back</button></div></>
        : <button type="button" className="text-link" onClick={() => setDoing("left")}>Not buying any more</button>)}
      {doing === "choose" && <Choose b={b} d={d} me={me} now={now} onClose={() => setDoing(undefined)} />}
    </Sheet>
  );
}
