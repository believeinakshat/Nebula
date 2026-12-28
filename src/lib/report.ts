// What an owner asks: where good buyers come from, and where they stop.
import { wantsOf } from "./homes.ts";
import { daysQuiet, has, isOpen, lastAt, lookOf, stageOf, STAGES, worth, type Buyer, type Data } from "./nebula.ts";
import { nextOf } from "./steps.ts";

/** Each source, with the ones that bring the most sales first. */
export function sources(buyers: Buyer[]) {
  return [...new Set(buyers.map((b) => b.source))].map((name) => {
    const all = buyers.filter((b) => b.source === name);
    const won = all.filter((b) => has(b, "deal"));
    return { name, came: all.length, viewed: all.filter((b) => has(b, "viewing")).length, deals: won.length, worth: worth(won) };
  }).sort((a, b) => b.worth - a.worth || b.viewed - a.viewed || b.came - a.came || a.name.localeCompare(b.name));
}
/** The furthest a buyer got before they left. */
export function stops(buyers: Buyer[], now: number) {
  return STAGES.slice(0, 4).map((name, stage) => {
    const here = buyers.filter((b) => stageOf(b) === stage);
    return { name, left: here.filter((b) => has(b, "lost")).length, quiet: here.filter((b) => isOpen(b) && lookOf(b, now) === "quiet").length };
  });
}
export function toCsv(d: Data, buyers: Buyer[], now: number) {
  // A leading =, +, - or @ would run as a formula in Excel, so it gets a quote mark in front.
  const cell = (value: string | number) => `"${String(value).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const day = (at: number) => new Date(at).toLocaleDateString("en-CA");
  const rows = buyers.map((b) => {
    const next = nextOf(b, d);
    return [b.name, wantsOf(b), b.value || "Not asked", b.source, has(b, "lost") ? "Not buying" : STAGES[stageOf(b)], b.agent ?? "No agent", day(lastAt(b)), daysQuiet(b, now), next?.what ?? (isOpen(b) ? "None" : ""), next ? day(next.due) : ""];
  });
  return [["Buyer", "Looking for", "Budget (AED)", "Source", "Stage", "Agent", "Last contact", "Days since", "Next step", "By"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
