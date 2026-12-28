import { isOpen, money, type Data } from "@/lib/nebula";
import { sources, stops } from "@/lib/report";
import { unplanned } from "@/lib/steps";
import { many, type Page } from "./Bits";
import { sellers } from "./Buyers";

/** Counts, not percentages: with this few buyers a percentage would say more than anyone knows. */
export function Sources({ d }: { d: Data }) {
  const rows = sources(d.buyers);
  const top = Math.max(1, ...rows.map((r) => r.came));
  return (
    <section className="card" aria-labelledby="sources">
      <h2 id="sources">Where buyers come from</h2>
      <p className="soft small">{rows[0]?.deals ? `${rows[0].name} brought the most sales, ${money(rows[0].worth)}.` : "No sales yet."}</p>
      <ul className="report">{rows.map((r) => <li key={r.name}><span>{r.name}<small>{many(r.came, "buyer")}, {r.viewed} viewed, {many(r.deals, "deal")}</small></span><i aria-hidden="true"><b style={{ width: `${(r.came / top) * 100}%` }} /><b className="won" style={{ width: `${(r.deals / top) * 100}%` }} /></i></li>)}</ul>
      <p className="key small soft"><i />Buyers <i className="won" />Deals</p>
    </section>
  );
}
export function Stops({ d, now }: { d: Data; now: number }) {
  const rows = stops(d.buyers, now);
  const top = Math.max(1, ...rows.map((r) => r.left + r.quiet));
  const worst = [...rows].sort((a, b) => b.left + b.quiet - a.left - a.quiet)[0];
  const SAY: Record<string, string> = { New: "before the first call", Talking: "between the first call and a viewing", Viewing: "between a viewing and an offer", Offer: "after an offer" };
  return (
    <section className="card" aria-labelledby="stops">
      <h2 id="stops">Where buyers stop</h2>
      <p className="soft small">{worst.left + worst.quiet ? `Most stop ${SAY[worst.name]}.` : "Nobody has stopped."}</p>
      <ul className="report">{rows.map((r) => <li key={r.name}><span>{r.name}<small>{r.left} left, {r.quiet} gone quiet</small></span><i aria-hidden="true"><b className="gone" style={{ width: `${(r.left / top) * 100}%` }} /><b className="quiet" style={{ width: `${(r.quiet / top) * 100}%` }} /></i></li>)}</ul>
      <p className="key small soft"><i className="gone" />Left <i className="quiet" />Gone quiet</p>
    </section>
  );
}
/** Who has a plan for every buyer. Not who made the most calls. */
export function Planned({ d, go }: Pick<Page, "d" | "go">) {
  const none = unplanned(d.buyers, d);
  return (
    <section className="card">
      <div className="head"><h2>Next steps</h2>{none.length > 0 && <button type="button" className="text-link" onClick={() => go("buyers/plan")}>See {none.length} without</button>}</div>
      <ul className="plain">{sellers(d).map((m) => { const own = d.buyers.filter((b) => b.agent === m.name && isOpen(b)); const n = unplanned(own, d).length; return <li key={m.name}><span>{m.name}</span><span className={n ? "bad" : own.length ? "good" : "soft"}>{!own.length ? "No open buyers" : n ? `${many(n, "buyer")} without` : "All planned"}</span></li>; })}</ul>
    </section>
  );
}
