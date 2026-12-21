import { country, t as tr } from "../i18n";
import { track } from "./track";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Place } from "../engine/types";
import { useStore, world } from "./store";
export const where = (p: Place) => [p.a && p.a !== p.n ? p.a : "", country(p.cc, world.C[p.cc].n)].filter(Boolean).join(", ");
export function PlaceInput({ label, value, onPick, placeholder, auto, hideLabel, kind }: { kind?: string; label: string; value?: Place | null; onPick: (p: Place | null) => void; placeholder?: string; auto?: boolean; hideLabel?: boolean }) {
  const ready = useStore().ready, id = useId(), [q, setQ] = useState(value?.n ?? ""), [open, setOpen] = useState(false), [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null);
  useEffect(() => setQ(value?.n ?? ""), [value]);
  const hits = useMemo(() => ready && open && q.trim() ? world.search(q) : [], [q, open, ready]);
  const pick = (p: Place) => { setQ(p.n); setOpen(false); onPick(p); track("place_picked", { field: kind ?? "stop", country: p.cc, place: p.n }); };
  return <div className="field place" ref={box} onBlur={e => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
    <label htmlFor={id} className={hideLabel ? "sr" : ""}>{label}</label>
    <input id={id} autoFocus={auto} value={q} placeholder={placeholder} autoComplete="off" spellCheck={false} role="combobox" aria-expanded={hits.length > 0} aria-controls={id + "l"} aria-activedescendant={hits.length ? `${id}o${at}` : undefined}
      onFocus={e => e.target.select()} onChange={e => { setQ(e.target.value); setOpen(true); setAt(0); if (value) onPick(null); }}
      onKeyDown={e => { if (!hits.length) return; if (e.key === "ArrowDown") { e.preventDefault(); setAt((at + 1) % hits.length); } else if (e.key === "ArrowUp") { e.preventDefault(); setAt((at + hits.length - 1) % hits.length); } else if (e.key === "Enter" || (e.key === "Tab" && !value)) { if (e.key === "Enter") e.preventDefault(); pick(hits[at]); } else if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } }} />
    {open && q.trim() && <ul className="hits" role="listbox" id={id + "l"}>{hits.map((p, i) => <li key={i} id={`${id}o${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onPointerDown={e => { e.preventDefault(); pick(p); }}><b>{p.n}</b><span>{where(p)}</span></li>)}
      {!hits.length && <li className="none">{ready ? tr("No place by that name. Try the nearest town.") : tr("Loading the list of places.")}</li>}</ul>}
  </div>;
}
