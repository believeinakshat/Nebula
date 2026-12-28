"use client";

// The page and the open buyer are both in the address, so Back closes a panel and a refresh keeps it.
export const go = (page: string) => { location.hash = page; };
let pushed = false;
let closing = false;
export const open = (id: string) => { pushed = true; closing = false; location.hash = `${location.hash.slice(1).split(":")[0] || "home"}:${id}`; };
export const shut = () => {
  if (closing || !location.hash.includes(":")) return;
  closing = true;
  if (pushed) history.back(); else location.replace(location.hash.split(":")[0]);
  pushed = false;
};
export const watchHash = (run: () => void) => { const seen = () => { closing = false; run(); }; addEventListener("hashchange", seen); return () => removeEventListener("hashchange", seen); };
