"use client";

import { useState, useSyncExternalStore } from "react";
import type { Data } from "@/lib/nebula";
import type { Member } from "@/lib/saas";
import { hush, undo, useStore } from "@/lib/store";
import { Buyers, mine } from "./Buyers";
import { BuyerSheet } from "./BuyerSheet";
import { Header, PAGES } from "./Header";
import { AdminHome, AgentHome } from "./Home";
import { Icon } from "./Icon";
import { Listings } from "./Listings";
import { Pipeline } from "./Pipeline";
import { Plan } from "./Plan";
import { Agencies, PlatformHome, Plans } from "./Platform";
import { Play } from "./Play";
import { Tasks } from "./Tasks";
import { Team } from "./Team";

const watchHash = (run: () => void) => { addEventListener("hashchange", run); return () => removeEventListener("hashchange", run); };
const never = () => () => {};
const go = (page: string) => { location.hash = page; };

function Inside({ d, now, me, page }: { d: Data; now: number; me: Member; page: string }) {
  const [id, setId] = useState<string>();
  const props = { d, now, me, go, open: setId };
  const View = { home: me.role === "admin" ? AdminHome : AgentHome, buyers: Buyers, pipeline: Pipeline, tasks: Tasks, listings: Listings, team: Team, plan: Plan }[page]!;
  const picked = d.buyers.find((b) => b.id === id && mine({ d, me }).includes(b));
  return <><View {...props} />{picked && <BuyerSheet key={picked.id} b={picked} d={d} now={now} me={me} onClose={() => setId(undefined)} />}</>;
}

export function App() {
  const hash = useSyncExternalStore(watchHash, () => location.hash.slice(1), () => "");
  const card = useSyncExternalStore(never, () => new URLSearchParams(location.search).has("card"), () => false);
  const store = useStore();
  if (!store) return <p className="wait">Loading…</p>;
  if (card) return <Play />;
  const { data: d, now } = store;
  const me = d.members.find((m) => m.name === d.who);
  const kind = !me ? "platform" : me.role;
  const want = hash.split("/")[0]; // "buyers/plan" opens the Buyers page on that list
  const page = PAGES[kind].some(([id]) => id === want) ? want : "home";
  const Platform = { home: PlatformHome, agencies: Agencies, plans: Plans }[page];
  const stop = !me ? null : d.agency.state !== "active" ? `${d.agency.name} is paused` : me.state === "paused" ? `${me.name} is paused` : me.state === "invited" ? `${me.name} hasn't joined yet` : null;
  return (
    <>
      <div className="window">
        <Header d={d} kind={kind} page={page} stopped={!!stop} />
        <main className="page" key={`${d.who}/${hash}`}>
          {!d.mine && !stop && <p className="note">Everyone here is made up. Change anything you like, it stays in this browser.</p>}
          {stop ? <section className="card stop"><h1>{stop}</h1><p className="soft">{d.agency.state !== "active" ? "Nobody in the agency can work until the platform team turns it back on. Nothing was deleted." : "An agency admin can change that on the Team page."}</p></section>
            : me ? <Inside d={d} now={now} me={me} page={page} /> : Platform && <Platform d={d} now={now} go={go} />}
        </main>
      </div>
      <footer className="soft small">
        <p>Three days without contact makes a call due, and seven means a buyer has gone quiet. That&apos;s a rule of thumb, not research.</p>
        <p>{store.kept ? "Saved in this browser only. No account, no server." : "Your browser is blocking storage, so changes disappear when you close this page."}</p>
      </footer>
      <div className="toast" aria-live="polite">
        {store.note && <div className="card"><span>{store.note}</span>{store.undo && <button type="button" className="btn" onClick={undo}>Undo</button>}<button type="button" className="round" onClick={hush} aria-label="Close message"><Icon name="close" size={16} /></button></div>}
      </div>
    </>
  );
}
