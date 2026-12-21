import { track } from "./track";
import { useSyncExternalStore } from "react";
import { World } from "../engine/data";
import { loc, pick, setLang, t } from "../i18n";
import type { Place, Stop, Trip } from "../engine/types";
export const world = new World();
const KEY = "go-this-year.trips", PREF = "go-this-year.prefs";
export const uid = () => Math.random().toString(36).slice(2, 9);
interface Prefs { currency: string; passport: string; night: boolean | null; lang?: string }
export interface State { ready: boolean; heavy: boolean; failed: boolean; trips: Trip[]; id: string | null; prefs: Prefs; toast: { text: string; undo?: () => void; n: number } | null }
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "") ?? d; } catch { return d; } };
let s: State = { ready: false, heavy: false, failed: false, trips: [], id: null, prefs: read<Prefs>(PREF, { currency: "", passport: "", night: null }), toast: null };
const subs = new Set<() => void>();
/** A language page (gothisyear.com/es/) opens in its language; elsewhere the saved choice, then a guess in boot(). */
const pathLang = typeof location === "undefined" ? undefined : location.pathname.match(/^\/([a-z]{2})\/?$/)?.[1];
const langReady = setLang(pathLang || s.prefs.lang || "en");
/** Switches every word on the site, and remembers it on this device. */
export async function chooseLang(l: string) { await setLang(l); if (/^\/([a-z]{2}\/?)?$/.test(location.pathname)) history.replaceState(history.state, "", (l === "en" ? "/" : `/${l}/`) + location.hash); set({ prefs: { ...s.prefs, lang: l } }); }
export const get = () => s;
export function set(p: Partial<State>) { s = { ...s, ...p }; if (p.trips) try { localStorage.setItem(KEY, JSON.stringify(s.trips)); } catch { s = { ...s, toast: { text: t("This browser is not letting us save. Copy the link to keep your trip."), n: Date.now() } }; } if (p.prefs) try { localStorage.setItem(PREF, JSON.stringify(s.prefs)); } catch { /* storage is off */ } subs.forEach(f => f()); }
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, get);
export const toast = (text: string, undo?: () => void) => { const n = Date.now(); set({ toast: { text, undo, n } }); setTimeout(() => s.toast?.n === n && set({ toast: null }), undo ? 7000 : 4000); };
/** The year a resolution made today is for. From October on, that is next year. */
export const goalYear = (d = new Date()) => d.getFullYear() + (d.getMonth() >= 9 ? 1 : 0);
export const current = () => s.trips.find(t => t.id === s.id) ?? null;
export function edit(f: (t: Trip) => Partial<Trip>) { set({ trips: s.trips.map(t => t.id === s.id ? { ...t, ...f(t), updated: Date.now() } : t) }); }
/** Anything from storage, a file or a link is checked field by field before it is used. */
export function clean(x: any): Trip | null {
  if (!x || typeof x !== "object" || !Array.isArray(x.stops) || !x.stops.length || x.stops.length > 30) return null;
  const num = (v: any, a: number, b: number, d: number) => typeof v === "number" && isFinite(v) ? Math.max(a, Math.min(b, v)) : d, str = (v: any, n: number, d = "") => typeof v === "string" ? v.slice(0, n) : d, stops: Stop[] = [];
  for (const q of x.stops) { const p = q?.p; if (!p || typeof p.n !== "string" || !world.C[p.cc] || typeof p.lat !== "number" || typeof p.lon !== "number" || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) return null; let tz = str(p.tz, 60, "UTC"); try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { tz = "UTC"; } stops.push({ id: uid(), nights: Math.round(num(q.nights, 0, 365, 2)), p: { n: str(p.n, 80), cc: p.cc, a: str(p.a, 80), lat: p.lat, lon: p.lon, pop: num(p.pop, 0, 1e5, 0), tz, sea: p.sea ? 1 : 0 } }); }
  const obj = <T,>(o: any, ok: (v: any) => boolean) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, v]) => k.length < 260 && ok(v)).slice(0, 200)) as Record<string, T>, ids = x.stops.map((q: any) => String(q?.id ?? "")), re = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).map(([k, v]) => { const m = k.match(/^(stay|food|local|fun):(.+)$/), i = m ? ids.indexOf(m[2]) : -1; return [i >= 0 ? `${m![1]}:${stops[i].id}` : k, v]; })) as Record<string, T>;
  const start = /^\d{4}-\d\d-\d\d$/.test(x.start) && !isNaN(+new Date(x.start)) ? x.start : defaultStart();
  return { id: /^[a-z0-9]{4,12}$/.test(x.id) ? x.id : uid(), name: str(x.name, 80), start, people: Math.round(num(x.people, 1, 20, 1)), style: [0, 1, 2].includes(x.style) ? x.style : 1, currency: world.fx.rates[x.currency] ? x.currency : "USD", passport: world.C[x.passport] ? x.passport : "US", ret: x.ret !== false, car: x.car === "rent" ? "rent" : "own", stops, modes: obj(x.modes, v => ["flight", "train", "bus", "car", "ferry"].includes(v)), over: re(obj<number>(x.over, v => typeof v === "number" && v >= 0 && v < 1e8)), off: re(obj<boolean>(x.off, v => v === true)), budget: typeof x.budget === "number" && x.budget > 0 ? x.budget : null, saved: num(x.saved, 0, 1e9, 0), went: x.went === true, updated: num(x.updated, 0, 1e15, Date.now()) };
}
export function defaultStart() { const n = new Date(), y = goalYear(n), d = new Date(Date.UTC(y, y > n.getFullYear() ? 3 : n.getMonth() + 3, 10)); while (d.getUTCDay() !== 6) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
export function draft(places: Place[], nights: number[] = [], extra: Partial<Trip> = {}): Trip { return { id: uid(), name: "", start: defaultStart(), people: 2, style: 1, currency: s.prefs.currency || "USD", passport: s.prefs.passport || "US", ret: true, car: "rent", stops: places.map((p, i) => ({ id: uid(), p, nights: i ? nights[i] ?? 4 : 0 })), modes: {}, over: {}, off: {}, budget: null, saved: 0, went: false, updated: Date.now(), ...extra }; }
export function newTrip(places: Place[], nights: number[] = [], extra: Partial<Trip> = {}) { const t = draft(places, nights, extra); track("trip_planned", { stops: places.length, from_country: places[0]?.cc, to_country: places.at(-1)?.cc, to_place: places.at(-1)?.n, idea: extra.name || null, currency: t.currency }); set({ trips: [t, ...s.trips], id: t.id }); history.pushState(null, "", "#trip=" + t.id); return t; }
export function open(id: string | null) { set({ id }); history.pushState(null, "", id ? "#trip=" + id : location.pathname); }
export function remove(id: string) { const old = s.trips, x = old.find(y => y.id === id); set({ trips: old.filter(x => x.id !== id), id: s.id === id ? null : s.id }); toast(t("{name} deleted.", { name: x ? title(x) : t("Trip") }), () => x && set({ trips: [x, ...s.trips] })); }
export const title = (x: Trip) => x.name ? t(x.name) : x.stops.length > 1 ? x.stops.slice(1).map(y => y.p.n).slice(0, 3).join(", ") + (x.stops.length > 4 ? t(" and {n} more", { n: x.stops.length - 4 }) : "") : t("A trip from {place}", { place: x.stops[0].p.n });
const b64 = (u: Uint8Array) => btoa(Array.from(u, c => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const pipe = async (u: Uint8Array, t: any, max = 4e5) => { const r = new Blob([u as BlobPart]).stream().pipeThrough(t).getReader() as ReadableStreamDefaultReader<Uint8Array>, parts: Uint8Array[] = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) throw new Error("too big"); parts.push(value); } const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
/** The whole trip travels inside the link, so sharing needs no server. What you have saved stays out of it. */
export async function link(t: Trip) { track("share_link_made", { stops: t.stops.length }); const { saved, went, updated, budget, ...pub } = t; return `${location.origin}${location.pathname}#t=${b64(await pipe(new TextEncoder().encode(JSON.stringify(pub)), new CompressionStream("deflate-raw")))}`; }
export async function unlink(h: string) { const raw = Uint8Array.from(atob(h.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)); return clean(JSON.parse(new TextDecoder().decode(await pipe(raw, new DecompressionStream("deflate-raw"))))); }
export async function boot() {
  try { await world.load(); } catch { set({ failed: true }); return; }
  if (!s.prefs.passport) { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone.replace("Asia/Calcutta", "Asia/Kolkata"), i = world.R.z.findIndex(z => world.R.tz[z] === tz), lang = (() => { try { return new Intl.Locale(navigator.language).maximize().region ?? ""; } catch { return ""; } })(), cc = i >= 0 ? world.R.cc[world.R.c[i]] : world.C[lang] ? lang : "US", cur = world.C[cc].cur; s = { ...s, prefs: { ...s.prefs, passport: cc, currency: world.fx.rates[cur] ? cur : "USD" } }; }
  await langReady; if (!s.prefs.lang && !pathLang) await setLang(pick(world.C[s.prefs.passport]?.lang ?? "", navigator.languages ?? [navigator.language], s.prefs.passport));
  set({ ready: true, trips: read<any[]>(KEY, []).map(clean).filter(Boolean) as Trip[] });
  const route = async () => { const h = location.hash; if (h.startsWith("#t=")) { const tr = await unlink(h.slice(3)).catch(() => null); if (tr) { tr.id = uid(); set({ trips: [tr, ...s.trips], id: tr.id }); history.replaceState(null, "", "#trip=" + tr.id); toast(t("This trip is now a copy of your own. Change anything.")); } else toast(t("That link is damaged. Ask for it again.")); } else { const id = h.startsWith("#trip=") ? h.slice(6) : null; set({ id: s.trips.some(t => t.id === id) ? id : null }); } };
  await route(); addEventListener("popstate", route); addEventListener("hashchange", route);
  world.loadHeavy().then(() => set({ heavy: true })).catch(() => toast(t("The road and rail maps did not load, so only flights are priced. Reload to try again.")));
}
export const usd = (t: { currency: string }) => world.fx.rates[t.currency] || 1;
const fm = new Map<string, Intl.NumberFormat>();
/** Guesses are shown to three figures at most. More would claim a precision we do not have. */
export function money(v: number, cur: string, exact = false) { const x = v * (world.fx.rates[cur] || 1), m = Math.max(1, 10 ** (Math.floor(Math.log10(Math.abs(x) || 1)) - 2)), y = exact ? x : Math.abs(x) < 10 ? Math.round(x * 10) / 10 : Math.round(x / m) * m; const k = loc() + cur + (Math.abs(y) < 10 && y % 1 ? 1 : 0); let f = fm.get(k); if (!f) { f = new Intl.NumberFormat(cur === "INR" ? "en-IN" : loc(), { style: "currency", currency: cur, currencyDisplay: "narrowSymbol", minimumFractionDigits: 0, maximumFractionDigits: Math.abs(y) < 10 && y % 1 ? 2 : 0 }); fm.set(k, f); } return f.format(y); }
export const localise = (how: string, cur: string) => how.replace(/\$([\d,]+(?:\.\d+)?)/g, (_, n) => money(parseFloat(n.replace(/,/g, "")), cur));
export const hours = (h: number) => { const m = (Math.round((h % 1) * 4) * 15) % 60; return h >= 48 ? t("{n} days", { n: Math.round(h / 24) }) : h >= 10 ? t("{h} h", { h: Math.round(h) }) : m ? t("{h} h {m} min", { h: Math.floor(h), m }) : t("{h} h", { h: Math.floor(h) }); };
export const fdate = (d: Date, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) => d.toLocaleDateString(loc(), { timeZone: "UTC", ...o }).replace(/,/g, "");
