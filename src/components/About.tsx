"use client";

import { useState } from "react";
import { Sheet } from "./Bits";
import { Icon, type IconName } from "./Icon";
import { Mark } from "./Mark";

const DOES: [IconName, string][] = [
  ["people", "Keeps every customer, call, meeting, offer and deal in one place."],
  ["phone", "Lists who to call today, with the reason next to each name."],
  ["box", "Shows which products fit a customer, and lets them say what they like."],
  ["file", "Keeps each offer, what's left to do before the sale is finished, and when it could close."],
  ["calendar", "Makes sure everyone has a next step, or says who doesn't."],
  ["home", "Uses your words. An estate agency gets homes and viewings, everyone else gets products and meetings."],
];
const HELPS: [string, string][] = [
  ["If you sell", "You don't have to remember who's waiting. Open Sila, do the thing at the top and tap what happened. The next one is ready."],
  ["If you run the team", "You see who is being forgotten while there's still time to call. Nobody writes a report, because it fills up as people work."],
  ["For your customers", "Someone calls back. And if their contact changes, the new person already knows what they want."],
];

/** What Sila does and how it helps, in under a minute of reading. */
export function About({ children, round }: { children?: string; round?: boolean }) {
  const [on, setOn] = useState(false);
  return (
    <>
      {round ? <button type="button" className="round" onClick={() => setOn(true)} aria-label="What is Sila?" title="What is Sila?"><Icon name="ask" /></button>
        : <button type="button" className="text-link" onClick={() => setOn(true)}>{children}</button>}
      {on && (
        <Sheet label="What is Sila?" side onClose={() => setOn(false)}>
          <div className="who"><Mark size={52} /><div><h2>What is Sila?</h2><p className="soft small">Arabic: <span lang="ar" dir="rtl">صلة</span>, &quot;connection&quot;</p></div></div>
          <p className="gap">It&apos;s easy to lose a customer because nobody called them back. Sila is a CRM that keeps track, so nobody gets forgotten.</p>
          <h3>What it does</h3>
          <ul className="about">{DOES.map(([icon, x]) => <li key={x}><span className="avatar"><Icon name={icon} size={18} /></span><span>{x}</span></li>)}</ul>
          <h3>How it helps</h3>
          {HELPS.map(([who, x]) => <section key={who} className="tint-box"><h4>{who}</h4><p>{x}</p></section>)}
          <div className="acts gap"><button type="button" className="btn main" onClick={() => setOn(false)}>Got it</button></div>
        </Sheet>
      )}
    </>
  );
}
