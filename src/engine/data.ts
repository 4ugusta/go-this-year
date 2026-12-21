import { Graph } from "./graph";
import { km } from "./geo";
import type { Airport, Country, Place } from "./types";
interface Raw { cc: string[]; admin: string[]; tz: string[]; name: string[]; c: number[]; a: number[]; lat: number[]; lon: number[]; pop: number[]; fame: number[]; z: number[]; sea: number[] }
export const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Names people type that are not the name in the list: old city names, islands, regions. Value: city, country. */
const ALIAS: Record<string, [string, string]> = {
  bombay: ["Mumbai", "IN"], bangalore: ["Bengaluru", "IN"], calcutta: ["Kolkata", "IN"], madras: ["Chennai", "IN"], goa: ["Panjim", "IN"], ladakh: ["Leh", "IN"], kashmir: ["Srinagar", "IN"], kerala: ["Kochi", "IN"], banaras: ["Varanasi", "IN"], benares: ["Varanasi", "IN"], pondicherry: ["Puducherry", "IN"],
  saigon: ["Ho Chi Minh City", "VN"], peking: ["Beijing", "CN"], canton: ["Guangzhou", "CN"], bali: ["Denpasar", "ID"], lombok: ["Mataram", "ID"], phuket: ["Phuket", "TH"], "ko samui": ["Ko Samui", "TH"], "koh samui": ["Ko Samui", "TH"], santorini: ["Firá", "GR"], crete: ["Irákleion", "GR"], mykonos: ["Mýkonos", "GR"],
  lucerne: ["Luzern", "CH"], munchen: ["Munich", "DE"], geneve: ["Geneva", "CH"], hawaii: ["Honolulu", "US"], maui: ["Kahului", "US"], nyc: ["New York City", "US"], "new york": ["New York City", "US"], vegas: ["Las Vegas", "US"], la: ["Los Angeles", "US"], dc: ["Washington", "US"], yosemite: ["Oakhurst", "US"], "grand canyon": ["Flagstaff", "US"],
  sicily: ["Palermo", "IT"], sardinia: ["Cagliari", "IT"], tuscany: ["Florence", "IT"], mallorca: ["Palma", "ES"], majorca: ["Palma", "ES"], ibiza: ["Ibiza", "ES"], tenerife: ["Santa Cruz de Tenerife", "ES"], "machu picchu": ["Cusco", "PE"], maldives: ["Male", "MV"], zanzibar: ["Zanzibar", "TZ"], patagonia: ["El Calafate", "AR"], okinawa: ["Naha", "JP"], hokkaido: ["Sapporo", "JP"], "mount fuji": ["Fujiyoshida", "JP"], angkor: ["Siem Reap", "KH"], "angkor wat": ["Siem Reap", "KH"], petra: ["Aqaba", "JO"], lapland: ["Rovaniemi", "FI"], constantinople: ["Istanbul", "TR"], cappadocia: ["Göreme", "TR"], everest: ["Namche Bazaar", "NP"],
};
export class World {
  R!: Raw; C!: Record<string, Country>; keys: string[] = []; air: Airport[] = []; visa: Record<string, Record<string, string>> = {}; fx: { date: string; rates: Record<string, number> } = { date: "", rates: { USD: 1 } };
  climate: Int8Array | null = null; roads: Graph | null = null; rail: Graph | null = null; order: number[] = [];
  init(R: Raw, C: Record<string, Country>, air: any[], visa: any, fx: any) {
    this.R = R; this.C = C; this.visa = visa; this.fx = fx; this.keys = R.name.map(norm);
    this.air = air.map(([code, n, lat, lon, size, cc]: any) => ({ code, n, lat, lon, size, cc }));
  }
  async load(base = "./data/") {
    const j = (f: string) => fetch(base + f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
    const [R, C, air, visa, fx] = await Promise.all(["places.json", "countries.json", "airports.json", "visa.json", "fx.json"].map(j)); this.init(R, C, air, visa, fx);
  }
  async loadHeavy(base = "./data/") {
    const b = (f: string) => fetch(base + f).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); });
    const [ro, ra, cl] = await Promise.all([b("roads.bin"), b("rail.bin"), b("climate.bin")]);
    this.roads = new Graph(ro); this.rail = new Graph(ra); this.climate = new Int8Array(cl);
  }
  place(i: number): Place { const R = this.R; return { n: R.name[i], cc: R.cc[R.c[i]], a: R.admin[R.a[i]], lat: R.lat[i], lon: R.lon[i], pop: R.pop[i], tz: R.tz[R.z[i]], sea: R.sea[i] }; }
  score(i: number) { return Math.log10(this.R.pop[i] + 1) * 1.3 + Math.log10(this.R.fame[i] + 1) * 1.6; }
  search(q: string, n = 7): Place[] {
    const parts = q.split(","), k = norm(parts[0]), tail = norm(parts.slice(1).join(" ")); if (!k) return [];
    const R = this.R, hits: [number, number][] = [];
    const al = Object.entries(ALIAS).filter(([a]) => a.startsWith(k) && (k.length > 2 || a === k)).map(([a, v]) => [a, norm(v[0]), v[1]]);
    const cn = k.length > 2 ? R.cc.map((c, i) => [norm(this.C[c].n).startsWith(k), i] as const).filter(x => x[0]).map(x => x[1]) : [];
    for (let i = 0; i < this.keys.length; i++) {
      const s = this.keys[i]; let m = 0;
      if (s.startsWith(k)) m = s.length === k.length ? 4.5 : 2.2; else if (k.length > 2 && s.includes(" " + k)) m = 1;
      for (const [x, v, c] of al) if (v === s && c === R.cc[R.c[i]]) m = Math.max(m, x === k ? 8 : 1.9);
      if (cn.includes(R.c[i])) m = Math.max(m, 1.6);
      if (!m) continue;
      if (tail && !norm(R.admin[R.a[i]] + " " + this.C[R.cc[R.c[i]]].n + " " + R.cc[R.c[i]]).includes(tail)) continue;
      hits.push([i, m + this.score(i)]);
    }
    return hits.sort((a, b) => b[1] - a[1]).slice(0, n).map(h => this.place(h[0]));
  }
  find(name: string, cc: string) { const k = norm(name); let b = -1; for (let i = 0; i < this.keys.length; i++) if (this.keys[i] === k && this.R.cc[this.R.c[i]] === cc && (b < 0 || this.score(i) > this.score(b))) b = i; return b < 0 ? null : this.place(b); }
  /** The most notable place in a country. */
  top(cc: string) { let b = -1; for (let i = 0; i < this.keys.length; i++) if (this.R.cc[this.R.c[i]] === cc && (b < 0 || this.score(i) > this.score(b))) b = i; return b < 0 ? null : this.place(b); }
  /** The best known place near a point on the globe. */
  nearest(lat: number, lon: number, max = 250) {
    let b = -1, bs = -1e9; const R = this.R;
    for (let i = 0; i < R.lat.length; i++) { if (Math.abs(R.lat[i] - lat) > 3) continue; const d = km(lat, lon, R.lat[i], R.lon[i]); if (d > max) continue; const s = this.score(i) - d / 22; if (s > bs) { bs = s; b = i; } }
    return b < 0 ? null : this.place(b);
  }
  weather(p: Place) {
    if (!this.climate) return null; const R = this.R, N = R.lat.length; let b = -1, bd = 1e9;
    for (let i = 0; i < N; i++) { const d = Math.abs(R.lat[i] - p.lat) + Math.abs(R.lon[i] - p.lon); if (d < bd) { bd = d; b = i; if (!d) break; } }
    if (this.climate[b] === 127) return null;
    return { t: Array.from({ length: 12 }, (_, m) => this.climate![m * N + b]), r: Array.from({ length: 12 }, (_, m) => this.climate![(12 + m) * N + b] * 5) };
  }
  /** Well known places close to a route, spread along it. */
  along(path: [number, number][], total: number, taken: Place[], flight: boolean, n = 4): Place[] {
    const R = this.R, wide = flight ? Math.min(350, total * 0.12) : Math.min(45, Math.max(12, total * 0.07)), step = Math.max(1, Math.floor(path.length / 90));
    const pts: { la: number; lo: number; at: number }[] = []; let at = 0; path.forEach((p, i) => { if (i) at += km(path[i - 1][1], path[i - 1][0], p[1], p[0]); if (i % step === 0) pts.push({ la: p[1], lo: p[0], at }); });
    const len = at, c: { i: number; s: number; at: number }[] = [], tol = wide + (len / pts.length) / 2;
    for (let i = 0; i < R.lat.length; i++) {
      if (R.pop[i] < 60 && R.fame[i] < 22) continue; let bd = 1e9, ba = 0;
      for (const p of pts) { if (Math.abs(p.la - R.lat[i]) * 111 > tol) continue; const d = km(p.la, p.lo, R.lat[i], R.lon[i]); if (d < bd) { bd = d; ba = p.at; } }
      if (bd > tol || ba < len * 0.1 || ba > len * 0.9) continue; c.push({ i, at: ba, s: this.score(i) - (bd / tol) * 1.2 });
    }
    c.sort((a, b) => b.s - a.s); const out: typeof c = [];
    for (const x of c) { if (out.length >= n) break; if (out.some(o => Math.abs(o.at - x.at) < len / (n + 3))) continue; const p = this.place(x.i); if (taken.some(t => km(t.lat, t.lon, p.lat, p.lon) < 25)) continue; out.push(x); }
    return out.sort((a, b) => a.at - b.at).map(x => this.place(x.i));
  }
}
