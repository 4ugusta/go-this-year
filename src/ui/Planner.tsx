import { track } from "./track";
import { useMemo, useState } from "react";
import { t as tr } from "../i18n";
import { ArrowDown, ArrowUp, Bus, Car, ChevronDown, Copy, Minus, Plane, Play, Plus, Route, Ship, Square, TrainFront, Trash2, X } from "lucide-react";
import { quote, shortestOrder, type Leg, type Quote } from "../engine/cost";
import type { Mode, Place, Trip } from "../engine/types";
import { globe } from "./App"; import { VEH } from "./art"; import { Roll } from "./Roll"; import { CostPanel } from "./CostPanel"; import { SavePanel } from "./SavePanel"; import { KnowPanel } from "./KnowPanel"; import { PlaceInput, where } from "./PlaceInput";
import { edit, fdate, get, hours, link, money, remove, set, title, toast, uid, world } from "./store";
export const ICON: Record<Mode, typeof Plane> = { flight: Plane, train: TrainFront, bus: Bus, car: Car, ferry: Ship };
const MODE_EN: Record<Mode, string> = { flight: "Fly", train: "Train", bus: "Coach", car: "Drive", ferry: "Ferry" };
export const mode = (m: Mode) => tr(MODE_EN[m]);
/** What each comfort level buys, as the cost model prices it (src/engine/model.ts). */
export const STYLES: [string, string][] = [["Shoestring", "Beds in shared hostel rooms, street food and markets, buses and the metro, a few paid sights, the cheapest fares."], ["Comfortable", "A mid-range room for two, sit-down meals, some taxis, the main sights, economy fares."], ["Splurge", "An upscale hotel room for two, restaurants, taxis and private transfers, guided tours, premium economy and first class trains."]];
export function Step({ value, min, max, onChange, label, unit }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string; unit?: string }) { return <div className="step" role="group" aria-label={label}><button aria-label={tr("Fewer: {what}", { what: label })} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus /></button><output>{value}{unit && <small> {unit}</small>}</output><button aria-label={tr("More: {what}", { what: label })} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus /></button></div>; }
type Tab = "route" | "cost" | "save" | "know"; const TABS: [Tab, string][] = [["route", "Route"], ["cost", "Cost"], ["save", "Save up"], ["know", "Good to know"]];
/** One line per name where it fits: the size steps down with the longest word, never below 12px. */
const fitName = (n: string): React.CSSProperties => { const w = Math.max(...n.split(" ").map(x => x.length)); return w > 16 ? { fontSize: Math.max(12, Math.min(20, 330 / w)) } : {}; };
export function Planner({ t, q, play, heavy }: { t: Trip; q: Quote; play: number; heavy: boolean }) {
  const [tab, setTab] = useState<Tab>("route"), right = tab === "route" ? "cost" : tab;
  return <>
    <aside className="panel left" data-show={tab === "route"} aria-label={tr("Route")}><RoutePanel t={t} q={q} play={play} heavy={heavy} /></aside>
    <aside className="panel right" data-show={tab !== "route"} aria-label={tr("Estimates")}><div className="tabs" role="tablist" style={{ "--ti": TABS.slice(1).findIndex(x => x[0] === right) } as React.CSSProperties}>{TABS.slice(1).map(([k, n]) => <button key={k} role="tab" aria-selected={right === k} onClick={() => (setTab(k), track("tab_viewed", { tab: k }))}>{tr(n)}</button>)}<i className="tab-ink" aria-hidden /></div><div className={right === "save" ? "scroll ph-no-capture" : "scroll"} key={right}>{right === "cost" ? <CostPanel t={t} q={q} /> : right === "save" ? <SavePanel t={t} q={q} /> : <KnowPanel t={t} q={q} />}</div></aside>
    <nav className="mtabs" aria-label={tr("Trip sections")}>{TABS.map(([k, n]) => <button key={k} aria-current={tab === k} onClick={() => (setTab(k), track("tab_viewed", { tab: k }))}>{tr(n)}</button>)}</nav>
    {q.legs.length > 0 && <button className="btn playb" onClick={() => play >= 0 ? (globe?.stop(), globe?.fit()) : globe?.play()}>{play >= 0 ? <><Square />{tr("Stop")}</> : <><Play />{tr("Play the trip")}</>}</button>}
  </>;
}
function RoutePanel({ t, q, play, heavy }: { t: Trip; q: Quote; play: number; heavy: boolean }) {
  const [adding, setAdding] = useState<number | null>(t.stops.length < 2 ? t.stops.length : null);
  const insert = (i: number, p: Place, nights = 3) => { edit(x => ({ stops: [...x.stops.slice(0, i), { id: uid(), p, nights }, ...x.stops.slice(i)] })); setAdding(null); };
  const move = (i: number, d: number) => edit(x => { const s = [...x.stops]; [s[i], s[i + d]] = [s[i + d], s[i]]; return { stops: s.map((v, j) => j === 0 ? { ...v, nights: 0 } : v.nights ? v : { ...v, nights: 3 }) }; });
  const sorted = shortestOrder(t.stops, t.ret), better = sorted.map(s => s.id).join() !== t.stops.map(s => s.id).join();
  const alt = useMemo(() => t.stops.length > 1 ? ([0, 1, 2] as const).map(st => money(st === t.style ? q.total : quote(world, { ...t, style: st }).total, t.currency)) : null, [q]);
  const share = async () => { const u = await link(t); try { await navigator.clipboard.writeText(u); toast(tr("Link copied. The whole trip is inside it.")); } catch { prompt(tr("Copy this link"), u); } };
  const dup = () => { const c = { ...structuredClone(t), id: uid(), name: tr("{name}, second version", { name: title(t) }), updated: Date.now() }; set({ trips: [c, ...get().trips], id: c.id }); toast(tr("Copied. You are now on the second version.")); };
  return <div className="scroll">
    <div className="tpass">
      <div className="tp-top"><input className="tname" aria-label={tr("Trip name")} value={t.name} placeholder={title(t)} maxLength={80} onChange={e => edit(() => ({ name: e.target.value }))} /></div>
      <div className="tp-ends" data-tight={Math.max(t.stops[0].p.n.length, t.stops.at(-1)!.p.n.length) > 13 || undefined}><div><small>{tr("From")}</small><b style={fitName(t.stops[0].p.n)}>{t.stops[0].p.n}</b></div><span className="tp-way" aria-hidden><i />{q.legs[0]?.pick ? (() => { const V = VEH[q.legs[0].pick!.mode]; return <V />; })() : null}<i /></span><div><small>{tr("To")}</small>{(() => { const n = t.stops.length > 1 ? t.stops[t.stops.length - 1].p.n : tr("Somewhere"); return <b style={fitName(n)}>{n}</b>; })()}</div></div>
      <div className="tp-meta"><div className="field"><label htmlFor="d">{tr("Leave on")}</label><input id="d" type="date" value={t.start} onChange={e => e.target.value && edit(() => ({ start: e.target.value }))} /></div><div className="field"><span className="lab">{tr("Travellers")}</span><Step label={tr("travellers")} value={t.people} min={1} max={20} onChange={n => edit(() => ({ people: n }))} /></div></div>
      <p className="sub">{tr("{from} to {to}, {n} days", { from: fdate(q.arrive[0]), to: fdate(q.end, { weekday: "short", day: "numeric", month: "short", year: "numeric" }), n: q.days })}</p>
      <div className="tp-stub"><span>{t.people === 1 ? tr("Likely for one") : tr("Likely for {n}", { n: t.people })}</span><Roll text={t.stops.length > 1 ? money(q.total, t.currency) : "—"} /></div>
    </div>
    <div className="comfort"><span className="lab" id="cft">{tr("How you like to travel")}</span><div className="seg tall" role="radiogroup" aria-labelledby="cft">{STYLES.map(([n], i) => <button key={n} role="radio" aria-checked={t.style === i} aria-describedby={t.style === i ? "cfd" : undefined} onClick={() => { edit(() => ({ style: i as 0 | 1 | 2 })); track("comfort_changed", { to: n.toLowerCase() }); }}><b>{tr(n)}</b>{alt && <small>{alt[i]}</small>}</button>)}</div><p className="cnote" id="cfd">{tr(STYLES[t.style][1])}</p></div>
    <ol className="stops">{t.stops.map((s, i) => { const leg = q.legs[i], last = i === t.stops.length - 1; return <li key={s.id}>
      <div className="stop" data-home={i === 0}><span className="pin">{i || ""}</span><button className="sname" onClick={() => globe?.look(s.p)}><b>{s.p.n}</b><span>{i === 0 ? tr("Start, {where}", { where: where(s.p) }) : where(s.p)}</span></button>
        <div className="sctl">{i > 0 && <Step label={tr("nights in {place}", { place: s.p.n })} unit={s.nights === 1 ? tr("night") : tr("nights")} value={s.nights} min={0} max={120} onChange={n => edit(x => ({ stops: x.stops.map(v => v.id === s.id ? { ...v, nights: n } : v) }))} />}
          <div className="mv"><button aria-label={tr("Move {place} earlier", { place: s.p.n })} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button><button aria-label={tr("Move {place} later", { place: s.p.n })} disabled={last} onClick={() => move(i, 1)}><ArrowDown /></button><button aria-label={tr("Remove {place}", { place: s.p.n })} disabled={t.stops.length < 2} onClick={() => { const old = t.stops; edit(x => ({ stops: x.stops.filter(v => v.id !== s.id).map((v, j) => j ? v : { ...v, nights: 0 }) })); toast(tr("{place} removed.", { place: s.p.n }), () => edit(() => ({ stops: old }))); }}><X /></button></div></div></div>
      {leg && <LegRow t={t} leg={leg} on={play === i} heavy={heavy} adding={adding === i + 1 && !last} canAdd={!last} onAdd={() => setAdding(adding === i + 1 ? null : i + 1)} insert={p => insert(i + 1, p, 2)} />}
      {last && <div className="addend">{adding === t.stops.length ? <PlaceInput auto hideLabel label={tr("Next place")} placeholder={tr("City, island or country")} onPick={p => p && insert(t.stops.length, p)} /> : <button className="btn sm" onClick={() => setAdding(t.stops.length)}><Plus />{tr("Add a place")}</button>}</div>}
    </li>; })}</ol>
    <label className="sw"><input type="checkbox" checked={t.ret} onChange={e => edit(() => ({ ret: e.target.checked }))} /><i />{tr("Come back to {place}", { place: t.stops[0].p.n })}</label>
    {better && <button className="btn sm wide" onClick={() => { const old = t.stops; edit(() => ({ stops: sorted })); toast(tr("Stops put in the shortest order."), () => edit(() => ({ stops: old }))); }}><Route />{tr("Put stops in the shortest order")}</button>}
    <div className="foot"><button className="btn sm" onClick={share}>{tr("Copy a link to share")}</button><button className="btn sm" onClick={dup}><Copy />{tr("Duplicate")}</button><button className="lnk danger" onClick={() => remove(t.id)}><Trash2 />{tr("Delete trip")}</button></div>
    <p className="note">{tr("Saved on this device as you type. There is no account.")}</p>
  </div>;
}
function LegRow({ t, leg, on, heavy, adding, canAdd, onAdd, insert }: { t: Trip; leg: Leg; on: boolean; heavy: boolean; adding: boolean; canAdd: boolean; onAdd: () => void; insert: (p: Place) => void }) {
  const [openL, setOpen] = useState(false), p = leg.pick, I = p ? ICON[p.mode] : Route, near = adding && p ? world.along(p.path, p.km, t.stops.map(s => s.p), p.mode === "flight") : [];
  if (!p) return <div className="leg"><p className="warn">{heavy ? tr("We could not find a way from {a} to {b}. Add a bigger city between them.", { a: leg.a.n, b: leg.b.n }) : tr("Reading the road and rail maps.")}</p></div>;
  const O = [...leg.options].sort((a, b) => a.typ - b.typ), cheap = O[0], quick = leg.options.reduce((a, b) => b.hours < a.hours ? b : a);
  return <div className="leg" data-on={on} data-mode={p.mode}><button className="lsum" aria-expanded={openL} onClick={() => setOpen(!openL)}>{(() => { const V = VEH[p.mode]; return <V />; })()}<span><b>{leg.i === t.stops.length - 1 ? tr("{mode} home", { mode: mode(p.mode) }) : mode(p.mode)}</b><small>{hours(p.hours)}, {Math.round(p.km).toLocaleString("en-US")} km</small></span><em>{money(p.typ, t.currency)}</em><ChevronDown className="chev" /></button>
    {p.note && !openL && <p className="lnote">{p.note}</p>}
    {openL && <div className="opts" role="radiogroup" aria-label={tr("Ways from {a} to {b}", { a: leg.a.n, b: leg.b.n })}>{O.map(o => { const J = ICON[o.mode]; const V = VEH[o.mode]; return <button key={o.mode} role="radio" aria-checked={o.mode === p.mode} onClick={() => edit(x => ({ modes: { ...x.modes, [leg.key]: o.mode } }))}><V /><span><b>{mode(o.mode)}</b><small>{hours(o.hours)}, {Math.round(o.co2 * 1000)} kg CO₂{O.length > 1 && o === cheap ? ", " + tr("cheapest") : ""}{O.length > 1 && o === quick ? ", " + tr("fastest") : ""}</small>{o.note && <small>{o.note}</small>}</span><em>{money(o.typ, t.currency)}</em></button>; })}{!heavy && <p className="lnote">{tr("Roads and railways are still loading.")}</p>}</div>}
    {canAdd && <button className="lnk addb" onClick={onAdd}>{adding ? tr("Close") : tr("Stop somewhere on the way")}</button>}
    {adding && <div className="adder">{near.length > 0 && <div className="near">{near.map(x => <button key={x.n + x.lat} onClick={() => insert(x)}><Plus />{x.n}</button>)}</div>}<PlaceInput auto hideLabel label={tr("Place between {a} and {b}", { a: leg.a.n, b: leg.b.n })} placeholder={tr("Or type any place")} onPick={x => x && insert(x)} /></div>}
  </div>;
}
