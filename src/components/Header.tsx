"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { hasLogins, leaveDemo, useSession } from "@/lib/cloud";
import type { Data } from "@/lib/crm";
import { change } from "@/lib/store";
import { tradeOf, type Trade } from "@/lib/trade";
import { upper } from "@/lib/words";
import { About } from "./About";
import { Me } from "./Account";
import { Icon, type IconName } from "./Icon";
import { Logo } from "./Logo";
import { Mark } from "./Mark";

const html = () => document.documentElement;
const watchTheme = (changed: () => void) => {
  const watch = new MutationObserver(changed);
  watch.observe(html(), { attributes: true, attributeFilter: ["data-theme"] });
  return () => watch.disconnect();
};
/** The pages each role gets. The platform team never gets a page with customers on it. */
export type PageLink = readonly [id: string, name: string, icon: IconName];
const shared = (t: Trade): PageLink[] => [["buyers", upper(t.buyers), "people"], ["tasks", "Calendar", "calendar"], ["pipeline", "Pipeline", "board"], ["listings", upper(t.items), t.icon]];
export type Kind = "agent" | "admin" | "platform";
export const pagesOf = (t: Trade): Record<Kind, readonly PageLink[]> => ({
  agent: [["home", "Today", "list"], ...shared(t)],
  admin: [["home", "Overview", "list"], ...shared(t), ["team", "Team", "people"], ["plan", "Settings", "gear"]],
  platform: [["home", "Overview", "list"], ["agencies", "Companies", "people"], ["plans", "Plans", "file"]],
});

/** What Sila is, how it was made, and light or dark. On a phone these sit under More. */
export function Extras({ about }: { about?: boolean }) {
  const dark = useSyncExternalStore(watchTheme, () => html().dataset.theme === "dark", () => false);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    html().dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* The theme still changes for this visit. */ }
  };
  return (
    <>
      {about && <About round />}
      <a className="round" href={process.env.NEXT_PUBLIC_MADE} aria-label="How it was made" title="How it was made"><Icon name="idea" /></a>
      <button type="button" className="round" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}><Icon name={dark ? "sun" : "moon"} /></button>
    </>
  );
}

export function Header({ d, kind, page, stopped, children }: { children?: ReactNode; d: Data; kind: Kind; page: string; stopped: boolean }) {
  const online = useSession().at === "in";
  const t = tradeOf(d.agency);
  const people = d.members.filter((m) => m.state === "active");
  return (
    <header className="top">
      <a className="logo" href={process.env.NEXT_PUBLIC_HOME} aria-label="Believe in Akshat, back to the portfolio" title="Back to the portfolio"><Logo /></a>
      <span className="name"><Mark size={38} /><span>Sila<small>{kind === "platform" ? "Platform team" : d.agency.name}</small></span></span>
      <nav className="pills" aria-label="Pages">
        {!stopped && pagesOf(t)[kind].map(([id, name]) => <a key={id} href={`#${id}`} aria-current={id === page ? "page" : undefined}>{name}</a>)}
      </nav>
      {online ? <Me me={d.members.find((m) => m.name === d.who)} /> : <label className="viewer"><span className="sr">View as</span>
        <select value={d.who} onChange={(e) => change((x) => ({ ...x, who: e.target.value }), "")}>
          {!people.some((m) => m.name === d.who) && d.who && <option>{d.who}</option>}
          <optgroup label={upper(t.sellers)}>{people.filter((m) => m.role === "agent").map((m) => <option key={m.name} value={m.name}>{m.name}, {t.seller}</option>)}</optgroup>
          <optgroup label={`${t.admin}s`}>{people.filter((m) => m.role === "admin").map((m) => <option key={m.name} value={m.name}>{m.name}, {m.owner ? "owner" : "admin"}</option>)}</optgroup>
          <optgroup label="Sila"><option value="">Platform team</option></optgroup>
        </select>
      </label>}
      {children}
      {!online && hasLogins && <button type="button" className="btn enter" onClick={leaveDemo}>Sign in</button>}
      <span className={kind === "platform" ? "extras stay" : "extras"}><Extras about={kind !== "platform" && (online || d.mine)} /></span>
    </header>
  );
}
