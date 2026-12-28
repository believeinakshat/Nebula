"use client";

import { useSyncExternalStore } from "react";
import { enter, useSession } from "@/lib/cloud";
import type { Data } from "@/lib/crm";
import type { Member } from "@/lib/saas";
import { sample } from "@/lib/sample";
import { change, useStore } from "@/lib/store";
import { tradeOf, TRADES } from "@/lib/trade";
import { About } from "./About";
import { Welcome } from "./Account";
import { Buyers, mine } from "./Buyers";
import { BuyerSheet } from "./BuyerSheet";
import { Header, pagesOf } from "./Header";
import { Find } from "./Find";
import { AdminHome } from "./Home";
import { Listings } from "./Listings";
import { Pipeline } from "./Pipeline";
import { Plan } from "./Plan";
import { Agencies, PlatformHome, Plans } from "./Platform";
import { Play } from "./Play";
import { Tasks } from "./Tasks";
import { Team } from "./Team";
import { Toast } from "./Toast";
import { AgentHome } from "./Today";
import { Bar } from "./Bar";

const never = () => () => {};
const go = (page: string) => { location.hash = page; };

/** An open buyer is part of the address, so Back closes the panel and a refresh keeps it. */
let pushed = false;
let closing = false;
const open = (id: string) => { pushed = true; closing = false; location.hash = `${location.hash.slice(1).split(":")[0] || "home"}:${id}`; };
const shut = () => {
  if (closing || !location.hash.includes(":")) return;
  closing = true;
  if (pushed) history.back(); else location.replace(location.hash.split(":")[0]);
  pushed = false;
};
const watchHash = (run: () => void) => { const seen = () => { closing = false; run(); }; addEventListener("hashchange", seen); return () => removeEventListener("hashchange", seen); };

function Inside({ d, now, me, page }: { d: Data; now: number; me: Member; page: string }) {
  const View = { home: me.role === "admin" ? AdminHome : AgentHome, buyers: Buyers, pipeline: Pipeline, tasks: Tasks, listings: Listings, team: Team, plan: Plan }[page]!;
  return <View d={d} now={now} me={me} go={go} open={open} />;
}

/** The demo can be either kind of business, with the same people in it. */
function Kinds({ d }: { d: Data }) {
  return (
    <div className="kinds"><p className="soft small" id="kinds-of">Everyone here is made up. Try it for:</p>
      <div className="pills small-pills" role="group" aria-labelledby="kinds-of">{TRADES.map((t) => (
        <button key={t.id} type="button" aria-pressed={t.id === d.agency.type} onClick={() => t.id !== d.agency.type && change((x, at) => ({ ...sample(at, t.id), who: x.who }), `This is ${t.areas ? "an estate agency" : "an office supplier"} now.`)}>{t.areas ? t.name : "Any business"}</button>
      ))}</div>
      <About>What is Sila?</About>
    </div>
  );
}

export function App() {
  const address = useSyncExternalStore(watchHash, () => location.hash.slice(1), () => "");
  const card = useSyncExternalStore(never, () => new URLSearchParams(location.search).has("card"), () => false);
  const store = useStore();
  const session = useSession();
  if (!store || (session.at === "loading" && !card)) return <p className="wait">Loading…</p>;
  if (card) return <Play />;
  const online = session.at === "in";
  if (!online && session.at !== "demo") return <Welcome />;
  const { data: d, now } = store;
  const me = d.members.find((m) => m.name === d.who);
  const kind = !me ? "platform" : me.role;
  const t = tradeOf(d.agency);
  const PAGES = pagesOf(t);
  const [hash, id] = address.split(":");
  const want = hash.split("/")[0]; // "buyers/plan" opens the Buyers page on that list
  const page = PAGES[kind].some(([id]) => id === want) ? want : "home";
  const Platform = { home: PlatformHome, agencies: Agencies, plans: Plans }[page];
  const stop = !me ? null : d.agency.state !== "active" ? `${d.agency.name} is ${d.agency.state === "waiting" ? "waiting for approval" : "paused"}` : me.state === "paused" ? `${me.name} is paused` : me.state === "invited" ? `${me.name} hasn't joined yet` : null;
  const picked = me && !stop ? d.buyers.find((b) => b.id === id && mine({ d, me }).includes(b)) : undefined;
  return (
    <>
      <div className="window">
        <Header d={d} kind={kind} page={page} stopped={!!stop}>{me && !stop && <Find d={d} me={me} go={go} open={open} pages={PAGES[kind]} />}</Header>
        <main className="page" key={`${d.who}/${hash}`}>
          {!d.mine && !stop && <Kinds d={d} />}
          {stop ? <section className="card stop"><h1>{stop}</h1><p className="soft">{d.agency.state === "waiting" ? "The Sila team checks every new company before it opens. Come back a little later." : d.agency.state !== "active" ? "Nobody here can work until the platform team turns it back on. Nothing was deleted." : "An admin can change that on the Team page."}</p>{online && <div className="acts gap"><button type="button" className="btn main" onClick={enter}>Check again</button></div>}</section>
            : me ? <Inside d={d} now={now} me={me} page={page} /> : Platform && <Platform d={d} now={now} go={go} />}
        </main>
      </div>
      <footer className="soft small">
        <p>Three days without contact makes a call due, and seven means a {me ? t.buyer : "customer"} has gone quiet. That&apos;s a rule of thumb, not research.</p>
        <p>{online ? { saved: "Saved to your account.", saving: "Saving…", offline: "Not saved yet. Sila keeps trying, so leave this page open." }[session.sync] : store.kept ? "Saved in this browser only. No account, no server." : "Your browser is blocking storage, so changes disappear when you close this page."}</p>
      </footer>
      {!stop && <Bar pages={PAGES[kind]} page={page} d={d} me={me} now={now} />}
      <Toast timed />
      {picked && <BuyerSheet key={picked.id} b={picked} d={d} now={now} me={me!} onClose={shut} />}
    </>
  );
}
