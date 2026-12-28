"use client";

import { useEffect, useState } from "react";
import { call, lookOf, newGame, tick, type Game } from "@/lib/game";
import { ANY } from "@/lib/trade";
import { Avatar } from "./Avatar";
import { State, Steps } from "./Bits";
import { Mark } from "./Mark";

const LONG = 8; // days a bar has room for
/** The small game inside the portfolio card. */
export function Play() {
  const [game, setGame] = useState<Game>(newGame);
  const [on, setOn] = useState(false);
  const [best, setBest] = useState(0);
  const over = game.left <= 0;
  const running = on && !over;

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      // A hidden tab stops the clock, so nobody loses customers while they're away.
      const step = document.hidden ? 0 : Math.min(0.25, (now - last) / 1000);
      last = now;
      if (step) setGame((g) => tick(g, step));
    }, 100);
    return () => clearInterval(timer);
  }, [running]);

  const start = () => { setBest((b) => Math.max(b, game.deals)); setGame(newGame()); setOn(true); };
  const top = Math.max(best, game.deals);
  return (
    <main className="play">
      <div className="play-top"><Mark size={34} /><h1>Don&apos;t lose a customer</h1><p className="score"><b>{game.deals}</b> deals <b>{game.lost}</b> lost <b>{Math.ceil(game.left)}</b>s</p></div>
      <ul className="leads">
        {game.leads.map((s) => {
          const look = lookOf(s);
          return (
            <li key={s.slot}>
              <button type="button" className={look} disabled={!running} onClick={() => setGame((g) => call(g, s.slot))} aria-label={`Call ${s.name}. ${ANY.stages[s.stage]}, ${look === "fresh" ? "too soon to call" : "ready for a call"}`}>
                <Avatar name={s.name} /><span className="lead"><b>{s.name}<em>{ANY.stages[s.stage]}</em></b><Steps stage={s.stage} /></span><State look={look}>{{ fresh: "In touch", due: "Call now", quiet: "Leaving" }[look]}</State>
                <i className="wait-bar"><i style={{ width: `${Math.min(100, Math.max(0, (s.days / LONG) * 100))}%` }} /></i>
              </button>
            </li>
          );
        })}
      </ul>
      {!running && (
        <div className="cover"><div className="card">
          <h2>{over ? `${game.deals} ${game.deals === 1 ? "deal" : "deals"}, ${game.lost} lost` : "They won't wait forever"}</h2>
          <p>{over ? (game.lost ? `Your best is ${top}. Call as soon as it says Call now.` : `Nobody was forgotten. Your best is ${top}.`) : "When you see Call now, tap that customer. Call four times and you've got a deal."}</p>
          <button type="button" className="btn main" onClick={start}>{over ? "Play again" : "Start"}</button>
        </div></div>
      )}
      <div className="play-foot"><p aria-live="polite">{game.says}</p><a className="btn" href={process.env.NEXT_PUBLIC_SELF} target="_top">Open Sila</a></div>
    </main>
  );
}
