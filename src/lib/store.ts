"use client";

import { useSyncExternalStore } from "react";
import { read, type Data } from "./crm";
import { sample } from "./sample";

// The demo stays in this browser. With an account, cloud.ts does the saving instead.
// The old Sila used other names, so its data isn't touched.
const KEY = "sila-1";
type Shot = { data: Data; now: number; note: string; undo: Data | null; kept: boolean };

let shot: Shot | null = null;
let send: (() => void) | null = null; // set while someone is signed in
const listeners = new Set<() => void>();
const show = (next: Shot) => { shot = next; listeners.forEach((run) => run()); };

const keep = (data: Data) => {
  if (send) return true;
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
};
function load(now: number): Data {
  let saved: Data | null = null;
  try { saved = read(localStorage.getItem(KEY)); } catch { /* Storage can be blocked. */ }
  // Sample people would all go quiet after a week away, so they start fresh each day. Copies from before AI scores do too.
  const old = saved && !saved.mine && (!saved.scores || new Date(saved.saved).toDateString() !== new Date(now).toDateString());
  return saved && !old ? saved : sample(now);
}
const refresh = () => show({ ...(shot ?? { note: "", undo: null, kept: true }), data: load(Date.now()), now: Date.now() });

function subscribe(run: () => void) {
  listeners.add(run);
  const minute = setInterval(() => shot && show({ ...shot, now: Date.now() }), 60_000);
  const other = (e: StorageEvent) => { if (!send && (e.key === KEY || e.key === null)) { refresh(); if (shot) show({ ...shot, note: "", undo: null }); } };
  addEventListener("storage", other);
  return () => { listeners.delete(run); clearInterval(minute); removeEventListener("storage", other); };
}
const snapshot = () => {
  if (!shot) { const now = Date.now(); shot = { data: load(now), now, note: "", undo: null, kept: true }; }
  return shot;
};
export const useStore = () => useSyncExternalStore(subscribe, snapshot, () => null);

const TRAIL = 200; // changes the demo remembers
/** Saves a change, says what happened, and remembers the step before it so it can be undone. */
export function change(next: (d: Data, now: number) => Data, note: string, what = note) {
  if (!shot) return;
  const now = Date.now();
  const data: Data = { ...next(shot.data, now), saved: now };
  // Going back to the sample starts a new record, so the old one isn't carried over.
  if (what && !send && data.trail === shot.data.trail) data.trail = [{ at: now, who: shot.data.who, what }, ...(shot.data.trail ?? [])].slice(0, TRAIL);
  show({ data, now, note, undo: note ? shot.data : null, kept: keep(data) });
  send?.();
}
export function undo() {
  if (!shot?.undo) return;
  const [last, ...rest] = shot.data.trail ?? [];
  const data: Data = last && !send ? { ...shot.undo, trail: [{ at: Date.now(), who: shot.data.who, what: `Undone: ${last.what}` }, last, ...rest].slice(0, TRAIL) } : shot.undo;
  show({ data, now: Date.now(), note: "Undone.", undo: null, kept: keep(data) });
  send?.();
}
export const hush = () => shot && show({ ...shot, note: "", undo: null });

// Used by cloud.ts
export const current = () => shot?.data ?? null;
export function connect(data: Data, onChange: () => void) { send = onChange; show({ data, now: Date.now(), note: "", undo: null, kept: true }); }
/** Newer data from the database. Undo goes away, because it would also undo what someone else did. */
export const replace = (data: Data, note?: string) => shot && show({ ...shot, data, now: Date.now(), undo: null, note: note ?? (shot.undo ? "" : shot.note) });
export function disconnect() { if (send) { send = null; shot = null; listeners.forEach((run) => run()); } }
