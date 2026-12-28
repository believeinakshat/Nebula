import { activity, earned, inTouch, isOpen, lookOf, money, reason, worth, type Buyer, type Data } from "@/lib/crm";
import { lightest, shareOut } from "@/lib/people";
import { assign, needCall } from "@/lib/steps";
import { change } from "@/lib/store";
import { tradeOf } from "@/lib/trade";
import { upper } from "@/lib/words";
import { Avatar } from "./Avatar";
import { many, BuyerRow, Funnel, Stat, Title, type Page } from "./Bits";
import { AddBuyer, mine, sellers } from "./Buyers";
import { Latest, Offers } from "./More";
import { QuickNote } from "./Note";
import { Planned, Sources, Stops } from "./Report";
import { Expected, shareOf } from "./Sale";
import { myViewings, ViewingList } from "./Viewings";

const DAYS = 21;
const TALL = 7;
/** One dot for each call, meeting or offer. It fills up as people log, so nobody writes a report. */
export function Activity({ d, agent, now }: { d: Data; agent: string; now: number }) {
  const t = tradeOf(d.agency);
  const days = activity(d.buyers, agent, now, DAYS);
  const step = Math.max(1, Math.ceil(Math.max(...days.map((x) => x.total)) / TALL)); // one dot stands for more on very busy teams
  const day = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <section className="card activity" aria-labelledby="activity">
      <div>
        <h2 id="activity">My activity</h2>
        <p className="big">{days.reduce((n, x) => n + x.total, 0)}</p>
        <p className="soft small">calls, {t.visits} and offers in the last three weeks</p>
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

/** Buyers with nobody looking after them can be given to someone right here. */
function Needs({ list, d, now, open, go }: { list: Buyer[] } & Pick<Page, "d" | "now" | "open" | "go">) {
  const t = tradeOf(d.agency);
  const loose = list.filter((b) => !b.agent);
  const share = () => {
    const ids = loose.map((b) => b.id);
    const to = shareOut(d, ids, now).buyers.filter((b) => ids.includes(b.id));
    change((x, at) => shareOut(x, ids, at), to.length > 3 ? `${to.length} ${t.buyers} shared out.` : `${to.map((b, i) => `${b.name}${i ? "" : " is"} with ${b.agent}`).join(", ")} now.`);
  };
  return (
    <section className="card tint needs">
      <div className="head"><h2>Needs you</h2>{loose.length > 0 && lightest(d) && <button type="button" className="btn" onClick={share}>Share out {loose.length}</button>}{list.length > 6 && <button type="button" className="text-link" onClick={() => go("buyers")}>See all {list.length}</button>}</div>
      {list.length ? <ul className="list">{list.slice(0, 6).map((b) => b.agent ? <BuyerRow key={b.id} b={b} t={t} now={now} open={open} /> : (
        <li key={b.id} className="give"><button type="button" onClick={() => open(b.id)}><Avatar name={b.name} /><span><b>{b.name}<em>{t.loose}</em></b><small>{reason(b, now)}</small></span></button>
          <select aria-label={`Give ${b.name} to`} value="" onChange={(e) => { const agent = e.target.value; change((x, at) => assign(x, b.id, agent, at), `${b.name} is with ${agent} now.`); }}><option value="" hidden disabled>Give to</option>{sellers(d).map((m) => <option key={m.name}>{m.name}</option>)}</select></li>
      ))}</ul> : <p className="soft gap">Nothing needs you right now.</p>}
    </section>
  );
}

export function AdminHome({ d, now, me, open, go }: Page) {
  const t = tradeOf(d.agency);
  const all = mine({ d, me });
  const live = all.filter(isOpen);
  const loose = live.filter((b) => !b.agent);
  const quiet = needCall(live, d, now).filter((b) => lookOf(b, now) === "quiet");
  const waiting = [...loose, ...quiet.filter((b) => b.agent)];
  const touch = inTouch(all, now);
  const views = myViewings(d, me);
  const got = earned(all, shareOf(d), now);
  return (
    <>
      <Title says={waiting.length ? `${loose.length || "None"} with no ${t.seller}, and ${waiting.length - loose.length || "none"} ${loose.length ? "more " : ""}gone quiet.` : `Every ${t.buyer} is looked after and had a recent call.`} side={<><QuickNote d={d} me={me} now={now} /><AddBuyer me={me} d={d} /></>}>{waiting.length ? `${many(waiting.length, `${t.buyer} needs`, `${t.buyers} need`)} you` : "Nobody is being forgotten"}</Title>
      <div className="cols">
        <div className="left">
          <div className="stats">
            <Stat name="Open pipeline" value={money(worth(live))} note={many(live.length, t.buyer, t.buyers)} badge={loose.length ? `${loose.length} ${t.areas ? "no agent" : "not assigned"}` : "All assigned"} look={loose.length ? "bad" : "good"} />
            <Stat name="In touch" value={touch === null ? "None" : `${touch}%`} note={`of open ${t.buyers}`} badge={quiet.length ? `${quiet.length} quiet` : "All good"} look={quiet.length ? "bad" : "good"} />
            <Stat name={t.areas ? "Fees this month" : "Sales this month"} value={money(got)} note={t.areas ? `${d.fee}% of each sale` : "From deals done"} badge={got ? "Earned" : "No deals yet"} look={got ? "good" : "wait"} />
          </div>
          <div className="halves"><Funnel buyers={all} t={t} /><Expected d={d} now={now} buyers={all} /></div>
          <div className="halves"><Sources d={d} /><Stops d={d} now={now} /></div>
        </div>
        <div className="right">
          <Needs list={waiting} d={d} now={now} open={open} go={go} />
          <Planned d={d} go={go} />
        </div>
        <div className="more">
          <section className="card"><div className="head"><h2>{upper(t.visits)} booked</h2><button type="button" className="text-link" onClick={() => go("tasks")}>Calendar</button></div>{views.length ? <ViewingList d={d} now={now} me={me} open={open} go={go} list={views.slice(0, 4)} /> : <p className="soft gap">Nothing booked.</p>}</section>
          <Offers buyers={live} d={d} now={now} open={open} />
          <Latest t={t} buyers={all} now={now} open={open} />
        </div>
      </div>
    </>
  );
}
