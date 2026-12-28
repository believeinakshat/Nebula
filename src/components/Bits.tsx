"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { has, money, reason, stageOf, worth, type Buyer, type Data, type Look } from "@/lib/crm";
import type { Member } from "@/lib/saas";
import type { Trade } from "@/lib/trade";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { Toast } from "./Toast";

/** What every page inside a company gets. `open` shows a buyer, `go` changes page. */
export type Page = { d: Data; now: number; me: Member; open: (id: string) => void; go: (page: string) => void };

export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const STATE: Record<Look, string> = { fresh: "In touch", due: "Call due", quiet: "Gone quiet", hold: "Waiting", planned: "Planned", done: "Finished" };

/** Full, half, empty and paused circles, so the state doesn't depend on colour. */
export const Sign = ({ look }: { look: Look }) => (
  <svg className={`sign ${look}`} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <circle cx="7" cy="7" r="5" />
    {look === "hold" && <path d="M5.3 4.8h1.1v4.4H5.3zM7.6 4.8h1.1v4.4H7.6z" />}
    {look === "planned" && <path d="M6.4 4h1.2v2.7l1.9 1.1-.6 1L6.4 7.4z" />}
    {look === "due" && <path d="M7 2a5 5 0 0 1 0 10z" />}
  </svg>
);
export const State = ({ look, children }: { look: Look; children?: ReactNode }) => <span className={`state ${look}`}><Sign look={look} />{children ?? STATE[look]}</span>;
/** Four short bars, one for each stage behind them. */
export const Steps = ({ stage }: { stage: number }) => <span className="steps" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} className={i <= stage ? "on" : undefined} />)}</span>;

export function Title({ children, says, side }: { children: ReactNode; says: string; side?: ReactNode }) {
  return <div className="title"><div><h1>{children}</h1><p className="soft">{says}</p></div>{side && <div className="acts">{side}</div>}</div>;
}
export function Stat({ name, value, note, badge, look }: { name: string; value: string | number; note: string; badge: string; look: "good" | "bad" | "wait" }) {
  return <section className="card stat"><h2>{name}</h2><span className={`badge ${look}`}>{badge}</span><b>{value}</b><small>{note}</small></section>;
}
export function Tabs<T extends string>({ label, tabs, tab, onTab }: { label: string; tabs: [T, string, number][]; tab: T; onTab: (tab: T) => void }) {
  return <div className="pills small-pills" role="group" aria-label={label}>{tabs.map(([id, name, n]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => onTab(id)}>{name}<b>{n}</b></button>)}</div>;
}
export function BuyerRow({ b, t, now, open }: { b: Buyer; t: Trade; now: number; open: (id: string) => void }) {
  return (
    <li><button type="button" onClick={() => open(b.id)}>
      <Avatar name={b.name} /><span><b>{b.name}<em>{t.stages[stageOf(b)]}</em></b><small>{reason(b, now)}</small></span><Icon name="next" size={18} />
    </button></li>
  );
}

/** A panel that slides in from the side, a small box in the middle, a low one near the thumb, or the whole screen. Esc and a click outside both close it. `foot` stays in view while the rest scrolls. */
export function Sheet({ label, side, low, whole, foot, onClose, children }: { label: string; side?: boolean; low?: boolean; whole?: boolean; foot?: ReactNode; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (!box.current?.open) box.current?.showModal();
    box.current?.querySelector<HTMLElement>("[data-first]")?.focus(); // otherwise the close button gets it
    return () => before?.focus({ preventScroll: true }); // back to the button that opened it
  }, []);
  return (
    <dialog ref={box} className={side ? "side" : low ? "low" : whole ? "whole" : undefined} aria-label={label} onClose={(e) => e.target === box.current && onClose()} onClick={(e) => e.target === box.current && onClose()}>
      <div className="sheet"><button type="button" className="round shut" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button>{children}</div>
      <div className={`foot${foot ? " full" : ""}`}><Toast />{foot}</div>
    </dialog>
  );
}

/** Open buyers at each stage, and what they could spend. */
export function Funnel({ buyers, t }: { buyers: Buyer[]; t: Trade }) {
  const open = buyers.filter((b) => !has(b, "deal") && !has(b, "lost"));
  const rows = t.stages.slice(0, 4).map((name, i) => { const at = open.filter((b) => stageOf(b) === i); return { name, n: at.length, sum: worth(at) }; });
  const top = Math.max(1, ...rows.map((r) => r.sum));
  return (
    <section className="card" aria-labelledby="funnel">
      <div className="head"><h2 id="funnel">Pipeline value</h2><b>{money(worth(open))}</b></div>
      <ul className="funnel">
        {rows.map((r) => <li key={r.name}><span>{r.name}<small>{many(r.n, t.buyer, t.buyers)}</small></span><i><b style={{ width: `${(r.sum / top) * 100}%` }} /></i><span>{money(r.sum)}</span></li>)}
      </ul>
    </section>
  );
}
