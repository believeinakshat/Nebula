"use client";

import { useState } from "react";
import { has, isOpen, money, priceOf, stageOf, worth, type Kind } from "@/lib/crm";
import { wantsOf } from "@/lib/match";
import { left } from "@/lib/closing";
import { may } from "@/lib/saas";
import { isLate, lookIn, nextOf, stepText } from "@/lib/steps";
import { tradeOf } from "@/lib/trade";
import { AddBuyer, mine, record } from "./Buyers";
import { many, Sign, Title, type Page } from "./Bits";

const STEP: Kind[] = ["new", "call", "viewing", "offer", "deal"];

/** Buyers in columns, one for each stage. Drag a card forward, or use its button. */
export function Pipeline({ d, now, me, open }: Page) {
  const [over, setOver] = useState<number>();
  const t = tradeOf(d.agency);
  const all = mine({ d, me }).filter((b) => !has(b, "lost"));
  const live = all.filter(isOpen);
  const drop = (id: string, stage: number) => {
    setOver(undefined);
    const b = all.find((x) => x.id === id);
    if (b && stage > stageOf(b) && (stage < 4 || may(me, "deal"))) record(t, b, STEP[stage], me.name);
  };
  return (
    <>
      <Title says="Tap a card to open it. Press its button, or drag it, to move it on." side={<AddBuyer me={me} d={d} />}>{money(worth(live))} in {many(live.length, "open deal")}</Title>
      <div className="board">
        {t.stages.map((name, stage) => {
          const here = all.filter((b) => stageOf(b) === stage);
          return (
            <section key={name} className={`column${over === stage ? " over" : ""}`} aria-label={name}
              onDragOver={(e) => { e.preventDefault(); setOver(stage); }} onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(undefined)} onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.getData("text/plain"), stage); }}>
              <div className="head"><h2>{name}<b>{here.length}</b></h2><small className="soft">{money(worth(here))}</small></div>
              {here.map((b) => { const next = nextOf(b, d); return (
                <article key={b.id} className="deal-card" draggable={stage < 4} onDragStart={(e) => e.dataTransfer.setData("text/plain", b.id)}>
                  <button type="button" className="open" onClick={() => open(b.id)}><b>{b.name}<Sign look={lookIn(b, d, now)} /></b><small>{wantsOf(b)}</small><span>{money(priceOf(b))}{may(me, "seeAll") && <em>{b.agent ?? t.loose}</em>}</span>{isOpen(b) && <small className={!next || isLate(next, now) ? "bad" : undefined}>{next ? stepText(next, now) : "No next step"}</small>}{stage === 3 && <small>{left(b, t).length ? `${many(left(b, t).length, "closing step")} left` : "Ready to close"}</small>}</button>
                  {stage < 3 && <button type="button" className="step-on" onClick={() => record(t, b, STEP[stage + 1], me.name)} aria-label={`${["call", t.visit, "offer"][stage]} with ${b.name}`}>{["Log first call", `Log ${t.visit}`, "Log offer"][stage]}</button>}
                  {stage === 3 && may(me, "deal") && <button type="button" className="step-on" onClick={() => record(t, b, "deal", me.name)} aria-label={`Deal done with ${b.name}`}>Deal done</button>}
                </article>
              ); })}
              {here.length === 0 && <p className="soft small">Nobody here.</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}
