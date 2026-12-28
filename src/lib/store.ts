"use client";

import { useSyncExternalStore } from "react";
import { read, type Data } from "./nebula";
import { sample } from "./sample";

// Everything stays in this browser. The old Nebula used other names, so its data isn't touched.
const KEY = "nebula-4";
type Shot = { data: Data; now: number; note: string; undo: Data | null; kept: boolean };

let shot: Shot | null = null;
const listeners = new Set<() => void>();
const show = (next: Shot) => { shot = next; listeners.forEach((run) => run()); };

const keep = (data: Data) => {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
};
function load(now: number): Data {
  let saved: Data | null = null;
  try { saved = read(localStorage.getItem(KEY)); } catch { /* Storage can be blocked. */ }
  // Sample people would all go quiet after a week away, so they start fresh each day.
  const old = saved && !saved.mine && new Date(saved.saved).toDateString() !== new Date(now).toDateString();
  return saved && !old ? saved : sample(now);
}
const refresh = () => show({ ...(shot ?? { note: "", undo: null, kept: true }), data: load(Date.now()), now: Date.now() });

function subscribe(run: () => void) {
  listeners.add(run);
  const minute = setInterval(() => shot && show({ ...shot, now: Date.now() }), 60_000);
  const other = (e: StorageEvent) => { if (e.key === KEY || e.key === null) { refresh(); if (shot) show({ ...shot, note: "", undo: null }); } };
  addEventListener("storage", other);
  return () => { listeners.delete(run); clearInterval(minute); removeEventListener("storage", other); };
}
const snapshot = () => {
  if (!shot) { const now = Date.now(); shot = { data: load(now), now, note: "", undo: null, kept: true }; }
  return shot;
};
export const useStore = () => useSyncExternalStore(subscribe, snapshot, () => null);

/** Saves a change, says what happened, and remembers the step before it so it can be undone. */
export function change(next: (d: Data, now: number) => Data, note: string) {
  if (!shot) return;
  const now = Date.now();
  const data = { ...next(shot.data, now), saved: now };
  show({ data, now, note, undo: note ? shot.data : null, kept: keep(data) });
}
export function undo() {
  if (shot?.undo) show({ data: shot.undo, now: Date.now(), note: "Undone.", undo: null, kept: keep(shot.undo) });
}
export const hush = () => shot && show({ ...shot, note: "", undo: null });
