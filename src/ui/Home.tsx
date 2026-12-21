import { track } from "./track";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Moon, Plus, Sun, Trash2, Upload, X } from "lucide-react";
import { globe } from "./App"; import { POSTCARD, VEH } from "./art"; import { Roll } from "./Roll"; import { MODE } from "./Planner";
import { legKey, parseDate, quote } from "../engine/cost";
import type { Mode, Place } from "../engine/types";
import { PlaceInput } from "./PlaceInput";
import { clean, draft, fdate, get, goalYear, hours, money, newTrip, open, remove, set, title, toast, uid, useStore, world } from "./store";
type Idea = { id: string; t: string; s: [string, string][]; n: number[]; m: Mode };
export const IDEAS: Idea[] = [
  { id: "japan", t: "Japan by train", s: [["Tokyo", "JP"], ["Kyoto", "JP"], ["Hiroshima", "JP"]], n: [0, 4, 4, 2], m: "train" },
  { id: "europe", t: "Paris to Rome overland", s: [["Paris", "FR"], ["Luzern", "CH"], ["Florence", "IT"], ["Rome", "IT"]], n: [0, 3, 2, 3, 3], m: "train" },
  { id: "india", t: "Rajasthan by road", s: [["Jaipur", "IN"], ["Jodhpur", "IN"], ["Udaipur", "IN"]], n: [0, 2, 2, 3], m: "car" },
  { id: "goa", t: "Goa by the sea", s: [["Madgaon", "IN"]], n: [0, 5], m: "flight" },
  { id: "kerala", t: "Kerala backwaters", s: [["Kochi", "IN"], ["Munnar", "IN"], ["Alappuzha", "IN"]], n: [0, 2, 2, 2], m: "car" },
  { id: "thailand", t: "Thailand, north to south", s: [["Bangkok", "TH"], ["Chiang Mai", "TH"], ["Phuket", "TH"]], n: [0, 3, 3, 3], m: "flight" },
  { id: "vietnam", t: "Vietnam top to bottom", s: [["Hanoi", "VN"], ["Hoi An", "VN"], ["Ho Chi Minh City", "VN"]], n: [0, 3, 3, 3], m: "flight" },
  { id: "mexico", t: "Mexico, city to coast", s: [["Mexico City", "MX"], ["Oaxaca", "MX"], ["Cancún", "MX"]], n: [0, 3, 3, 3], m: "flight" },
  { id: "newyork", t: "New York City", s: [["New York City", "US"]], n: [0, 5], m: "flight" },
  { id: "dubai", t: "Dubai and Abu Dhabi", s: [["Dubai", "AE"], ["Abu Dhabi", "AE"]], n: [0, 3, 2], m: "car" },
  { id: "costarica", t: "Costa Rica", s: [["San José", "CR"], ["Liberia", "CR"]], n: [0, 3, 4], m: "car" },
  { id: "bali", t: "Bali", s: [["Denpasar", "ID"], ["Ubud", "ID"]], n: [0, 3, 3], m: "car" },
  { id: "srilanka", t: "Sri Lanka by train", s: [["Colombo", "LK"], ["Kandy", "LK"], ["Galle", "LK"]], n: [0, 2, 3, 2], m: "train" },
  { id: "maldives", t: "The Maldives", s: [["Male", "MV"]], n: [0, 5], m: "flight" },
  { id: "korea", t: "Seoul to Busan", s: [["Seoul", "KR"], ["Busan", "KR"]], n: [0, 4, 3], m: "train" },
];
/* What each country searched for most, as "<place> trip", "<place> holiday" and "trip to <place>" together
   (Google Keyword Planner, November 2026, pulled 21 Dec 2026). The visitor's own country is left out. A fourth
   pick covers a trip whose stop is the visitor's own city. Every other country gets the first three ideas. */
export const TREND: Record<string, string[]> = {
  IN: ["goa", "kerala", "thailand", "vietnam"], US: ["japan", "mexico", "newyork", "korea"], GB: ["newyork", "thailand", "dubai", "maldives"],
  CA: ["mexico", "japan", "costarica", "thailand"], AU: ["bali", "vietnam", "japan", "srilanka"], AE: ["srilanka", "japan", "maldives", "thailand"],
  SG: ["japan", "vietnam", "korea", "thailand"],
};
/** Where a visitor most likely starts: the city in their time zone's name, Delhi for India, else the country's best known place. */
export function homeCity(cc: string): Place | null {
  if (cc === "IN") return world.find("Delhi", "IN");
  const z = Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop()!.replace(/_/g, " ");
  return world.find(z, cc) ?? world.find(z + " City", cc) ?? world.top(cc);
}
export function Home({ mid, onMethod }: { mid: string; onMethod: () => void }) {
  const s = useStore(), [a, setA] = useState<Place | null>(null), [via, setVia] = useState<(Place | null)[]>([]), [b, setB] = useState<Place | null>(null), [err, setErr] = useState(""), file = useRef<HTMLInputElement>(null), y = goalYear(), now = new Date();
  const days = Math.ceil((+new Date(y, 0, 1) - +now) / 864e5), left = Math.ceil((+new Date(y + 1, 0, 1) - +now) / 864e5);
  const go = (e: React.FormEvent) => { e.preventDefault(); if (!a || !b) return setErr(!a ? "Pick where you start from the list." : "Pick where you are going from the list."); newTrip([a, ...via.filter(Boolean) as Place[], b]); };
  const cc = s.prefs.passport, home = useMemo(() => s.ready ? homeCity(cc) : null, [s.ready, cc]);
  const picks = useMemo(() => { const ids = TREND[cc]; if (!ids) return IDEAS.slice(0, 3); return ids.map(id => IDEAS.find(x => x.id === id)!).filter(x => !home || !x.s.some(([n, c]) => n === home.n && c === home.cc)).slice(0, 3); }, [cc, home]);
  const ideaTrip = (x: Idea) => { const p = x.s.map(([n, c]) => world.find(n, c)).filter(Boolean) as Place[]; return { p, modes: Object.fromEntries(p.map((x2, i) => [legKey(x2, p[(i + 1) % p.length]), x.m])) }; };
  const start = (p: Place[]) => { const h0 = a ?? home; return h0 && h0.n !== p[0].n ? h0 : null; };
  const idea = (x: Idea) => { track("idea_opened", { idea: x.t, country: cc }); const { p, modes } = ideaTrip(x), h0 = start(p); if (h0) newTrip([h0, ...p], x.n, { name: x.t, modes }); else newTrip(p, x.n.slice(1), { name: x.t, modes }); };
  const rows = useMemo(() => s.ready ? [...s.trips].sort((p, q) => Number(p.went) - Number(q.went) || p.start.localeCompare(q.start)).map(t => ({ t, q: quote(world, t) })) : [], [s.trips, s.ready, s.heavy]);
  const load = async (f?: File) => { if (!f) return; track("file_imported"); try { const j = JSON.parse(await f.text()), list = (Array.isArray(j) ? j : [j]).map(clean).filter(Boolean) as any[]; if (!list.length) throw 0; const ids = new Set(get().trips.map(t => t.id)); set({ trips: [...list.map(t => ids.has(t.id) ? { ...t, id: uid() } : t), ...get().trips] }); toast(`${list.length} trip${list.length > 1 ? "s" : ""} added to your list.`); } catch { toast("That file does not hold any trips from this site."); } if (file.current) file.current.value = ""; };
  const cur = s.prefs.currency || "USD", night = s.prefs.night ?? matchMedia("(prefers-color-scheme: dark)").matches;
  const live = useMemo(() => { if (!s.ready || !a || !b) return null; const t = draft([a, ...via.filter(Boolean) as Place[], b], [], { people: 1, currency: cur }); return { t, q: quote(world, t) }; }, [s.ready, s.heavy, a, b, via, cur]);
  useEffect(() => { if (live) track("trip_previewed", { from_country: a?.cc, to_country: b?.cc, to_place: b?.n, stops: live.t.stops.length, days: live.q.days }); }, [live]);
  const stamps = useMemo(() => s.ready ? picks.map(x => { const { p, modes } = ideaTrip(x), h0 = start(p); const t = h0 ? draft([h0, ...p], x.n, { people: 1, currency: cur, modes }) : draft(p, x.n.slice(1), { people: 1, currency: cur, modes }); return quote(world, t); }) : [], [s.ready, s.heavy, cur, picks, home, a]);
  const lsig = live ? JSON.stringify(live.q.legs.map(l => [l.key, l.pick?.mode, l.pick?.path.length])) : "";
  useEffect(() => { if (!globe) return; if (!live) { globe.setMode("home", night); return; } globe.keepWhole = innerWidth > 900; globe.setMode("plan", night); globe.setTrip(live.t.stops.map((x, i) => ({ id: x.id, p: x.p, n: i, home: i === 0 })), live.q.legs.filter(l => l.pick).map(l => ({ key: l.key, mode: l.pick!.mode, path: l.pick!.path }))); }, [lsig]);
  const main = live?.q.legs[0]?.pick, Vh = main ? VEH[main.mode] : null, today = new Date();
  return <main className="hero"><div className="col">
    <div className="topline"><p className="brandline"><img src="./icon.svg" alt="" width={30} height={30} />Go This Year</p><p className="herofoot"><span>Free, no account, no cookies.</span><button className="lnk" onClick={onMethod}>How we estimate</button><a className="lnk" href="/privacy.html">Privacy</a><button type="button" className="lnk mode" aria-label={night ? "Switch to day" : "Switch to night"} onClick={() => { set({ prefs: { ...s.prefs, night: !night } }); track("theme_switched", { to: night ? "day" : "night" }); }}>{night ? <Sun /> : <Moon />}{night ? "Day" : "Night"}</button></p></div>
    <h1>Finally go this year.</h1>
    <p className="lede">Go This Year prices the trip you keep putting off for {y}: what it will likely cost, how long it takes, and what to set aside each month until you leave.</p>
    <form onSubmit={go} className="pass" data-live={!!live}>
      <div className="pass-main">
        <div className="pass-ends">
          <PlaceInput label="From" value={a} onPick={p => { setA(p); setErr(""); }} placeholder="Your city" />
          <div className="pass-way" aria-hidden><i />{Vh ? <Vh /> : <svg viewBox="0 0 24 24" className="pass-plane"><path d="M3 13l3 1 4-1-3 7h2l6-7 5-1c1.5-.4 1.5-2.6 0-3l-5-1-6-7H7l3 7-4-1-3 1z" /></svg>}<i /></div>
          <PlaceInput label="To" value={b} onPick={p => { setB(p); setErr(""); }} placeholder="City or country" />
        </div>
        {via.map((p, i) => <div className="via" key={i}><PlaceInput label={`Stop ${i + 1} on the way`} value={p} auto onPick={x => setVia(via.map((v, j) => j === i ? x : v))} placeholder="City, island or country" /><button type="button" aria-label={`Remove stop ${i + 1}`} onClick={() => setVia(via.filter((_, j) => j !== i))}><X /></button></div>)}
        <button type="button" className="lnk addvia" onClick={() => setVia([...via, null])}><Plus />Add a stop between</button>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <div className="pass-stub">
        {live ? <><small>Likely, for one person</small><Roll className="stub-n" text={money(live.q.total, cur)} /><small>{live.q.days} days{main ? `, ${MODE[main.mode].toLowerCase()} ${hours(main.hours)}` : ""}</small></>
          : <><small>Your price shows here</small><span className="stub-n stub-empty">—</span><small>Pick both places</small></>}
        <label className="curpick">Prices in <select aria-label="Show prices in" value={cur} onChange={e => { set({ prefs: { ...s.prefs, currency: e.target.value } }); track("currency_changed", { to: e.target.value }); }}>{Object.keys(world.fx?.rates ?? { [cur]: 1 }).sort().map(k => <option key={k}>{k}</option>)}</select></label>
        <button className="btn pri big" disabled={!s.ready}>{!s.ready ? "Loading the map" : live ? "Plan this trip" : "Price this trip"}</button>
      </div>
    </form>
    {rows.length ? <section className="list ph-no-capture"><div className="lh"><h2>Your {y} list</h2><button className="lnk" onClick={() => file.current?.click()}><Upload />Bring in a file</button></div><ul>{rows.map(({ t, q }) => { const f = Math.min(1, t.saved / (q.total || 1)); return <li key={t.id} data-went={t.went}><button className="chk" role="checkbox" aria-checked={t.went} aria-label={`I went: ${title(t)}`} onClick={() => { set({ trips: s.trips.map(x => x.id === t.id ? { ...x, went: !x.went } : x) }); if (!t.went) toast("You went. That one is done."); }}>{t.went && <Check />}</button>
      <button className="row" onClick={() => open(t.id)}><b>{title(t)}</b><span>{t.went ? "Done" : `Leaves ${fdate(parseDate(t.start), { day: "numeric", month: "long", year: "numeric" })}`}</span><em>{money(q.total, t.currency)}</em><i><u style={{ width: `${f * 100}%` }} /></i><small>{t.went ? "You went" : f > 0 ? `${Math.round(f * 100)}% put aside` : "Nothing put aside yet"}</small></button><button className="del" aria-label={`Delete ${title(t)}`} onClick={() => remove(t.id)}><Trash2 /></button></li>; })}</ul></section>
      : <section className="ideas"><div className="lh"><h2>{TREND[cc] && world.C[cc] ? `Trending trips from ${world.C[cc].n}` : "Or start from one of these"}</h2><button className="lnk" onClick={() => file.current?.click()}><Upload />Bring in trips from a file</button></div><div className="cards">{picks.map((x, i) => { const P = POSTCARD[x.id], q = stamps[i]; return <button key={x.id} className="postcard" disabled={!s.ready} onClick={() => idea(x)}><P /><span className="pc-text"><b>{x.t}</b><span>{x.s.length === 1 && (a ?? home) ? `From ${(a ?? home)!.n}` : x.s.map(v => v[0]).join(", ")}</span></span>{q && <span className="stamp"><small>about</small>{money(q.total, cur)}<small>{q.days} days, one person</small></span>}</button>; })}</div></section>}
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={e => load(e.target.files?.[0])} />
  </div>
  <aside className="clock" aria-live="polite"><div className="tear" aria-hidden><span>{fdate(today, { month: "short" })}</span><b>{today.getDate()}</b></div><p>{days > 0 ? <><b>{days} day{days > 1 ? "s" : ""} until {y}</b>{mid ? `Midnight on New Year's Eve has reached ${mid}.` : "On the globe, it is New Year's Eve somewhere."}</> : <><b>{left} days left in {y}</b>{mid && `Midnight on New Year's Eve has reached ${mid}.`}</>}</p></aside></main>;
}
