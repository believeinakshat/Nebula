"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { forgot, join, newPassword, signIn, signOut, signUp, startAgency, tryDemo, useSession, enter } from "@/lib/cloud";
import type { Member } from "@/lib/saas";
import { ANY, TRADES, tradeOf } from "@/lib/trade";
import { Avatar } from "./Avatar";
import { About } from "./About";
import { Sheet } from "./Bits";
import { Extras } from "./Header";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { Mark } from "./Mark";

/** A form that shows what went wrong next to its button, and can't be sent twice. */
function Ask({ button, busy, run, children, after }: { button: string; busy: string; run: (f: FormData) => Promise<string>; children: ReactNode; after?: ReactNode }) {
  const [wait, setWait] = useState(false);
  const [error, setError] = useState("");
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setWait(true); setError("");
    const says = await run(new FormData(e.currentTarget)).catch(() => "That didn't work. Try again.");
    setWait(false); setError(says);
  };
  return (
    <form className="form" onSubmit={send}>
      {children}
      {error && <p className="bad" role="alert">{error}</p>}
      <button type="submit" className="btn main" disabled={wait}>{wait ? busy : button}</button>
      {after}
    </form>
  );
}
const Email = ({ value }: { value?: string }) => <label className="field">Email<input name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={value} /></label>;
function Password({ fresh, name = "Password" }: { fresh?: boolean; name?: string }) {
  const [seen, setSeen] = useState(false);
  return (
    <div className="field"><label htmlFor="password">{name}</label>
      <span className="secret"><input id="password" name="password" type={seen ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} required minLength={fresh ? 8 : undefined} maxLength={72} aria-describedby={fresh ? "rule" : undefined} />
        <button type="button" className="text-link" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? "Hide" : "Show"}</button></span>
      {fresh && <small id="rule">At least 8 characters.</small>}
    </div>
  );
}
const of = (f: FormData, key: string) => String(f.get(key)).trim();
const secret = (f: FormData) => String(f.get("password"));

function Door() {
  const s = useSession();
  const [mode, setMode] = useState<"in" | "up" | "forgot" | "sent">("in");
  const [email, setEmail] = useState("");
  const [was, setWas] = useState<"up" | "forgot">("up");
  const sent = (f: FormData, kind: "up" | "forgot") => (says: string) => { if (!says) { setEmail(of(f, "email")); setWas(kind); setMode("sent"); } return says; };
  const turn = (to: typeof mode, words: string) => <button type="button" className="text-link" onClick={() => setMode(to)}>{words}</button>;
  if (mode === "sent") return (
    <>
      <h1>Check your email</h1>
      <p>{was === "up" ? <>If <b>{email}</b> is new here, we&apos;ve sent a link to confirm it. Open the link and you&apos;re in.</> : <>If <b>{email}</b> has an account, we&apos;ve sent a link to choose a new password.</>}</p>
      <p className="soft small">Nothing there after a few minutes? Look in spam, or check the address.</p>
      <div className="acts"><button type="button" className="btn" onClick={() => setMode("in")}>Back to sign in</button></div>
    </>
  );
  if (mode === "up") return (
    <><h1>Create an account</h1><p className="soft">Set up your company, or join one that invited you. Use the email they invited.</p>
      <Ask key="up" button="Create account" busy="Creating…" run={async (f) => sent(f, "up")(await signUp(of(f, "email"), secret(f)))} after={turn("in", "I already have an account")}><Email value={email} /><Password fresh /></Ask></>
  );
  if (mode === "forgot") return (
    <><h1>Forgot your password?</h1><p className="soft">Type your email and we&apos;ll send a link to choose a new one.</p>
      <Ask key="forgot" button="Send the link" busy="Sending…" run={async (f) => sent(f, "forgot")(await forgot(of(f, "email")))} after={turn("in", "Back to sign in")}><Email value={email} /></Ask></>
  );
  return (
    <><h1>Sign in to Sila</h1>{s.note && <p className="hint" role="status">{s.note}</p>}
      <Ask key="in" button="Sign in" busy="Signing in…" run={(f) => signIn(of(f, "email"), secret(f))} after={<div className="between">{turn("up", "Create an account")}{turn("forgot", "Forgot password?")}</div>}><Email value={email} /><Password /></Ask></>
  );
}

/** Someone with an account but no company yet. */
function Start() {
  const s = useSession();
  const [own, setOwn] = useState(false);
  const leave = <button type="button" className="text-link" onClick={() => signOut()}>Sign out</button>;
  if (s.invites.length && !own) return (
    <><h1>You&apos;re invited</h1>
      {s.invites.map((x) => <Ask key={x.id} button={`Join ${x.agency}`} busy="Joining…" run={() => join(x.id)}><p><b>{x.agency}</b> invited you as {x.name}, {x.role === "admin" ? "an admin" : `${x.type === "homes" ? "an" : "a"} ${tradeOf({ type: x.type, features: [] }).seller}`}.</p></Ask>)}
      <div className="between"><button type="button" className="text-link" onClick={() => setOwn(true)}>Set up my own company instead</button>{leave}</div></>
  );
  return (
    <><h1>Set up your company</h1><p className="soft">You&apos;ll be the owner. You can invite your team afterwards.</p>
      <Ask button="Create company" busy="Creating…" run={(f) => startAgency(of(f, "agency"), of(f, "person"), of(f, "business"))} after={<div className="between">{s.invites.length ? <button type="button" className="text-link" onClick={() => setOwn(false)}>Back to my invite</button> : <button type="button" className="text-link" onClick={enter}>I was invited, check again</button>}{leave}</div>}>
        <label className="field">Company name<input name="agency" required maxLength={28} autoComplete="organization" /></label>
        <label className="field">What kind of business?<select name="business" defaultValue={ANY.id}>{TRADES.map((t) => <option key={t.id} value={t.id}>{t.id === "general" ? "Any business that sells something" : t.name}</option>)}</select><small>This sets the words and the matching. It can&apos;t be changed later.</small></label>
        <label className="field">Your first name<input name="person" required maxLength={20} autoComplete="given-name" /></label>
      </Ask>
      <p className="soft small">Signed in as {s.email}.</p></>
  );
}

/** Everything before the CRM itself opens. */
export function Welcome() {
  const s = useSession();
  return (
    <>
      <div className="window">
        <header className="top"><a className="logo" href={process.env.NEXT_PUBLIC_HOME} aria-label="Believe in Akshat, back to the portfolio" title="Back to the portfolio"><Logo /></a><span className="name shown"><Mark size={38} /><span>Sila<small>CRM for any business</small></span></span><span className="pills" /><span className="extras stay"><Extras /></span></header>
        <main className="page door">
          <section className="card">
            {s.at === "reset" ? <><h1>Choose a new password</h1><p className="soft">For {s.email}.</p><Ask button="Save password" busy="Saving…" run={(f) => newPassword(secret(f))}><Password fresh name="New password" /></Ask></>
              : s.at === "new" ? <Start />
              : s.at === "lost" ? <><h1>Can&apos;t open your company</h1><p>{s.note}</p><div className="acts"><button type="button" className="btn main" onClick={enter}>Try again</button><button type="button" className="btn" onClick={() => signOut()}>Sign out</button></div></>
              : <Door />}
          </section>
          <section className="card tint">
            <h2>Just looking?</h2>
            <p>Open the demo. No account needed, and nothing you do there leaves your browser.</p>
            <ul className="plain">
              <li><Icon name="list" />One list that runs the day</li><li><Icon name="box" />Products matched to customers, with reasons</li>
              <li><Icon name="people" />A clear view of the team for the owner</li><li><Icon name="calendar" />Meetings and next steps in one place</li>
            </ul>
            <div className="acts"><button type="button" className="btn" onClick={tryDemo}>Try the demo</button><About>What is Sila?</About></div>
          </section>
        </main>
      </div>
      <footer className="soft small"><p>With an account, your company&apos;s data is kept online, apart from every other company.</p></footer>
    </>
  );
}

/** Your own account, from the button at the top. */
export function Me({ me }: { me?: Member }) {
  const s = useSession();
  const [on, setOn] = useState(false);
  const [change, setChange] = useState<"ask" | "done">();
  const [left, setLeft] = useState("");
  const name = me?.name ?? "Platform team";
  const close = () => { setOn(false); setChange(undefined); setLeft(""); };
  return (
    <>
      <button type="button" className="btn me" onClick={() => setOn(true)} aria-label={`Your account, ${name}`}><Avatar name={name} /><span>{name}</span></button>
      {on && (
        <Sheet label="Your account" onClose={close}>
          <div className="who"><Avatar name={name} /><div><h2>{name}</h2><p className="soft small">{s.email}</p></div></div>
          {change === "ask" ? <div className="gap"><Ask button="Save password" busy="Saving…" run={async (f) => { const says = await newPassword(secret(f)); if (!says) setChange("done"); return says; }}><Password fresh name="New password" /></Ask></div>
            : <>{change === "done" && <p className="good gap" role="status">Your password is changed.</p>}
              <div className="stack gap">{left && <p className="bad" role="alert">{left}</p>}<button type="button" className="btn main" onClick={async () => setLeft(await signOut(!!left))}>{left ? "Sign out anyway" : "Sign out"}</button><button type="button" className="btn" onClick={() => setChange("ask")}>Change password</button></div></>}
        </Sheet>
      )}
    </>
  );
}
