"use client";

import { activity, callList, dueIn, earned, inTouch, isOpen, lookOf, money, progress, reason, worth, type Data } from "@/lib/nebula";
import { many, BuyerRow, Funnel, Stat, Title, type Page } from "./Bits";
import { AddBuyer, LogTiles, mine } from "./Buyers";
import { myTasks, TaskList } from "./Tasks";
import { GOALS } from "./Team";

const DAYS = 21;
const TALL = 7;
/** One dot for each call, viewing or offer. It fills up as people log, so nobody writes a report. */
function Activity({ d, agent, now }: { d: Data; agent: string | null; now: number }) {
  const days = activity(d.buyers, agent, now, DAYS);
  const step = Math.max(1, Math.ceil(Math.max(...days.map((x) => x.total)) / TALL)); // one dot stands for more on very busy teams
  const day = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <section className="card activity" aria-labelledby="activity">
      <div>
        <h2 id="activity">{agent ? "My activity" : "Team activity"}</h2>
        <p className="big">{days.reduce((n, x) => n + x.total, 0)}</p>
        <p className="soft small">calls, viewings and offers in the last three weeks</p>
        <p className="hint gap">{step === 1 ? "One dot is one thing done." : `One dot is up to ${step} things done.`} It fills up as you log, so there&apos;s no report to write.</p>
      </div>
      <ul className="dots">
        {days.map((x, i) => (
          <li key={x.at} className={i === DAYS - 1 ? "today" : undefined} title={`${day(x.at)}: ${x.total}`}>
            <span className="sr">{day(x.at)}: {x.total}</span>
            {Array.from({ length: Math.ceil(x.total / step) }, (_, n) => <i key={n} />)}
            {x.total === 0 && <i className="none" />}
            <small aria-hidden="true">{i === DAYS - 1 ? "Today" : i % 5 === 0 && i < DAYS - 3 ? day(x.at) : ""}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

function First({ title, none, list, now, open, go }: { title: string; none: string; list: ReturnType<typeof callList> } & Pick<Page, "now" | "open" | "go">) {
  return (
    <section className="card">
      <div className="head"><h2>{title}</h2>{list.length > 4 && <button type="button" className="text-link" onClick={() => go("buyers")}>See all {list.length}</button>}</div>
      {list.length ? <ul className="list">{list.slice(0, 4).map((b) => <BuyerRow key={b.id} b={b} now={now} open={open} />)}</ul> : <p className="soft gap">{none}</p>}
    </section>
  );
}

export function AgentHome(page: Page) {
  const { d, now, me, open, go } = page;
  const own = d.buyers.filter((b) => b.agent === me.name);
  const calls = callList(own, now);
  const done = progress(d.buyers, me.name, now);
  const tasks = myTasks(page).filter((t) => !t.done && dueIn(t, now) !== "later").sort((a, b) => a.due - b.due);
  return (
    <>
      <Title says={calls.length ? `${me.name}, start with ${calls[0].name}. ${reason(calls[0], now)}.` : own.length ? `Everyone has heard from you, ${me.name}. Nice work.` : "Add your first buyer to get going."} side={<AddBuyer me={me} />}>
        {calls.length ? `${many(calls.length, "buyer needs", "buyers need")} a call` : "Nobody is waiting"}
      </Title>
      <div className="cols">
        <div className="left">
          <div className="stats">{GOALS.map(([key, name]) => { const left = d.targets[key] - done[key]; return <Stat key={key} name={name} value={done[key]} note={`Target ${d.targets[key]}`} badge={left > 0 ? `${left} to go` : "Done"} look={left > 0 ? "wait" : "good"} />; })}</div>
          <Funnel buyers={own} />
          <Activity d={d} agent={me.name} now={now} />
        </div>
        <div className="right">
          {calls[0] && <section className="card tint quick"><p className="soft small">Quick log</p><h2 className="ask">What happened with {calls[0].name}?</h2><LogTiles b={calls[0]} me={me} /></section>}
          <First title="Call next" none="Nobody is waiting for a call." list={calls} now={now} open={open} go={go} />
          <section className="card"><div className="head"><h2>Today&apos;s tasks</h2><button type="button" className="text-link" onClick={() => go("tasks")}>To do list</button></div>{tasks.length ? <TaskList {...page} tasks={tasks} /> : <p className="soft gap">Nothing else today.</p>}</section>
        </div>
      </div>
    </>
  );
}

export function AdminHome({ d, now, me, open, go }: Page) {
  const all = mine({ d, me });
  const live = all.filter(isOpen);
  const loose = live.filter((b) => !b.agent);
  const quiet = callList(live, now).filter((b) => lookOf(b, now) === "quiet");
  const waiting = [...loose, ...quiet.filter((b) => b.agent)];
  const touch = inTouch(all, now);
  const got = earned(all, d.fee, now);
  return (
    <>
      <Title says={waiting.length ? `${loose.length || "None"} with no agent, and ${waiting.length - loose.length || "none"} ${loose.length ? "more " : ""}gone quiet.` : "Every buyer has an agent and a recent call."} side={<AddBuyer me={me} />}>{waiting.length ? `${many(waiting.length, "buyer needs", "buyers need")} you` : "Nobody is being forgotten"}</Title>
      <div className="cols">
        <div className="left">
          <div className="stats">
            <Stat name="Open pipeline" value={money(worth(live))} note={many(live.length, "buyer")} badge={loose.length ? `${loose.length} no agent` : "All assigned"} look={loose.length ? "bad" : "good"} />
            <Stat name="In touch" value={touch === null ? "None" : `${touch}%`} note="of open buyers" badge={quiet.length ? `${quiet.length} quiet` : "All good"} look={quiet.length ? "bad" : "good"} />
            <Stat name="Fees this month" value={money(got)} note={`${d.fee}% of each sale`} badge={got ? "From deals done" : "No deals yet"} look={got ? "good" : "wait"} />
          </div>
          <Funnel buyers={all} />
          <Activity d={d} agent={null} now={now} />
        </div>
        <div className="right">
          <div className="tinted"><First title="Needs you" none="Nothing needs you right now." list={waiting} now={now} open={open} go={go} /></div>
          <section className="card"><div className="head"><h2>Your team</h2><button type="button" className="text-link" onClick={() => go("team")}>Manage</button></div>
            <ul className="plain">{d.members.filter((m) => m.state === "active" && !m.owner).map((m) => { const p = progress(d.buyers, m.name, now); return <li key={m.name}><span>{m.name}</span><span className={p.calls >= d.targets.calls ? "good" : "soft"}>{p.calls} of {many(d.targets.calls, "call")} today</span></li>; })}</ul>
          </section>
        </div>
      </div>
    </>
  );
}
