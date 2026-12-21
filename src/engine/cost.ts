import type { World } from "./data";
import { arc, km } from "./geo";
import { FAST_RAIL, M, SHORT_ONLY, SCHENGEN, fuel } from "./model";
import type { Airport, Cat, Line, Mode, Option, Place, Trip } from "./types";
import { country, t as tr, tn } from "../i18n";
const join = (...p: (string | false | 0 | undefined)[]) => p.filter(Boolean).join(" ");
export interface Leg { key: string; i: number; a: Place; b: Place; options: Option[]; pick: Option | null; chosen: boolean; depart: Date; arrive: Date }
export interface Quote { legs: Leg[]; lines: Line[]; total: number; lo: number; hi: number; days: number; nights: number; perDay: number; chance: number | null; co2: number; hours: number; km: number; arrive: Date[]; end: Date; cats: { cat: Cat; sum: number }[] }
const day = 864e5;
export const parseDate = (s: string) => new Date(s + "T00:00:00Z");
const round = (n: number) => n < 10 ? n.toFixed(1).replace(".0", "") : Math.round(n).toLocaleString("en-US");
export function fare(d: number, o: { pli?: number; home?: boolean; ret?: boolean; month?: number } = {}) {
  const f = M.fare; let v = f.base + f.near * Math.min(d, f.knee) + f.far * Math.max(0, d - f.knee);
  if (o.home) v *= Math.max(0.55, Math.min(1.15, (o.pli ?? 1) ** f.homeLevel));
  if (o.ret) v *= d < 4000 ? f.returnNear : f.returnFar;
  if (o.month !== undefined && [6, 7, 11].includes(o.month)) v *= f.peak;
  return v;
}
export function airport(w: World, p: Place, d: number): Airport | null {
  let best: Airport | null = null, bs = 1e9; const pen = d > 3000 ? [260, 90, 0] : [110, 25, 0];
  for (const a of w.air) { if (Math.abs(a.lat - p.lat) > 5) continue; const k = km(p.lat, p.lon, a.lat, a.lon); if (k > 420 || (d > 3000 && SHORT_ONLY.includes(a.code))) continue; const s = k + pen[a.size] + (a.cc !== p.cc ? 70 : 0); if (s < bs) { bs = s; best = a; } }
  return best;
}
const cache = new Map<string, { road: ReturnType<any> | null; rail: ReturnType<any> | null }>();
export function options(w: World, a: Place, b: Place, t: Trip, date: Date): Option[] {
  const out: Option[] = [], d = km(a.lat, a.lon, b.lat, b.lon), lv = (w.C[a.cc].pli + w.C[b.cc].pli) / 2, n = t.people, month = date.getUTCMonth();
  const push = (o: Omit<Option, "lo" | "typ" | "hi"> & { typ: number; lo?: number; hi?: number }) => out.push({ ...o, lo: o.lo ?? o.typ * 0.7, hi: o.hi ?? o.typ * 1.5 });
  const pk = `${a.lat},${a.lon}|${b.lat},${b.lon}`; let g = cache.get(pk);
  if (!g && w.roads && w.rail) { g = { road: d < 9000 ? w.roads.route(a.lat, a.lon, b.lat, b.lon) : null, rail: d < 9000 ? w.rail.route(a.lat, a.lon, b.lat, b.lon, 35) : null }; cache.set(pk, g); if (cache.size > 400) cache.delete(cache.keys().next().value!); }
  if (d > 120) {
    const A = airport(w, a, d), B = airport(w, b, d);
    if (A && B && A.code !== B.code) {
      const fk = km(A.lat, A.lon, B.lat, B.lon), home = A.cc === B.cc, acc = km(a.lat, a.lon, A.lat, A.lon) + km(b.lat, b.lon, B.lat, B.lon);
      let ch = 0; if (A.size < 2 && fk > 1800) ch++; if (B.size < 2 && fk > 1800) ch++; if (!ch && (fk > 10500 || (fk > 6500 && Math.min(a.pop, b.pop) < 1500))) ch = 1; const maybe = !ch && fk > 4500;
      if (fk > 100) {
        const each = fare(fk, { pli: w.C[A.cc].pli, home, ret: t.ret, month }) * [0.85, 1, 2.2][t.style] * (A.size + B.size < 3 ? 1.15 : 1);
        const cab = (M.transfer.base * (w.C[a.cc].pli ** M.transfer.level + w.C[b.cc].pli ** M.transfer.level) + acc * 0.25 * lv) * Math.ceil(n / 4) * [0.4, 1, 1.4][t.style], typ = each * n + cab;
        push({ mode: "flight", km: fk, hours: 0.5 + fk / 830 + 2.5 + (maybe ? 0.5 : ch) * 2.5 + acc / 60, typ, lo: each * n * M.fare.lo + cab * 0.6, hi: each * n * M.fare.hi + cab * 1.6, nights: 0, ferryKm: 0, co2: (fk * n * (home ? M.co2.home : fk > 3700 ? M.co2.long : M.co2.short)) / 1e6,
          path: [[a.lon, a.lat], ...arc(A.lat, A.lon, B.lat, B.lon, 72), [b.lon, b.lat]], from: A, to: B, changes: ch, note: tr("{a} to {b}, {how}", { a: A.code, b: B.code, how: ch ? tn(ch, "likely {n} change", "likely {n} changes") : maybe ? tr("may need a change") : tr("likely direct") }),
          how: join(tr(t.style === 2 ? "About ${each} a seat for {km} km in premium economy." : "About ${each} a seat for {km} km in economy.", { each: round(each), km: round(fk) }), t.ret && tr("Priced as part of a return."), [6, 7, 11].includes(month) && tr("It is a busy month."), tr("Plus ${cab} getting to and from the airports.", { cab: round(cab) })) });
      }
    }
  }
  if (g?.rail && g.rail.km > 25 && g.rail.km < d * 2.6 + 80) {
    const k = g.rail.km * 1.04, fast = FAST_RAIL.includes(a.cc) && FAST_RAIL.includes(b.cc), T = M.train, each = (T.base + T.km * Math.min(k, 900) + T.km * 0.5 * Math.max(0, k - 900)) * lv ** T.level * (fast ? T.fast : 1) * [0.8, 1, 1.9][t.style], hours = 0.7 + k / (fast ? (k > 250 ? 150 : 95) : lv > 0.55 ? 85 : 58);
    push({ mode: "train", km: k, hours, typ: each * n, co2: (k * n * M.co2.train) / 1e6, path: g.rail.path, nights: Math.floor(hours / 22), ferryKm: 0, note: tr("Check that passenger trains run on this line"), how: join(tr("About ${each} each for {km} km of track.", { each: round(each), km: round(k) }), fast && tr("At fast rail prices."), t.style === 2 && tr("First class.")) });
  }
  if (g?.road && g.road.km < d * 3.2 + 120) {
    const r = g.road, k = (r.km - r.ferryKm) * 1.06, f = r.ferryKm > 2 ? r.ferryKm : 0, sp = lv > 0.55 ? 82 : 55, fH = f ? f / 32 + 1 : 0, fEach = f ? (M.ferry.base + M.ferry.km * f) * lv ** M.ferry.level : 0, note = f ? tr("Includes about {km} km by ferry", { km: round(f) }) : "";
    if (f < r.km * 0.45) {
      if (k < 3500) { const each = (M.bus.base + M.bus.km * Math.min(k, 800) + M.bus.km * 0.6 * Math.max(0, k - 800)) * lv ** M.bus.level + fEach, hours = 0.6 + k / (sp * 0.84) + fH;
        push({ mode: "bus", km: k + f, hours, typ: each * n, co2: (n * (k * M.co2.bus + f * M.co2.ferry)) / 1e6, path: r.path, nights: Math.floor(hours / 22), ferryKm: f, note: note || (k > 1200 ? tr("Likely more than one coach") : ""), how: join(tr("About ${each} each for {km} km by coach.", { each: round(each), km: round(k) }), f && tr("${ferry} of that is for the ferry.", { ferry: round(fEach) })) }); }
      const cars = Math.ceil(n / M.car.seats), gas = (k / 100) * M.car.litres * ((fuel(a.cc) + fuel(b.cc)) / 2), road = k * M.car.road * lv ** 0.6, drive = k / sp, nights = Math.max(0, Math.ceil(drive / M.car.hoursADay) - 1), fc = f ? fEach * n + M.ferry.car * lv ** 0.6 * cars : 0;
      push({ mode: "car", km: k + f, hours: drive * 1.12 + fH, typ: (gas + road) * cars + fc, lo: (gas * 0.85 + road * 0.3) * cars + fc * 0.7, hi: (gas * 1.25 + road * 2.4) * cars + fc * 1.5, co2: (cars * k * M.co2.car + n * f * M.co2.ferry) / 1e6, path: r.path, nights, ferryKm: f, note: [note, nights ? tn(nights, "{n} night on the road", "{n} nights on the road") : ""].filter(Boolean).join(", "),
        how: join(tr("{l} litres of fuel at about ${p} a litre, plus ${road} for tolls and parking.", { l: round((k / 100) * M.car.litres), p: ((fuel(a.cc) + fuel(b.cc)) / 2).toFixed(2), road: round(road) }), cars > 1 && tr("For {n} cars.", { n: cars }), f && tr("And ${ferry} for the ferry.", { ferry: round(fc) })) });
    } else push({ mode: "ferry", km: k + f, hours: fH + k / sp, typ: (fEach + k * M.bus.km * lv) * n, co2: (n * (f * M.co2.ferry + k * M.co2.bus)) / 1e6, path: r.path, nights: Math.floor((fH + k / sp) / 22), ferryKm: f, note: tr("Check the sailing days"), how: join(tr("About ${each} each for {km} km by sea.", { each: round(fEach), km: round(f) }), k > 5 && tr("Plus {km} km by road to the ports.", { km: round(k) })) });
  }
  if (!out.some(o => o.mode === "ferry" || o.mode === "car") && w.roads && a.sea && b.sea && d < 450) {
    const k = d * 1.2, each = (M.ferry.base + M.ferry.km * k) * lv ** M.ferry.level;
    push({ mode: "ferry", km: k, hours: 1 + k / 32, typ: each * n, lo: each * n * 0.6, hi: each * n * 2, co2: (n * k * M.co2.ferry) / 1e6, path: arc(a.lat, a.lon, b.lat, b.lon, 30), nights: 0, ferryKm: k, note: tr("We have no route on file, so check a boat runs"), how: tr("About ${each} each for {km} km by sea.", { each: round(each), km: round(k) }), guess: true });
  }
  return out;
}
/** Weighs price against time. Comfort levels value an hour differently. */
export function best(o: Option[], t: Trip, lv: number) {
  const hour = [5, 16, 45][t.style] * Math.max(0.35, lv) * t.people, sc = (x: Option) => x.typ + x.hours * hour + x.nights * 90 * lv + (x.mode === "car" && t.car === "rent" ? 70 * lv ** 0.5 + 20 : 0) + (x.guess ? 200 : 0);
  return o.reduce<Option | null>((b, x) => !b || sc(x) < sc(b) ? x : b, null);
}
export const legKey = (a: Place, b: Place) => `${a.n}.${a.cc}>${b.n}.${b.cc}`;
export const citySize = (pop: number) => Math.max(0.85, Math.min(1.5, 0.85 + 0.21 * Math.log10(Math.max(1, pop / 50))));
export function quote(w: World, t: Trip): Quote {
  const L: Line[] = [], legs: Leg[] = [], n = t.people, arrive: Date[] = [], seq = t.stops.map(s => s.p); let at = parseDate(t.start); arrive.push(at);
  const add = (id: string, cat: Cat, label: string, how: string, lo: number, typ: number, hi: number) => {
    if (t.over[id] !== undefined) L.push({ id, cat, label, how: tr("You set this price."), lo: t.over[id], typ: t.over[id], hi: t.over[id], fixed: true, off: t.off[id] }); else L.push({ id, cat, label, how, lo, typ, hi, off: t.off[id] }); };
  const stay = (id: string, p: Place, nights: number, label: string) => { const c = w.C[p.cc], s = M.night, size = citySize(p.pop), each = s.base * c.pli ** s.level * s.style[t.style] * size, q = t.style === 0 ? n : Math.ceil(n / 2), typ = each * q * nights;
    add(id, "stay", label, join(tn(nights, "{n} night", "{n} nights") + ", " + (t.style === 0 ? tn(q, "{n} bed in a shared room at about ${each}.", "{n} beds in a shared room at about ${each}.", { each: round(each) }) : tn(q, "{n} room for two at about ${each}.", "{n} rooms for two at about ${each}.", { each: round(each) })), tr(size > 1.12 ? "From a US rate of $113, moved to prices in {country} and up for a big city." : "From a US rate of $113, moved to prices in {country}.", { country: country(p.cc, c.n) })), typ * 0.6, typ, typ * 1.7); };
  const ends = t.ret && seq.length > 1 ? [...seq, seq[0]] : seq;
  for (let i = 0; i + 1 < ends.length; i++) {
    const a = ends[i], b = ends[i + 1]; if (i > 0) at = new Date(+at + t.stops[i].nights * day);
    const o = options(w, a, b, t, at), key = legKey(a, b), want = t.modes[key], found = o.find(x => x.mode === want), pick = found ?? best(o, t, (w.C[a.cc].pli + w.C[b.cc].pli) / 2), depart = at;
    at = new Date(+at + day * Math.max(pick?.nights ?? 0, pick && pick.mode !== "car" && pick.hours > 15 ? 1 : 0));
    legs.push({ key, i, a, b, options: o, pick, chosen: !!found, depart, arrive: at }); arrive.push(at);
    if (pick) { add(`go:${i}:${key}:${pick.mode}`, "travel", tr("{a} to {b}", { a: a.n, b: b.n }), pick.how, pick.lo, pick.typ, pick.hi); if (pick.mode === "car" && pick.nights) stay(`road:${i}:${key}`, { ...a, cc: a.cc, pop: 50 }, pick.nights, tr("Nights on the road to {place}", { place: b.n })); }
  }
  const visited = t.stops.slice(1), end = t.ret ? at : new Date(+at + (visited.length ? visited[visited.length - 1].nights : 0) * day);
  const days = Math.round((+end - +parseDate(t.start)) / day) + 1, nights = visited.reduce((s, x) => s + x.nights, 0);
  const carLegs = legs.filter(l => l.pick?.mode === "car");
  if (carLegs.length && t.car === "rent") { const from = carLegs[0].depart, to = carLegs[carLegs.length - 1].arrive, dd = Math.max(1, Math.round((+to - +from) / day) + 1), p = w.C[carLegs[0].a.cc].pli, c = Math.ceil(n / M.car.seats), typ = M.car.rent * p ** M.car.level * [0.8, 1, 1.8][t.style] * dd * c; add("rent", "travel", tr("Car rental"), tn(dd, "{n} day, from the first drive to the last, at about ${each} a day.", "{n} days, from the first drive to the last, at about ${each} a day.", { each: round(typ / dd) }), typ * 0.65, typ, typ * 1.7); }
  for (const s of visited) {
    const c = w.C[s.p.cc], dd = s.nights || 1; if (s.nights) stay(`stay:${s.id}`, s.p, s.nights, s.p.n);
    for (const [cat, m, what, lo, hi] of [["food", M.food, ["${each} a person a day on meals, for {n} day, at prices in {country}.", "${each} a person a day on meals, for {n} days, at prices in {country}."], 0.65, 1.55], ["local", M.around, ["${each} a person a day on buses, metro and short rides, for {n} day, at prices in {country}.", "${each} a person a day on buses, metro and short rides, for {n} days, at prices in {country}."], 0.5, 1.9], ["fun", M.fun, ["${each} a person a day on tickets, tours and entry fees, for {n} day, at prices in {country}.", "${each} a person a day on tickets, tours and entry fees, for {n} days, at prices in {country}."], 0.4, 2.2]] as const) {
      const each = m.base * c.pli ** m.level * m.style[t.style], typ = each * n * dd; add(`${cat}:${s.id}`, cat, s.p.n, tn(dd, what[0], what[1], { each: round(each), country: country(s.p.cc, c.n) }), typ * lo, typ, typ * hi); }
  }
  const moving = Math.max(0, days - visited.reduce((s, x) => s + (x.nights || 1), 0)); if (moving && visited.length) { const p = w.C[seq[0].cc].pli, typ = M.food.base * p ** M.food.level * M.food.style[t.style] * n * moving; add("food:move", "food", tr("Travel days"), tn(moving, "Meals for {n} day on the move.", "Meals for {n} days on the move."), typ * 0.6, typ, typ * 1.7); }
  const seen = new Set<string>(), home = seq[0]?.cc; let sch = false;
  for (const s of visited) { const cc = s.p.cc; if (cc === t.passport || seen.has(cc)) continue; seen.add(cc); const v = w.visa[t.passport]?.[cc]; const f = v && M.visa[v]; if (!f) continue; const S = SCHENGEN.includes(cc); if (S && sch) continue; if (S) sch = true;
    add(`visa:${S ? "schengen" : cc}`, "papers", S ? tr("Schengen visa") : `${country(cc, w.C[cc].n)}: ${tr(v === "eta" ? "travel authorisation" : v)}`, tr("A typical fee of ${fee} each. We do not look up the exact fee, so check the official site.", { fee: f[1] }), f[0] * n, f[1] * n, f[2] * n); }
  const abroad = visited.some(s => s.p.cc !== home);
  if (abroad) { const base = L.filter(l => l.cat === "travel" || l.cat === "stay").reduce((s, l) => s + (l.off ? 0 : l.typ), 0), I = M.insurance; add("insurance", "papers", tr("Travel insurance"), tr("About 4.5% of what you book ahead. Age and country move it a lot."), base * I[0], base * I[1], base * I[2]); const dt = Math.min(45, M.data * days) * n; add("data", "papers", tr("Mobile data"), tr("About ${each} a day for each person, up to $45.", { each: M.data }), dt * 0.5, dt, dt * 2); }
  const sub = L.reduce((s, l) => s + (l.off ? 0 : l.typ), 0); if (visited.length) add("cushion", "cushion", tr("Cushion"), tr("10% on top for what nobody plans. Leave it out if you want the bare number."), sub * M.cushion, sub * M.cushion, sub * M.cushion);
  const on = L.filter(l => !l.off), total = on.reduce((s, l) => s + l.typ, 0), sim = spread(on), q = (p: number) => sim[Math.floor(p * (sim.length - 1))] ?? 0, bud = t.budget;
  const order: Cat[] = ["travel", "stay", "food", "local", "fun", "papers", "cushion"];
  return { legs, lines: L, total, lo: q(0.1), hi: q(0.9), days, nights, perDay: total / days / n, chance: bud == null || !total ? null : sim.filter(x => x <= bud).length / sim.length, co2: legs.reduce((s, l) => s + (l.pick?.co2 ?? 0), 0), hours: legs.reduce((s, l) => s + (l.pick?.hours ?? 0), 0), km: legs.reduce((s, l) => s + (l.pick?.km ?? 0), 0), arrive, end, cats: order.map(cat => ({ cat, sum: on.filter(l => l.cat === cat).reduce((s, l) => s + l.typ, 0) })).filter(c => c.sum > 0) };
}
/** 1,500 possible versions of the trip. Lines of the same kind lean the same way, since a dear year for hotels is dear everywhere. */
export function spread(lines: Line[], runs = 1500) {
  let s = 20270101; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const z = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd()), out: number[] = [];
  for (let r = 0; r < runs; r++) { const sh: Record<string, number> = {}; let sum = 0;
    for (const l of lines) { sh[l.cat] ??= z(); if (l.typ <= 0 || l.lo === l.hi) { sum += l.typ; continue; } const x = 0.77 * sh[l.cat] + 0.63 * z(), side = x < 0 ? Math.log(l.typ / Math.max(l.lo, l.typ * 0.05)) : Math.log(l.hi / l.typ); sum += l.typ * Math.exp((x * side) / 1.28); }
    out.push(sum); }
  return out.sort((a, b) => a - b);
}
export function shortestOrder(stops: Trip["stops"], ret: boolean) {
  if (stops.length < 4) return stops; const [o, ...r] = stops, D = (a: Place, b: Place) => km(a.lat, a.lon, b.lat, b.lon), len = (x: typeof r) => { let s = D(o.p, x[0].p); for (let i = 1; i < x.length; i++) s += D(x[i - 1].p, x[i].p); return s + (ret ? D(x[x.length - 1].p, o.p) : 0); };
  let b = r, bl = len(r); if (r.length <= 7) { const go = (h: typeof r, t: typeof r) => { if (!t.length) { const l = len(h); if (l < bl - 1) { bl = l; b = h; } return; } t.forEach((x, i) => go([...h, x], t.filter((_, j) => j !== i))); }; go([], r); }
  else for (let g = true; g;) { g = false; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const c = [...b.slice(0, i), ...b.slice(i, j + 1).reverse(), ...b.slice(j + 1)], l = len(c); if (l < bl - 1) { b = c; bl = l; g = true; } } }
  return [o, ...b];
}
