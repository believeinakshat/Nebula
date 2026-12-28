import { titleOf, wantsOf } from "@/lib/homes";
import { isOpen, money, worth, type Buyer, type Data } from "@/lib/nebula";
import { latest, offers, wanted, week } from "@/lib/report";
import { ago, dayName, daysBetween, money as short, upper } from "@/lib/words";
import { Avatar } from "./Avatar";
import { many, type Page } from "./Bits";
import { sellers } from "./Buyers";
import { Icon } from "./Icon";

const Row = ({ b, title, says, open }: { b: Buyer; title: string; says: string; open: Page["open"] }) => (
  <li><button type="button" onClick={() => open(b.id)}><Avatar name={b.name} /><span><b>{title}</b><small>{says}</small></span><Icon name="next" size={18} /></button></li>
);

export function Latest({ buyers, now, open, n = 6 }: { buyers: Buyer[]; n?: number } & Pick<Page, "now" | "open">) {
  const list = latest(buyers, n);
  return <section className="card"><h2>Latest</h2>{list.length ? <ul className="list">{list.map((x) => <Row key={x.id} b={x.buyer} title={x.text} says={upper(ago(daysBetween(x.at, now)))} open={open} />)}</ul> : <p className="soft gap">Nothing logged yet.</p>}</section>;
}

export function Offers({ buyers, d, now, open }: { buyers: Buyer[] } & Pick<Page, "d" | "now" | "open">) {
  const list = offers(buyers, d, now).ready.slice(0, 5);
  return <section className="card"><h2>Homes to offer</h2>{list.length ? <ul className="list">{list.map(({ b, home }) => <Row key={b.id} b={b} title={`${titleOf(home)} for ${b.name}`} says={short(home.price)} open={open} />)}</ul> : <p className="soft gap">No new match right now.</p>}</section>;
}

export function NoHome({ buyers, d, now, open }: { buyers: Buyer[] } & Pick<Page, "d" | "now" | "open">) {
  const list = offers(buyers, d, now).none;
  if (!list.length) return null;
  return <section className="card"><h2>{many(list.length, "buyer has", "buyers have")} no match</h2><p className="soft small">Homes to look for next.</p><ul className="list">{list.slice(0, 5).map((b) => <Row key={b.id} b={b} title={b.name} says={`${wantsOf(b)}${b.value ? `, ${money(b.value)}` : ""}`} open={open} />)}</ul></section>;
}

/** `of` is what a full bar means. Without it, the biggest row fills the bar. */
const Bars = ({ title, says, rows, of }: { title: string; says: string; of?: number; rows: { name: string; n: number; text?: string }[] }) => {
  const top = of || Math.max(1, ...rows.map((r) => r.n));
  return <section className="card"><h2>{title}</h2><p className="soft small">{says}</p>{rows.length ? <ul className="report">{rows.map((r) => <li key={r.name}><span>{r.name}<small>{r.text ?? `${r.n} of ${of}`}</small></span><i aria-hidden="true"><b style={{ width: `${(r.n / top) * 100}%` }} /></i></li>)}</ul> : <p className="soft gap">Nobody has said yet.</p>}</section>;
};
export function Wanted({ buyers }: { buyers: Buyer[] }) {
  const w = wanted(buyers);
  const of = buyers.filter(isOpen).length;
  return <div className="grid three"><Bars title="Areas they want" says="Counts every area that is fine for them." of={of} rows={w.areas} /><Bars title="Homes they want" says="Out of all open buyers." of={of} rows={w.homes} /><Bars title="What matters to them" says="Must-haves and nice-to-haves." of={of} rows={w.matters} /></div>;
}
export function ByAgent({ d }: { d: Data }) {
  const rows = [...sellers(d).map((m) => ({ name: m.name, own: d.buyers.filter((b) => b.agent === m.name && isOpen(b)) })), { name: "No agent", own: d.buyers.filter((b) => !b.agent && isOpen(b)) }];
  return <Bars title="Pipeline by agent" says="What their open buyers could spend." rows={rows.map((r) => ({ name: r.name, n: worth(r.own), text: `${many(r.own.length, "buyer")}, ${money(worth(r.own))}` }))} />;
}
export const Touch = ({ rows }: { rows: { name: string; touch: number | null }[] }) => <Bars title="In touch, by agency" says="Open buyers who haven't gone quiet." of={100} rows={rows.map((r) => ({ name: r.name, n: r.touch ?? 0, text: r.touch === null ? "No buyers yet" : `${r.touch}%` }))} />;

/** Seven days side by side. On a phone they stack, and empty days are left out. */
export function Week({ d, me, now, open }: Page) {
  const days = week(d, me.role === "admin" ? null : me.name, now);
  return (
    <section className="card" aria-labelledby="week">
      <h2 id="week">Next 7 days</h2>
      <ol className="week">
        {days.map((x) => (
          <li key={x.at} className={x.plans.length ? undefined : "free"}>
            <h3>{upper(dayName(x.at, now))}</h3>
            {x.plans.map((p) => { const b = d.buyers.find((y) => y.id === p.buyer)!; return <button key={p.id} type="button" className={p.view ? "view" : undefined} onClick={() => open(b.id)}><b>{b.name}</b><small>{p.text}</small></button>; })}
            {!x.plans.length && <p className="soft small">Free</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
