// Dates and money, written the way people say them.
const DAY = 864e5;
export const start = (at: number) => new Date(at).setHours(0, 0, 0, 0);
/** Midnight a number of calendar days from now. */
export function dayFrom(now: number, days: number) {
  const day = new Date(start(now));
  day.setDate(day.getDate() + days);
  return day.getTime();
}
/** Whole calendar days between two moments. Rounding covers days that clock changes make shorter or longer. */
export const daysBetween = (from: number, to: number) => Math.max(0, Math.round((start(to) - start(from)) / DAY));
export const ago = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);
export function dayName(at: number, now: number) {
  const gap = Math.round((start(at) - start(now)) / DAY);
  return gap === 0 ? "today" : gap === 1 ? "tomorrow" : gap === -1 ? "yesterday" : new Date(at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
export const clock = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export const money = (n: number) => {
  const [size, sign] = n >= 999_500 ? [1e6, "M"] : n >= 1000 ? [1e3, "K"] : [1, ""];
  return `AED ${(n / size).toFixed(sign === "M" ? 1 : 0).replace(/\.0$/, "")}${sign}`;
};
/** Every digit, for prices people compare. */
export const price = (n: number) => `AED ${n.toLocaleString("en-GB")}`;
export const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
