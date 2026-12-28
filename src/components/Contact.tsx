"use client";

import type { FormEvent } from "react";
import { isOpen, type Buyer, type Data } from "@/lib/crm";
import { chatLink, FAIR, goodEmail, goodPhone, lightest, merge, NOBODY, SAME, telLink, twinOf, type Person } from "@/lib/people";
import { open } from "@/lib/route";
import { change } from "@/lib/store";
import { tradeOf } from "@/lib/trade";
import type { Page } from "./Bits";
import { mine, sellers } from "./Buyers";
import { Icon } from "./Icon";

/** Calls, chats and emails open in the person's own apps. Sila doesn't send anything itself. */
export function Reach({ b }: { b: Buyer }) {
  if (!b.phone && !b.email) return null;
  return (
    <div className="reach">
      {b.phone && <><a className="btn" href={telLink(b.phone)} aria-label={`Call ${b.name} on ${b.phone}`}><Icon name="phone" size={18} />Call</a>
        <a className="btn" href={chatLink(b.phone)} target="_blank" rel="noreferrer" aria-label={`Message ${b.name} on WhatsApp`}><Icon name="chat" size={18} />WhatsApp</a></>}
      {b.email && <a className="btn" href={`mailto:${encodeURIComponent(b.email)}`} aria-label={`Email ${b.name} at ${b.email}`}><Icon name="mail" size={18} />Email</a>}
    </div>
  );
}

const clear = (e: FormEvent<HTMLInputElement>) => e.currentTarget.setCustomValidity("");
export function ContactFields({ b }: { b?: Buyer }) {
  return (
    <>
      <label className="field">Name<input name="name" maxLength={40} required data-first autoComplete="off" defaultValue={b?.name} onInput={clear} /></label>
      <div className="two">
        <label className="field">Phone<input name="phone" type="tel" maxLength={24} autoComplete="off" defaultValue={b?.phone} onInput={clear} /></label>
        <label className="field">Email<input name="email" inputMode="email" maxLength={254} autoComplete="off" defaultValue={b?.email} onInput={clear} /></label>
      </div>
    </>
  );
}
const word = (form: HTMLFormElement, k: string) => (form.elements.namedItem(k) as HTMLInputElement).value.trim();
export const personIn = (form: HTMLFormElement): Person => ({ name: word(form, "name"), phone: word(form, "phone") || undefined, email: word(form, "email") || undefined });
/** What was typed, or nothing after pointing at the box that needs another look. */
export function checkPerson(form: HTMLFormElement): Person | null {
  const p = personIn(form);
  const bad = !p.name ? ["name", "Please fill this in."] : p.phone && !goodPhone(p.phone) ? ["phone", "That doesn't look like a phone number."] : p.email && !goodEmail(p.email) ? ["email", "That doesn't look like an email."] : null;
  if (!bad) return p;
  const field = form.elements.namedItem(bad[0]) as HTMLInputElement;
  field.setCustomValidity(bad[1]); field.reportValidity();
  return null;
}

/** Someone who looks like the same person. Without the right to see them, only a matching phone or email counts, and no name is given away. */
export function seenTwin(p: Person, d: Data, me: Page["me"]) {
  const own = mine({ d, me });
  const seen = twinOf(p, own);
  if (seen) return { ...seen, hidden: false };
  const other = twinOf(p, d.buyers.filter((b) => !own.includes(b)));
  return other && other.by !== "name" ? { ...other, hidden: true } : null;
}
type Seen = NonNullable<ReturnType<typeof seenTwin>>;
export function TwinNote({ twin, d, onOpen }: { twin: Seen; d: Data; onOpen: () => void }) {
  const t = tradeOf(d.agency);
  return (
    <div className="hint learn" role="status"><p>{twin.hidden ? `Someone else on the team already has a ${t.buyer} with this ${SAME[twin.by]}. Ask your admin before you add them.`
      : `${twin.b.name} is already here with the same ${SAME[twin.by]}${twin.b.agent ? `, with ${twin.b.agent}` : ""}.`}</p>
      {!twin.hidden && <div className="acts"><button type="button" className="btn" onClick={() => { onOpen(); open(twin.b.id); }}>Open {twin.b.name}</button></div>}</div>
  );
}
/** Two entries with one phone or email. Joining them is always someone's choice, because a couple can share a number. */
export function SamePerson({ b, d, me }: { b: Buyer } & Pick<Page, "d" | "me">) {
  const twin = isOpen(b) ? twinOf(b, mine({ d, me }).filter(isOpen)) : null;
  if (!twin || twin.by === "name") return null;
  const other = twin.b;
  return (
    <section className="hint learn"><p>{other.name} has the same {SAME[twin.by]}. If they&apos;re one person, {me.role === "admin" ? "you can put them together. Everything logged for both is kept." : "ask an admin to put them together."}</p>
      <div className="acts"><button type="button" className="btn" onClick={() => open(other.id)}>Open {other.name}</button>{me.role === "admin" && <button type="button" className="btn" onClick={() => change((x) => merge(x, b.id, other.id), `${other.name} and ${b.name} are one now.`)}>Put together</button>}</div></section>
  );
}

export function EditContact({ b, onDone }: { b: Buyer; onDone: () => void }) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const p = checkPerson(e.currentTarget);
    if (!p) return;
    change((x) => ({ ...x, buyers: x.buyers.map((y) => (y.id === b.id ? { ...y, ...p } : y)) }), `${p.name}'s contact details saved.`);
    onDone();
  };
  return <form className="form gap" noValidate onSubmit={save}><ContactFields b={b} /><div className="acts"><button type="submit" className="btn main">Save</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div></form>;
}

/** Who gets the new ones. Agents always keep their own, so only admins choose. */
export function WhoField({ d, me, many }: { many?: boolean } & Pick<Page, "d" | "me">) {
  const t = tradeOf(d.agency);
  const next = lightest(d);
  if (me.role !== "admin") return null;
  return (
    <label className="field">Who looks after them<select name="agent" defaultValue={next ? FAIR : NOBODY}>
      {next && <option value={FAIR}>{many ? "Share them out evenly" : `Whoever has the fewest (${next})`}</option>}
      <option value={NOBODY}>Nobody yet</option>
      {sellers(d).map((m) => <option key={m.name} value={`name ${m.name}`}>{m.name}, {m.role === "admin" ? "admin" : t.seller}</option>)}
    </select></label>
  );
}
export const whoIn = (form: FormData) => String(form.get("agent") ?? NOBODY).replace(/^name /, "");
