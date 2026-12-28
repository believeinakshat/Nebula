"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { hasLogins, leaveDemo, useSession } from "@/lib/cloud";
import type { Data } from "@/lib/nebula";
import { change } from "@/lib/store";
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
/** The pages each role gets. The platform team never gets a page with buyers on it. */
export type PageLink = readonly [id: string, name: string, icon: IconName];
const SHARED: PageLink[] = [["buyers", "Buyers", "people"], ["tasks", "Calendar", "calendar"], ["pipeline", "Pipeline", "board"], ["listings", "Homes", "home"]];
export const PAGES: Record<"agent" | "admin" | "platform", readonly PageLink[]> = {
  agent: [["home", "Today", "list"], ...SHARED],
  admin: [["home", "Overview", "list"], ...SHARED, ["team", "Team", "people"], ["plan", "Settings", "gear"]],
  platform: [["home", "Overview", "list"], ["agencies", "Agencies", "people"], ["plans", "Plans", "file"]],
};

/** How it was made, and light or dark. On a phone these sit under More. */
export function Extras() {
  const dark = useSyncExternalStore(watchTheme, () => html().dataset.theme === "dark", () => false);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    html().dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* The theme still changes for this visit. */ }
  };
  return (
    <>
      <a className="round" href={process.env.NEXT_PUBLIC_MADE} aria-label="How it was made" title="How it was made"><Icon name="idea" /></a>
      <button type="button" className="round" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}><Icon name={dark ? "sun" : "moon"} /></button>
    </>
  );
}

export function Header({ d, kind, page, stopped, children }: { children?: ReactNode; d: Data; kind: keyof typeof PAGES; page: string; stopped: boolean }) {
  const online = useSession().at === "in";
  const people = d.members.filter((m) => m.state === "active");
  return (
    <header className="top">
      <a className="logo" href={process.env.NEXT_PUBLIC_HOME} aria-label="Believe in Akshat, back to the portfolio" title="Back to the portfolio"><Logo /></a>
      <span className="name"><Mark size={38} /><span>Nebula<small>{kind === "platform" ? "Platform team" : d.agency.name}</small></span></span>
      <nav className="pills" aria-label="Pages">
        {!stopped && PAGES[kind].map(([id, name]) => <a key={id} href={`#${id}`} aria-current={id === page ? "page" : undefined}>{name}</a>)}
      </nav>
      {online ? <Me me={d.members.find((m) => m.name === d.who)} /> : <label className="viewer"><span className="sr">View as</span>
        <select value={d.who} onChange={(e) => change((x) => ({ ...x, who: e.target.value }), "")}>
          {!people.some((m) => m.name === d.who) && d.who && <option>{d.who}</option>}
          <optgroup label="Agents">{people.filter((m) => m.role === "agent").map((m) => <option key={m.name} value={m.name}>{m.name}, agent</option>)}</optgroup>
          <optgroup label="Agency admins">{people.filter((m) => m.role === "admin").map((m) => <option key={m.name} value={m.name}>{m.name}, {m.owner ? "owner" : "admin"}</option>)}</optgroup>
          <optgroup label="Nebula"><option value="">Platform team</option></optgroup>
        </select>
      </label>}
      {children}
      {!online && hasLogins && <button type="button" className="btn enter" onClick={leaveDemo}>Sign in</button>}
      <span className={kind === "platform" ? "extras stay" : "extras"}><Extras /></span>
    </header>
  );
}
