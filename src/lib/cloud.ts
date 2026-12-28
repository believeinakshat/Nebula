"use client";

// Accounts and online saving. The demo never loads any of this.
import type { AuthError, FunctionsHttpError, SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import type { Data } from "./crm";
import { bump, diff, toData, toStaff, versionsOf, type Invite, type Loaded, type ScoreRows, type Versions } from "./online";
import type { Agency } from "./saas";
import { current, disconnect, connect, replace } from "./store";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
/** Without these two settings, Sila is only the demo. */
export const hasLogins = !!URL_ && !!KEY;

export type Session = { at: "loading" | "demo" | "out" | "reset" | "new" | "in" | "lost"; email: string; invites: Invite[]; sync: "saved" | "saving" | "offline"; note: string };
const DEMO = "sila-demo";
const FIRST: Session = { at: hasLogins ? "loading" : "demo", email: "", invites: [], sync: "saved", note: "" };
let now: Session = FIRST;
const listeners = new Set<() => void>();
const set = (next: Partial<Session>) => { now = { ...now, ...next }; listeners.forEach((run) => run()); };
let begun = false;
const subscribe = (run: () => void) => {
  listeners.add(run);
  if (hasLogins && !begun) { begun = true; void begin(); }
  return () => { listeners.delete(run); };
};
export const useSession = () => useSyncExternalStore(subscribe, () => now, () => FIRST);

let db: SupabaseClient;
let user = "";
const NET = "Can't reach Sila's server. Check your connection and try again.";
const offline = (e: { code?: string; message?: string; status?: number }) => !e.code && (!e.status || e.status >= 500);

const wantsDemo = () => { try { return new URLSearchParams(location.search).has("card") || sessionStorage.getItem(DEMO) === "1"; } catch { return false; } };
const keepDemo = (on: boolean) => { try { if (on) sessionStorage.setItem(DEMO, "1"); else sessionStorage.removeItem(DEMO); } catch { /* It only means the demo closes on refresh. */ } };

async function begin() {
  const link = new URLSearchParams(location.hash.slice(1));
  if (link.has("access_token")) keepDemo(false); // an email link always wins over the demo
  if (wantsDemo()) { set({ at: "demo" }); return; }
  const failed = link.get("error_code") || link.get("error");
  const { createClient } = await import("@supabase/supabase-js");
  db = createClient(URL_!, KEY!);
  // A link that didn't work comes back with a reason.
  if (failed) { history.replaceState(null, "", location.pathname); set({ note: "That link has expired or was already used. Sign in, or ask for a new one." }); }
  db.auth.onAuthStateChange((event, session) => {
    // Supabase holds a lock during this callback, so anything that calls it again has to wait a moment.
    setTimeout(() => {
      if (event === "PASSWORD_RECOVERY") { user = ""; set({ at: "reset", email: session?.user.email ?? "" }); return; }
      if (!session) { if (user || now.at === "loading") { user = ""; stop(); set({ ...FIRST, at: "out", note: now.note }); } return; }
      if (now.at === "reset" || now.at === "demo" || session.user.id === user) return;
      user = session.user.id;
      set({ email: session.user.email ?? "", note: "" });
      void enter();
    }, 0);
  });
}

// Keeping this browser and the database the same
let base: Data | null = null; // what the database has, as far as we know
let versions: Versions = new Map();
let busy = false;
let timer: ReturnType<typeof setInterval> | undefined;
let again: ReturnType<typeof setTimeout> | undefined;

async function fetchAll(): Promise<{ data?: Data; versions?: Versions; none?: Invite[]; error?: { code?: string; message: string } }> {
  const [{ data: x, error, status }, scores] = await Promise.all([db.rpc("load"), db.rpc("scores")]);
  if (error) return { error: { ...error, ...(status === 0 && { code: "" }) } };
  const got = x as Loaded;
  // Scoring is optional, so without it Sila simply has no scores. A failed request keeps the ones on screen.
  const rows = (scores.error ? null : scores.data) as ScoreRows;
  if (got.staff) {
    const all = await db.rpc("platform");
    return all.error ? { error: all.error } : { data: toStaff(all.data as Agency[], Date.now()), versions: new Map() };
  }
  return got.me ? { data: { ...(scores.error && base?.scores && { scores: base.scores }), ...toData(got, Date.now(), rows) }, versions: versionsOf(got) } : { none: got.invites };
}
/** Opens the agency, or asks someone new to join or start one. */
export async function enter() {
  const mine = user;
  const x = await fetchAll();
  if (mine !== user || now.at === "demo") return;
  if (x.error) { set({ at: "lost", note: offline(x.error) ? NET : x.error.message }); return; }
  if (x.none) { set({ at: "new", invites: x.none }); return; }
  base = x.data!; versions = x.versions!;
  connect(base, () => void push());
  set({ at: "in", sync: "saved" });
  clearInterval(timer);
  timer = setInterval(() => { if (!document.hidden) void pull(); }, 30_000);
  removeEventListener("focus", onFocus); addEventListener("focus", onFocus);
  removeEventListener("beforeunload", onLeave); addEventListener("beforeunload", onLeave);
}
const onFocus = () => void pull();
const onLeave = (e: BeforeUnloadEvent) => { if (now.sync !== "saved") e.preventDefault(); };
function stop() {
  clearInterval(timer); clearTimeout(again); removeEventListener("focus", onFocus); removeEventListener("beforeunload", onLeave);
  base = null; versions = new Map(); disconnect();
}
const shape = (d: Data) => JSON.stringify({ ...d, saved: 0 });

/** Fetches other people's changes. With a note, it also replaces what's on screen after a save was refused. */
export async function pull(note?: string) {
  if (!base || (busy && note === undefined) || (note === undefined && current() !== base)) return;
  const [mine, before] = [user, base];
  const x = await fetchAll();
  if (mine !== user || !base) return;
  if (x.error) { if (note !== undefined) set({ sync: "offline" }); return; }
  if (x.none) { stop(); set({ at: "new", invites: x.none }); return; }
  // Something was changed here while the answer was on its way, so leave it for the next round.
  if (note === undefined && (busy || base !== before || current() !== before)) return;
  if (note === undefined && shape(x.data!) === shape(before)) return;
  base = x.data!; versions = x.versions!;
  replace(base, note);
}
async function push() {
  if (busy || !base) return;
  busy = true; clearTimeout(again);
  while (base) {
    const to: Data | null = current();
    if (!to || to === base) break;
    const changes = base.staff ? [] : diff(base, to, versions);
    const moved = base.staff ? to.others.filter((a, i) => a !== base!.others[i]) : [];
    if (changes.length || moved.length) {
      set({ sync: "saving" });
      const mine = user;
      const calls = changes.length ? [db.rpc("save", { changes })] : moved.map((a) => db.rpc("platform_set", { target: a.id, new_state: a.state, new_plan: a.plan }));
      const bad = (await Promise.all(calls)).find((r) => r.error);
      if (mine !== user) { busy = false; return; }
      if (bad?.error) {
        if (offline({ ...bad.error, code: bad.status === 0 ? "" : bad.error.code, status: bad.status })) { busy = false; set({ sync: "offline" }); again = setTimeout(() => void push(), 5000); return; }
        const says = ["P0001", "SL409"].includes(bad.error.code) ? bad.error.message : "You may not have access to that any more.";
        await pull(`That wasn't saved. ${says}`);
        break;
      }
      bump(versions, changes);
    }
    base = to;
  }
  busy = false;
  if (base) set({ sync: "saved" });
}

// What the screens can do. Each one gives back a sentence when something is wrong, or nothing when it worked.
const say = (e: AuthError | null) => {
  if (!e) return "";
  const known: Record<string, string> = {
    invalid_credentials: "That email and password don't match.", email_not_confirmed: "Confirm your email first. Open the link we sent you, then sign in.",
    weak_password: "That password is too easy to guess. Try a longer one.", same_password: "That's your old password. Choose a new one.", over_email_send_rate_limit: "Too many emails were sent just now. Try again in an hour.",
    over_request_rate_limit: "Too many tries. Wait a few minutes.", email_address_invalid: "That email doesn't look right.", signup_disabled: "New accounts are closed right now.", email_address_not_authorized: "Sila can't send email to that address yet.",
  };
  return known[e.code ?? ""] ?? (offline(e) ? NET : "That didn't work. Try again.");
};
const back = () => location.origin + location.pathname;
export const signIn = async (email: string, password: string) => say((await db.auth.signInWithPassword({ email, password })).error);
export const signUp = async (email: string, password: string) => say((await db.auth.signUp({ email, password, options: { emailRedirectTo: back() } })).error);
export const forgot = async (email: string) => say((await db.auth.resetPasswordForEmail(email, { redirectTo: back() })).error);
export async function newPassword(password: string) {
  const { data, error } = await db.auth.updateUser({ password });
  if (error) return say(error);
  if (now.at === "reset") { user = data.user.id; set({ at: "loading" }); await enter(); }
  return "";
}
/** Says so first when something isn't saved yet, because signing out would lose it. */
export async function signOut(anyway?: boolean) {
  if (now.at === "in" && !anyway) {
    await push();
    if (now.sync !== "saved") return "Your last changes aren't saved yet. Check your connection first.";
  }
  await db.auth.signOut({ scope: "local" });
  location.hash = "";
  return "";
}
async function call(name: string, args: Record<string, string>) {
  const { error, status } = await db.rpc(name, args);
  return !error ? "" : offline({ ...error, code: status === 0 ? "" : error.code, status }) ? NET : error.code === "P0001" ? error.message : "That didn't work. Check what you typed and try again.";
}
export async function startAgency(agency: string, person: string, business: string) { const e = await call("start_agency", { agency_name: agency, person, business }); if (!e) await enter(); return e; }
export async function join(invite: string) { const e = await call("join_agency", { invite }); if (!e) await enter(); return e; }
export async function invite(person: string, address: string, role: string) {
  const e = await call("invite", { person, address, as_role: role });
  if (!e) { await push(); await pull(`${person} is invited.`); }
  return e;
}
/** Has Claude score what's out of date, a few at a time, so no single request takes too long. */
export async function scoreNow(what: "buyers" | "agents", id: string | undefined, onStep: (done: number, all: number) => void) {
  await push(); // Claude should see the latest
  if (now.sync !== "saved") return NET;
  let [done, all, says] = [0, 0, ""];
  for (;;) {
    const { data, error } = await db.functions.invoke("score", { body: { what, id } });
    if (error) {
      const sent = await (error as FunctionsHttpError).context?.json?.().catch(() => null);
      says = typeof sent?.message === "string" ? sent.message : "Can't reach the AI scoring. It may not be switched on yet.";
      break;
    }
    const step = data as { done: number; left: number };
    done += step.done; all = Math.max(all, done + step.left);
    if (id || !step.done || !step.left) { if (!step.done && step.left) says = "Claude skipped some. Try again."; break; }
    onStep(done, all);
  }
  if (done) await pull();
  return says;
}
export function tryDemo() { keepDemo(true); user = ""; stop(); location.hash = ""; set({ ...FIRST, at: "demo" }); }
export function leaveDemo() { keepDemo(false); location.hash = ""; location.reload(); }
