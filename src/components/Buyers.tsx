"use client";

import { useState, type FormEvent } from "react";
import { wantsOf } from "@/lib/homes";
import { daysQuiet, has, isOpen, money, stageOf, STAGES, type Buyer, type Data, type Kind } from "@/lib/nebula";
import { toCsv } from "@/lib/report";
import { may } from "@/lib/saas";
import { isLate, logged, lookIn, needCall, nextOf, stepText, unplanned } from "@/lib/steps";
import { useSession } from "@/lib/cloud";
import { change } from "@/lib/store";
import { ago, dayFrom, upper } from "@/lib/words";
import { Avatar } from "./Avatar";
import { many, Sheet, State, Tabs, Title, type Page } from "./Bits";
import { Icon } from "./Icon";
import { needsIn, NeedFields } from "./Homes";
import { Wanted } from "./More";
import { QuickNote } from "./Note";
import { ScoreBar, ScoreTag } from "./Score";

const SAID = { new: "Enquiry", call: "Call", viewing: "Viewing", offer: "Offer" };
const TILES = [["call", "phone", "Call"], ["viewing", "home", "Viewing"], ["offer", "file", "Offer"], ["deal", "key", "Deal done"]] as const;

/** The buyers this person may see. */
export const mine = ({ d, me }: Pick<Page, "d" | "me">) => (may(me, "seeAll") ? d.buyers : d.buyers.filter((b) => b.agent === me.name));
/** People who can look after buyers. */
export const sellers = (d: Data) => d.members.filter((m) => m.state === "active" && !m.owner);
export const record = (b: Buyer, kind: Kind, by: string, why?: string) =>
  change((d, at) => logged(d, b.id, kind, at, by, why), kind === "deal" ? `Deal done with ${b.name}!` : kind === "lost" ? `${b.name} moved to finished.` : `${SAID[kind]} with ${b.name} saved.`);

/** Plans a call. Someone who didn't answer hasn't been contacted, so that isn't logged as a call. */
export const planCall = (b: Buyer, me: Page["me"], now: number, days: number, when: string, before = "") =>
  change((d) => ({ ...d, tasks: [...d.tasks, { id: crypto.randomUUID(), buyer: b.id, what: "Call", due: dayFrom(now, days), done: false, by: b.agent ?? me.name, call: true }] }), `${before} Call with ${b.name} planned for ${when}.`.trim());

/** One tap says what happened, and the stage, targets and team page follow. */
export function LogTiles({ b, me }: { b: Buyer; me: Page["me"] }) {
  const tiles = TILES.filter(([kind]) => kind !== "deal" || may(me, "deal"));
  return (
    <>
      <div className="tiles">
        {tiles.map(([kind, icon, name]) => <button key={kind} type="button" className={`tile ${kind}`} onClick={() => record(b, kind, me.name)}><Icon name={icon} />{name}</button>)}
      </div>
      {tiles.length < TILES.length && <p className="soft small gap">Your admin records the deals here.</p>}
    </>
  );
}

const SOURCES = ["Website", "Property portal", "Referral", "Walk-in"];
/** Only the name is needed. The rest can wait until the first call. */
export function BuyerForm({ me, d, onDone }: Pick<Page, "me" | "d"> & { onDone: () => void }) {
  const online = useSession().at === "in";
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name")).trim();
    const field = e.currentTarget.elements.namedItem("name") as HTMLInputElement;
    if (!name) { field.setCustomValidity("Please fill this in."); field.reportValidity(); return; }
    change((d, at) => ({ ...d, mine: true, buyers: [...d.buyers, { id: crypto.randomUUID(), name, ...needsIn(form), source: String(form.get("source")), agent: me.role === "agent" ? me.name : null, log: [{ at, kind: "new" }], notes: [] }] }), `${name} added.`);
    onDone();
  };
  const clear = (e: FormEvent<HTMLInputElement>) => e.currentTarget.setCustomValidity("");
  return (
    <form className="form" onSubmit={save}>
      <h2>New buyer</h2>
      <label className="field">Name<input name="name" maxLength={24} required data-first autoComplete="off" onInput={clear} /></label>
      <p className="soft small">Only the name is needed. Add the rest now, or after you talk.</p>
      <NeedFields d={d} />
      <label className="field">Came from<select name="source">{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
      <div className="acts"><button type="submit" className="btn main">Add buyer</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div>
      <p className="soft small">{online ? "Saved online for your agency. Other agencies can't see it." : "Saved only in this browser. Please don't add phone numbers or other private details."}</p>
    </form>
  );
}
export function AddBuyer({ me, d }: Pick<Page, "me" | "d">) {
  const [on, setOn] = useState(false);
  if (!may(me, "add")) return null;
  return (
    <>
      <button type="button" className="btn main" onClick={() => setOn(true)}><Icon name="plus" />Add buyer</button>
      {on && <Sheet label="New buyer" onClose={() => setOn(false)}><BuyerForm me={me} d={d} onDone={() => setOn(false)} /></Sheet>}
    </>
  );
}

export function Buyers({ d, now, me, open }: Page) {
  const [tab, setTab] = useState<"all" | "call" | "plan" | "loose" | "done">(() => (location.hash.split(":")[0].endsWith("/plan") ? "plan" : "all"));
  const [find, setFind] = useState("");
  const all = mine({ d, me });
  const team = may(me, "seeAll");
  const calls = needCall(all, d, now);
  const live = all.filter(isOpen);
  const chance = (b: Buyer) => d.scores?.buyers[b.id]?.n ?? 0;
  const sets = { all: [...calls, ...live.filter((b) => !calls.includes(b)).sort((a, b) => chance(b) - chance(a))], call: calls, plan: unplanned(all, d), loose: live.filter((b) => !b.agent), done: all.filter((b) => !isOpen(b)) };
  const word = find.trim().toLowerCase();
  const rows = sets[tab].filter((b) => `${b.name} ${wantsOf(b)} ${b.also.join(" ")} ${b.agent ?? ""} ${b.source}`.toLowerCase().includes(word));
  const save = () => {
    const url = URL.createObjectURL(new Blob(["\ufeff", toCsv(d, all, now)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "nebula-buyers.csv" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <Title says={team ? "Everyone your agency is helping." : "Everyone you look after."} side={<>{may(me, "export") && <button type="button" className="btn" onClick={save}><Icon name="down" />Save as CSV</button>}<QuickNote d={d} me={me} now={now} /><AddBuyer me={me} d={d} /></>}>{many(live.length, "open buyer")}</Title>
      <section className="card">
        <div className="head wrap">
          <Tabs label="Show" tab={tab} onTab={setTab} tabs={[["all", "Open", live.length], ["call", "To call", calls.length], ["plan", "No next step", sets.plan.length], ...(team ? [["loose", "No agent", sets.loose.length] as ["loose", string, number]] : []), ["done", "Finished", sets.done.length]]} />
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Search buyers" placeholder="Search" />
        </div>
        <ScoreBar d={d} now={now} me={me} what="buyers" />
        {rows.length === 0 ? <p className="soft empty">{word ? "No buyer matches that." : "Nobody here right now."}</p> : (
          <table className="buyers">
            <thead><tr>{["Buyer", ...(d.scores ? ["AI score"] : []), "Stage", "Budget", ...(team ? ["Agent"] : []), "Came from", "Last contact", "Next step", "Status"].map((x) => <th key={x} scope="col" className={x === "Came from" || x === "Last contact" ? "extra" : undefined}>{x}</th>)}</tr></thead>
            <tbody>
              {rows.map((b) => { const next = nextOf(b, d); return (
                <tr key={b.id} onClick={() => open(b.id)}>
                  <th scope="row"><button type="button" onClick={(e) => { e.stopPropagation(); open(b.id); }}><Avatar name={b.name} /><span>{b.name}<small>{wantsOf(b)}</small></span></button></th>
                  {d.scores && <td className="ai-cell">{isOpen(b) && <ScoreTag s={d.scores.buyers[b.id]} />}</td>}
                  <td className="stage">{STAGES[stageOf(b)]}</td>
                  <td className="wide">{b.value ? money(b.value) : "Not asked"}</td>
                  {team && <td className="wide">{b.agent ?? "No agent"}</td>}
                  <td className="extra">{b.source}</td><td className="extra">{upper(ago(daysQuiet(b, now)))}</td>
                  <td className="next">{!isOpen(b) ? "" : next ? <span className={isLate(next, now) ? "bad" : undefined}>{stepText(next, now)}</span> : <span className="bad">None yet</span>}</td>
                  <td><State look={lookIn(b, d, now)}>{has(b, "lost") ? "Not buying" : undefined}</State></td>
                </tr>
              ); })}
            </tbody>
          </table>
        )}
      </section>
      {live.length > 0 && <Wanted buyers={all} />}
    </>
  );
}
