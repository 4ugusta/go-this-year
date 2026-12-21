import { t as tr } from "../i18n";
import { track } from "./track";
import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Moon, Plus, Scan, Sun } from "lucide-react";
import { quote } from "../engine/cost";
import type { Place } from "../engine/types";
import { Globe } from "../globe/Globe";
import { Home, LangPick } from "./Home"; import { Planner } from "./Planner"; import { Method } from "./Method"; import { where } from "./PlaceInput";
import { boot, current, edit, open, set, toast, uid, useStore, world } from "./store";
export let globe: Globe | null = null;
const started = boot();
export function App() {
  const s = useStore(), cv = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null), t = current(), [gl, setGl] = useState<"wait" | "on" | "none">("wait"), [mid, setMid] = useState(""), [play, setPlay] = useState(-1), [drop, setDrop] = useState<{ p: Place; x: number; y: number } | null>(null), [method, setMethod] = useState(false);
  const night = s.prefs.night ?? matchMedia("(prefers-color-scheme: dark)").matches;
  useEffect(() => { if (globe || !cv.current) return; try { const g = globe = new Globe(cv.current, tags.current!); if (import.meta.env.DEV) (window as any).globe = g; g.onMidnight = setMid; g.onPlay = setPlay; g.onReady = () => { setGl("on"); started.then(() => { if (!world.R) return; const R = world.R; g.setCities(R.name.map((n, i) => ({ n, lat: R.lat[i], lon: R.lon[i], pop: R.pop[i] })).filter(c => c.pop > 40).sort((a, b) => b.pop - a.pop)); }); };
    g.onPick = (la, lo, x, y) => { if (!current()) return; const p = world.nearest(la, lo); setDrop(p ? { p, x, y } : null); if (!p) toast(tr("Open water. Pick somewhere near a town.")); }; } catch { setGl("none"); } }, []);
  useEffect(() => { document.documentElement.dataset.theme = night ? "night" : "day"; }, [night]);
  const inset = () => { if (!globe) return; const w = innerWidth, h = innerHeight; globe.inset = !current() ? (w > 900 ? { l: w * 0.47, r: 0, t: 40, b: 0 } : { l: 0, r: 0, t: 0, b: h - (w < 600 ? 390 : 460) }) : w > 1180 ? { l: 408, r: 408, t: 64, b: 24 } : { l: 0, r: 0, t: 56, b: w > 760 ? 24 : 16 }; };
  const has = !!t; useEffect(() => { inset(); if (globe && has) globe.keepWhole = false; globe?.setMode(has ? "plan" : "home", night); const f = () => { inset(); if (current()) globe?.fit(); }; addEventListener("resize", f); return () => removeEventListener("resize", f); }, [has, night, gl]);
  const q = useMemo(() => t && s.ready ? quote(world, t) : null, [t, s.ready, s.heavy, s.prefs.lang]);
  const sig = t && q ? JSON.stringify([t.id, t.stops.map(x => [x.p.n, x.p.lat]), q.legs.map(l => [l.key, l.pick?.mode, l.pick?.path.length])]) : "";
  useEffect(() => { if (!t || !q || gl !== "on") return; inset(); const seen = new Set<string>(); globe!.setTrip(t.stops.map((x, i) => ({ id: x.id, p: x.p, n: i, home: i === 0 })).filter(x => { const k = x.p.n + x.p.lat; if (seen.has(k)) return false; seen.add(k); return true; }), q.legs.filter(l => l.pick).map(l => ({ key: l.key, mode: l.pick!.mode, path: l.pick!.path }))); setDrop(null); }, [sig, gl]);
  const addDrop = () => { const p = drop!.p; edit(x => { const st = [...x.stops]; st.push({ id: uid(), p, nights: 3 }); return { stops: st }; }); setDrop(null); };
  return <div className={"app " + (t ? "plan" : "home")}>
    <div className="stage"><canvas ref={cv} tabIndex={0} role="img" aria-label={tr("Globe. Drag to turn it, scroll to zoom, arrow keys also work.")} /><div className="tags" ref={tags} aria-hidden />
      {gl === "none" && <p className="nogl">{tr("Your browser could not start the 3D globe. Prices and saving still work.")}</p>}
      {drop && t && <div className="drop" style={{ left: Math.max(120, Math.min(drop.x, innerWidth - 120)), top: drop.y }}><b>{drop.p.n}</b><span>{where(drop.p)}</span><div><button className="btn pri sm" onClick={addDrop}>{tr("Add to the trip")}</button><button className="btn sm" onClick={() => setDrop(null)}>{tr("Close")}</button></div></div>}
      {t && <div className="gctl"><button aria-label={tr("Zoom in")} onClick={() => globe?.zoom(0.75)}><Plus /></button><button aria-label={tr("Zoom out")} onClick={() => globe?.zoom(1.33)}><Minus /></button><button aria-label={tr("Show the whole trip")} onClick={() => { globe?.stop(); globe?.fit(); }}><Scan /></button></div>}
    </div>
    <header><button className="brand" onClick={() => open(null)}><img src="./icon.svg" alt="" width={26} height={26} />Go This Year</button><nav>{t && s.trips.length > 0 && <button onClick={() => open(null)}>{tr("All trips")}</button>}<button onClick={() => (setMethod(true), track("method_opened"))}>{tr("How we estimate")}</button>{t && <LangPick />}{t && <button className="ico" aria-label={night ? tr("Switch to day") : tr("Switch to night")} onClick={() => set({ prefs: { ...s.prefs, night: !night } })}>{night ? <Sun /> : <Moon />}</button>}</nav></header>
    {s.failed ? <div className="fail"><h1>{tr("The place list did not load.")}</h1><button className="btn pri" onClick={() => location.reload()}>{tr("Load it again")}</button></div> : t && q ? <Planner t={t} q={q} play={play} heavy={s.heavy} /> : <Home mid={mid} onMethod={() => (setMethod(true), track("method_opened"))} />}
    {method && <Method onClose={() => setMethod(false)} cur={t?.currency ?? s.prefs.currency ?? "USD"} />}
    <div className="toast" role="status" data-on={!!s.toast}>{s.toast && <><span>{s.toast.text}</span>{s.toast.undo && <button onClick={() => { s.toast!.undo!(); set({ toast: null }); }}>{tr("Undo")}</button>}</>}</div>
  </div>;
}
