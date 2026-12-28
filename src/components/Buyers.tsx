"use client";

import { useState, type FormEvent } from "react";
import { wantsOf } from "@/lib/match";
import { daysQuiet, has, isOpen, money, stageOf, type Buyer, type Data, type Kind } from "@/lib/crm";
import { toCsv } from "@/lib/report";
import { digits, FAIR, lightest, NOBODY, place } from "@/lib/people";
import { may } from "@/lib/saas";
import { isLate, logged, lookIn, needCall, nextOf, stepText, unplanned } from "@/lib/steps";
import { useSession } from "@/lib/cloud";
import { change } from "@/lib/store";
import { tradeOf, type Trade } from "@/lib/trade";
import { ago, dayFrom, upper } from "@/lib/words";
import { Avatar } from "./Avatar";
import { many, Sheet, State, Tabs, Title, type Page } from "./Bits";
import { checkPerson, ContactFields, personIn, seenTwin, TwinNote, WhoField, whoIn } from "./Contact";
import { Icon } from "./Icon";
import { ImportList } from "./Import";
import { needsIn, NeedFields } from "./Homes";
import { Wanted } from "./More";
import { QuickNote } from "./Note";
import { ScoreBar, ScoreTag } from "./Score";

const said = (t: Trade) => ({ new: "Enquiry", call: "Call", viewing: upper(t.visit), offer: "Offer" });
const tilesOf = (t: Trade) => [["call", "phone", "Call"], ["viewing", t.visitIcon, upper(t.visit)], ["offer", "file", "Offer"], ["deal", "key", "Deal done"]] as const;

/** The buyers this person may see. */
export const mine = ({ d, me }: Pick<Page, "d" | "me">) => (may(me, "seeAll") ? d.buyers : d.buyers.filter((b) => b.agent === me.name));
/** People who can look after buyers. */
export const sellers = (d: Data) => d.members.filter((m) => m.state === "active" && !m.owner);
export const record = (t: Trade, b: Buyer, kind: Kind, by: string, why?: string) =>
  change((d, at) => logged(d, b.id, kind, at, by, why), kind === "deal" ? `Deal done with ${b.name}!` : kind === "lost" ? `${b.name} moved to finished.` : `${said(t)[kind]} with ${b.name} saved.`);

/** Plans a call. Someone who didn't answer hasn't been contacted, so that isn't logged as a call. */
export const planCall = (b: Buyer, me: Page["me"], now: number, days: number, when: string, before = "") =>
  change((d) => ({ ...d, tasks: [...d.tasks, { id: crypto.randomUUID(), buyer: b.id, what: "Call", due: dayFrom(now, days), done: false, by: b.agent ?? me.name, call: true }] }), `${before} Call with ${b.name} planned for ${when}.`.trim());

/** One tap says what happened, and the stage, targets and team page follow. */
export function LogTiles({ b, t, me }: { b: Buyer; t: Trade; me: Page["me"] }) {
  const all = tilesOf(t);
  const tiles = all.filter(([kind]) => kind !== "deal" || may(me, "deal"));
  return (
    <>
      <div className="tiles">
        {tiles.map(([kind, icon, name]) => <button key={kind} type="button" className={`tile ${kind}`} onClick={() => record(t, b, kind, me.name)}><Icon name={icon} />{name}</button>)}
      </div>
      {tiles.length < all.length && <p className="soft small gap">Your admin records the deals here.</p>}
    </>
  );
}

/** Only the name is needed. The rest can wait until the first call. */
export function BuyerForm({ me, d, onDone }: Pick<Page, "me" | "d"> & { onDone: () => void }) {
  const online = useSession().at === "in";
  const t = tradeOf(d.agency);
  const [twin, setTwin] = useState<ReturnType<typeof seenTwin>>(null);
  const [asked, setAsked] = useState(false); // someone who may be here already takes a second press
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const p = checkPerson(e.currentTarget);
    if (!p) return;
    if (twin && !asked) { setAsked(true); return; }
    const own = me.role === "agent";
    const id = crypto.randomUUID();
    const who = own ? NOBODY : whoIn(form);
    const agent = who === FAIR ? lightest(d) : who === NOBODY ? null : who;
    change((x, at) => place({ ...x, mine: true, buyers: [...x.buyers, { id, ...p, ...needsIn(form, t), source: String(form.get("source")), agent: own ? me.name : null, log: [{ at, kind: "new" }], notes: [] }] }, [id], who, at), `${p.name} added${agent ? `, and ${agent} looks after them` : ""}.`);
    onDone();
  };
  return (
    <form className="form" noValidate onSubmit={save} onInput={(e) => { const p = personIn(e.currentTarget); setTwin(seenTwin(p, d, me)); }}>
      <h2>New {t.buyer}</h2>
      <ContactFields />
      {twin && <TwinNote twin={twin} d={d} onOpen={onDone} />}
      <p className="soft small">Only the name is needed. Add the rest now, or after you talk.</p>
      <NeedFields d={d} />
      <label className="field">Came from<select name="source">{t.sources.map((s) => <option key={s}>{s}</option>)}</select></label>
      <WhoField d={d} me={me} />
      <div className="acts"><button type="submit" className="btn main">{twin && asked ? "Add anyway" : `Add ${t.buyer}`}</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div>
      <p className="soft small">{online ? `Saved online for your ${t.firm}. Nobody else can see it.` : "Saved only in this browser and never sent anywhere. Anyone who uses this browser can see it."}</p>
    </form>
  );
}
export function AddBuyer({ me, d }: Pick<Page, "me" | "d">) {
  const [on, setOn] = useState(false);
  const t = tradeOf(d.agency);
  if (!may(me, "add")) return null;
  return (
    <>
      <button type="button" className="btn main" onClick={() => setOn(true)}><Icon name="plus" />Add {t.buyer}</button>
      {on && <Sheet label={`New ${t.buyer}`} onClose={() => setOn(false)}><BuyerForm me={me} d={d} onDone={() => setOn(false)} /></Sheet>}
    </>
  );
}

export function Buyers({ d, now, me, open }: Page) {
  const [tab, setTab] = useState<"all" | "call" | "plan" | "loose" | "done">(() => (location.hash.split(":")[0].endsWith("/plan") ? "plan" : "all"));
  const [find, setFind] = useState("");
  const t = tradeOf(d.agency);
  const all = mine({ d, me });
  const team = may(me, "seeAll");
  const calls = needCall(all, d, now);
  const live = all.filter(isOpen);
  const chance = (b: Buyer) => d.scores?.buyers[b.id]?.n ?? 0;
  const sets = { all: [...calls, ...live.filter((b) => !calls.includes(b)).sort((a, b) => chance(b) - chance(a))], call: calls, plan: unplanned(all, d), loose: live.filter((b) => !b.agent), done: all.filter((b) => !isOpen(b)) };
  const word = find.trim().toLowerCase();
  const rows = sets[tab].filter((b) => `${b.name} ${wantsOf(b)} ${b.also.join(" ")} ${b.agent ?? ""} ${b.source} ${b.email ?? ""}`.toLowerCase().includes(word) || (b.phone && digits(word).length > 2 && digits(b.phone).includes(digits(word))));
  const save = () => {
    const url = URL.createObjectURL(new Blob(["\ufeff", toCsv(d, all, now)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "sila-customers.csv" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <Title says={team ? `Everyone your ${t.firm} is helping.` : "Everyone you look after."} side={<><ImportList d={d} me={me} now={now} />{may(me, "export") && <button type="button" className="btn" onClick={save}><Icon name="down" />Save as CSV</button>}<QuickNote d={d} me={me} now={now} /><AddBuyer me={me} d={d} /></>}>{many(live.length, `open ${t.buyer}`, `open ${t.buyers}`)}</Title>
      <section className="card">
        <div className="head wrap">
          <Tabs label="Show" tab={tab} onTab={setTab} tabs={[["all", "Open", live.length], ["call", "To call", calls.length], ["plan", "No next step", sets.plan.length], ...(team ? [["loose", t.loose, sets.loose.length] as ["loose", string, number]] : []), ["done", "Finished", sets.done.length]]} />
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label={`Search ${t.buyers}`} placeholder="Search" />
        </div>
        <ScoreBar d={d} now={now} me={me} what="buyers" />
        {rows.length === 0 ? <p className="soft empty">{word ? `No ${t.buyer} matches that.` : "Nobody here right now."}</p> : (
          <table className="buyers">
            <thead><tr>{[upper(t.buyer), ...(d.scores ? ["AI score"] : []), "Stage", "Budget", ...(team ? [upper(t.seller)] : []), "Came from", "Last contact", "Next step", "Status"].map((x) => <th key={x} scope="col" className={x === "Came from" || x === "Last contact" ? "extra" : undefined}>{x}</th>)}</tr></thead>
            <tbody>
              {rows.map((b) => { const next = nextOf(b, d); return (
                <tr key={b.id} onClick={() => open(b.id)}>
                  <th scope="row"><button type="button" onClick={(e) => { e.stopPropagation(); open(b.id); }}><Avatar name={b.name} /><span>{b.name}<small>{wantsOf(b)}</small></span></button></th>
                  {d.scores && <td className="ai-cell">{isOpen(b) && <ScoreTag s={d.scores.buyers[b.id]} />}</td>}
                  <td className="stage">{t.stages[stageOf(b)]}</td>
                  <td className="wide">{b.value ? money(b.value) : "Not asked"}</td>
                  {team && <td className="wide">{b.agent ?? t.loose}</td>}
                  <td className="extra">{b.source}</td><td className="extra">{upper(ago(daysQuiet(b, now)))}</td>
                  <td className="next">{!isOpen(b) ? "" : next ? <span className={isLate(next, now) ? "bad" : undefined}>{stepText(next, now)}</span> : <span className="bad">None yet</span>}</td>
                  <td><State look={lookIn(b, d, now)}>{has(b, "lost") ? "Not buying" : undefined}</State></td>
                </tr>
              ); })}
            </tbody>
          </table>
        )}
      </section>
      {live.length > 0 && <Wanted buyers={all} t={t} />}
    </>
  );
}
