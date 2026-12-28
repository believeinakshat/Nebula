"use client";

import { useEffect } from "react";
import { hush, undo, useStore } from "@/lib/store";
import { Icon } from "./Icon";

/** Says what was saved and offers Undo. Open panels show their own copy, because the page behind them can't be tapped. */
export function Toast({ timed }: { timed?: boolean }) {
  const store = useStore();
  const { note, data } = store ?? {};
  useEffect(() => {
    if (!timed || !note) return;
    const timer = setTimeout(hush, 8_000);
    return () => clearTimeout(timer);
  }, [timed, note, data]);
  return (
    <div className="toast" aria-live="polite">
      {store?.note && <div className="card"><span>{store.note}</span>{store.undo && <button type="button" className="btn" onClick={undo}>Undo</button>}<button type="button" className="round" onClick={hush} aria-label="Close message"><Icon name="close" size={16} /></button></div>}
    </div>
  );
}
