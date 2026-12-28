"use client";

import { useState } from "react";
import { has, isOpen, lookOf, money, stageOf, STAGES, worth, type Kind } from "@/lib/nebula";
import { wantsOf } from "@/lib/homes";
import { may } from "@/lib/saas";
import { isLate, nextOf, stepText } from "@/lib/steps";
import { AddBuyer, mine, record } from "./Buyers";
import { many, Sign, Title, type Page } from "./Bits";

const STEP: Kind[] = ["new", "call", "viewing", "offer", "deal"];

/** Buyers in columns, one for each stage. Drag a card forward, or use its button. */
export function Pipeline({ d, now, me, open }: Page) {
  const [over, setOver] = useState<number>();
  const all = mine({ d, me }).filter((b) => !has(b, "lost"));
  const live = all.filter(isOpen);
  const drop = (id: string, stage: number) => {
    setOver(undefined);
    const b = all.find((x) => x.id === id);
    if (b && stage > stageOf(b) && (stage < 4 || may(me, "deal"))) record(b, STEP[stage], me.name);
  };
  return (
    <>
      <Title says="Drag a card to the next column, or press its button. Buyers never move back, because the calls and viewings did happen." side={<AddBuyer me={me} d={d} />}>{money(worth(live))} in {many(live.length, "open deal")}</Title>
      <div className="board">
        {STAGES.map((name, stage) => {
          const here = all.filter((b) => stageOf(b) === stage);
          return (
            <section key={name} className={`column${over === stage ? " over" : ""}`} aria-label={name}
              onDragOver={(e) => { e.preventDefault(); setOver(stage); }} onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(undefined)} onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.getData("text/plain"), stage); }}>
              <div className="head"><h2>{name}<b>{here.length}</b></h2><small className="soft">{money(worth(here))}</small></div>
              {here.map((b) => { const next = nextOf(b, d); return (
                <article key={b.id} className="deal-card" draggable={stage < 4} onDragStart={(e) => e.dataTransfer.setData("text/plain", b.id)}>
                  <button type="button" className="open" onClick={() => open(b.id)}><b>{b.name}<Sign look={lookOf(b, now)} /></b><small>{wantsOf(b)}</small><span>{money(b.value)}{may(me, "seeAll") && <em>{b.agent ?? "No agent"}</em>}</span>{isOpen(b) && <small className={!next || isLate(next, now) ? "bad" : undefined}>{next ? stepText(next, now) : "No next step"}</small>}</button>
                  {stage < 3 && <button type="button" className="step-on" onClick={() => record(b, STEP[stage + 1], me.name)} aria-label={`${STEP[stage + 1]} with ${b.name}`}>{["Log first call", "Log viewing", "Log offer"][stage]}</button>}
                  {stage === 3 && may(me, "deal") && <button type="button" className="step-on" onClick={() => record(b, "deal", me.name)} aria-label={`Deal done with ${b.name}`}>Deal done</button>}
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
