import { track } from "./track";
import { useState } from "react";
import { ArrowDown, ArrowUp, Bus, Car, ChevronDown, Copy, Minus, Plane, Play, Plus, Route, Ship, Square, TrainFront, Trash2, X } from "lucide-react";
import { shortestOrder, type Leg, type Quote } from "../engine/cost";
import type { Mode, Place, Trip } from "../engine/types";
import { globe } from "./App"; import { VEH } from "./art"; import { Roll } from "./Roll"; import { CostPanel } from "./CostPanel"; import { SavePanel } from "./SavePanel"; import { KnowPanel } from "./KnowPanel"; import { PlaceInput, where } from "./PlaceInput";
import { edit, fdate, get, hours, link, money, remove, set, title, toast, uid, world } from "./store";
export const ICON: Record<Mode, typeof Plane> = { flight: Plane, train: TrainFront, bus: Bus, car: Car, ferry: Ship };
export const MODE: Record<Mode, string> = { flight: "Fly", train: "Train", bus: "Coach", car: "Drive", ferry: "Ferry" };
export function Step({ value, min, max, onChange, label, unit }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string; unit?: string }) { return <div className="step" role="group" aria-label={label}><button aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus /></button><output>{value}{unit && <small> {unit}</small>}</output><button aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus /></button></div>; }
type Tab = "route" | "cost" | "save" | "know"; const TABS: [Tab, string][] = [["route", "Route"], ["cost", "Cost"], ["save", "Save up"], ["know", "Good to know"]];
/** One line per name where it fits: the size steps down with the longest word, never below 12px. */
const fitName = (n: string): React.CSSProperties => { const w = Math.max(...n.split(" ").map(x => x.length)); return w > 16 ? { fontSize: Math.max(12, Math.min(20, 330 / w)) } : {}; };
export function Planner({ t, q, play, heavy }: { t: Trip; q: Quote; play: number; heavy: boolean }) {
  const [tab, setTab] = useState<Tab>("route"), right = tab === "route" ? "cost" : tab;
  return <>
    <aside className="panel left" data-show={tab === "route"} aria-label="Route"><RoutePanel t={t} q={q} play={play} heavy={heavy} /></aside>
    <aside className="panel right" data-show={tab !== "route"} aria-label="Estimates"><div className="tabs" role="tablist" style={{ "--ti": TABS.slice(1).findIndex(x => x[0] === right) } as React.CSSProperties}>{TABS.slice(1).map(([k, n]) => <button key={k} role="tab" aria-selected={right === k} onClick={() => (setTab(k), track("tab_viewed", { tab: k }))}>{n}</button>)}<i className="tab-ink" aria-hidden /></div><div className={right === "save" ? "scroll ph-no-capture" : "scroll"} key={right}>{right === "cost" ? <CostPanel t={t} q={q} /> : right === "save" ? <SavePanel t={t} q={q} /> : <KnowPanel t={t} q={q} />}</div></aside>
    <nav className="mtabs" aria-label="Trip sections">{TABS.map(([k, n]) => <button key={k} aria-current={tab === k} onClick={() => (setTab(k), track("tab_viewed", { tab: k }))}>{n}</button>)}</nav>
    {q.legs.length > 0 && <button className="btn playb" onClick={() => play >= 0 ? (globe?.stop(), globe?.fit()) : globe?.play()}>{play >= 0 ? <><Square />Stop</> : <><Play />Play the trip</>}</button>}
  </>;
}
function RoutePanel({ t, q, play, heavy }: { t: Trip; q: Quote; play: number; heavy: boolean }) {
  const [adding, setAdding] = useState<number | null>(t.stops.length < 2 ? t.stops.length : null);
  const insert = (i: number, p: Place, nights = 3) => { edit(x => ({ stops: [...x.stops.slice(0, i), { id: uid(), p, nights }, ...x.stops.slice(i)] })); setAdding(null); };
  const move = (i: number, d: number) => edit(x => { const s = [...x.stops]; [s[i], s[i + d]] = [s[i + d], s[i]]; return { stops: s.map((v, j) => j === 0 ? { ...v, nights: 0 } : v.nights ? v : { ...v, nights: 3 }) }; });
  const sorted = shortestOrder(t.stops, t.ret), better = sorted.map(s => s.id).join() !== t.stops.map(s => s.id).join();
  const share = async () => { const u = await link(t); try { await navigator.clipboard.writeText(u); toast("Link copied. The whole trip is inside it."); } catch { prompt("Copy this link", u); } };
  const dup = () => { const c = { ...structuredClone(t), id: uid(), name: `${title(t)}, second version`, updated: Date.now() }; set({ trips: [c, ...get().trips], id: c.id }); toast("Copied. You are now on the second version."); };
  return <div className="scroll">
    <div className="tpass">
      <div className="tp-top"><input className="tname" aria-label="Trip name" value={t.name} placeholder={title(t)} maxLength={80} onChange={e => edit(() => ({ name: e.target.value }))} /></div>
      <div className="tp-ends" data-tight={Math.max(t.stops[0].p.n.length, t.stops.at(-1)!.p.n.length) > 13 || undefined}><div><small>From</small><b style={fitName(t.stops[0].p.n)}>{t.stops[0].p.n}</b></div><span className="tp-way" aria-hidden><i />{q.legs[0]?.pick ? (() => { const V = VEH[q.legs[0].pick!.mode]; return <V />; })() : null}<i /></span><div><small>To</small>{(() => { const n = t.stops.length > 1 ? t.stops[t.stops.length - 1].p.n : "Somewhere"; return <b style={fitName(n)}>{n}</b>; })()}</div></div>
      <div className="tp-meta"><div className="field"><label htmlFor="d">Leave on</label><input id="d" type="date" value={t.start} onChange={e => e.target.value && edit(() => ({ start: e.target.value }))} /></div><div className="field"><span className="lab">Travellers</span><Step label="travellers" value={t.people} min={1} max={20} onChange={n => edit(() => ({ people: n }))} /></div></div>
      <p className="sub">{fdate(q.arrive[0])} to {fdate(q.end, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}, {q.days} days</p>
      <div className="tp-stub"><span>Likely for {t.people === 1 ? "one" : t.people}</span><Roll text={t.stops.length > 1 ? money(q.total, t.currency) : "—"} /></div>
    </div>
    <div className="seg" role="radiogroup" aria-label="Comfort">{["Shoestring", "Comfortable", "Splurge"].map((n, i) => <button key={n} role="radio" aria-checked={t.style === i} onClick={() => edit(() => ({ style: i as 0 | 1 | 2 }))}>{n}</button>)}</div>
    <ol className="stops">{t.stops.map((s, i) => { const leg = q.legs[i], last = i === t.stops.length - 1; return <li key={s.id}>
      <div className="stop" data-home={i === 0}><span className="pin">{i || ""}</span><button className="sname" onClick={() => globe?.look(s.p)}><b>{s.p.n}</b><span>{i === 0 ? `Start, ${where(s.p)}` : where(s.p)}</span></button>
        <div className="sctl">{i > 0 && <Step label={`nights in ${s.p.n}`} unit={s.nights === 1 ? "night" : "nights"} value={s.nights} min={0} max={120} onChange={n => edit(x => ({ stops: x.stops.map(v => v.id === s.id ? { ...v, nights: n } : v) }))} />}
          <div className="mv"><button aria-label={`Move ${s.p.n} earlier`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button><button aria-label={`Move ${s.p.n} later`} disabled={last} onClick={() => move(i, 1)}><ArrowDown /></button><button aria-label={`Remove ${s.p.n}`} disabled={t.stops.length < 2} onClick={() => { const old = t.stops; edit(x => ({ stops: x.stops.filter(v => v.id !== s.id).map((v, j) => j ? v : { ...v, nights: 0 }) })); toast(`${s.p.n} removed.`, () => edit(() => ({ stops: old }))); }}><X /></button></div></div></div>
      {leg && <LegRow t={t} leg={leg} on={play === i} heavy={heavy} adding={adding === i + 1 && !last} canAdd={!last} onAdd={() => setAdding(adding === i + 1 ? null : i + 1)} insert={p => insert(i + 1, p, 2)} />}
      {last && <div className="addend">{adding === t.stops.length ? <PlaceInput auto hideLabel label="Next place" placeholder="City, island or country" onPick={p => p && insert(t.stops.length, p)} /> : <button className="btn sm" onClick={() => setAdding(t.stops.length)}><Plus />Add a place</button>}</div>}
    </li>; })}</ol>
    <label className="sw"><input type="checkbox" checked={t.ret} onChange={e => edit(() => ({ ret: e.target.checked }))} /><i />Come back to {t.stops[0].p.n}</label>
    {better && <button className="btn sm wide" onClick={() => { const old = t.stops; edit(() => ({ stops: sorted })); toast("Stops put in the shortest order.", () => edit(() => ({ stops: old }))); }}><Route />Put stops in the shortest order</button>}
    <div className="foot"><button className="btn sm" onClick={share}>Copy a link to share</button><button className="btn sm" onClick={dup}><Copy />Duplicate</button><button className="lnk danger" onClick={() => remove(t.id)}><Trash2 />Delete trip</button></div>
    <p className="note">Saved on this device as you type. There is no account.</p>
  </div>;
}
function LegRow({ t, leg, on, heavy, adding, canAdd, onAdd, insert }: { t: Trip; leg: Leg; on: boolean; heavy: boolean; adding: boolean; canAdd: boolean; onAdd: () => void; insert: (p: Place) => void }) {
  const [openL, setOpen] = useState(false), p = leg.pick, I = p ? ICON[p.mode] : Route, near = adding && p ? world.along(p.path, p.km, t.stops.map(s => s.p), p.mode === "flight") : [];
  if (!p) return <div className="leg"><p className="warn">{heavy ? `We could not find a way from ${leg.a.n} to ${leg.b.n}. Add a bigger city between them.` : "Reading the road and rail maps."}</p></div>;
  const O = [...leg.options].sort((a, b) => a.typ - b.typ), cheap = O[0], quick = leg.options.reduce((a, b) => b.hours < a.hours ? b : a);
  return <div className="leg" data-on={on} data-mode={p.mode}><button className="lsum" aria-expanded={openL} onClick={() => setOpen(!openL)}>{(() => { const V = VEH[p.mode]; return <V />; })()}<span><b>{MODE[p.mode]}{leg.i === t.stops.length - 1 ? " home" : ""}</b><small>{hours(p.hours)}, {Math.round(p.km).toLocaleString("en-US")} km</small></span><em>{money(p.typ, t.currency)}</em><ChevronDown className="chev" /></button>
    {p.note && !openL && <p className="lnote">{p.note}</p>}
    {openL && <div className="opts" role="radiogroup" aria-label={`Ways from ${leg.a.n} to ${leg.b.n}`}>{O.map(o => { const J = ICON[o.mode]; const V = VEH[o.mode]; return <button key={o.mode} role="radio" aria-checked={o.mode === p.mode} onClick={() => edit(x => ({ modes: { ...x.modes, [leg.key]: o.mode } }))}><V /><span><b>{MODE[o.mode]}</b><small>{hours(o.hours)}, {Math.round(o.co2 * 1000)} kg CO₂{O.length > 1 && o === cheap ? ", cheapest" : ""}{O.length > 1 && o === quick ? ", fastest" : ""}</small>{o.note && <small>{o.note}</small>}</span><em>{money(o.typ, t.currency)}</em></button>; })}{!heavy && <p className="lnote">Roads and railways are still loading.</p>}</div>}
    {canAdd && <button className="lnk addb" onClick={onAdd}>{adding ? "Close" : "Stop somewhere on the way"}</button>}
    {adding && <div className="adder">{near.length > 0 && <div className="near">{near.map(x => <button key={x.n + x.lat} onClick={() => insert(x)}><Plus />{x.n}</button>)}</div>}<PlaceInput auto hideLabel label={`Place between ${leg.a.n} and ${leg.b.n}`} placeholder="Or type any place" onPick={x => x && insert(x)} /></div>}
  </div>;
}
