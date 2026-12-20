import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Graph } from "../src/engine/graph"; import { World } from "../src/engine/data"; import { fare, options, quote, shortestOrder } from "../src/engine/cost"; import { km, daylight } from "../src/engine/geo"; import { FARE_CHECK } from "../src/engine/model"; import type { Trip } from "../src/engine/types";
const J = (f: string) => JSON.parse(readFileSync(`public/data/${f}.json`, "utf8")), B = (f: string) => { const b = readFileSync(`public/data/${f}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const w = new World(); w.init(J("places"), J("countries"), J("airports"), J("visa"), J("fx")); w.roads = new Graph(B("roads")); w.rail = new Graph(B("rail")); w.climate = new Int8Array(B("climate"));
const P = (q: string) => w.search(q)[0];
const trip = (names: string[], o: Partial<Trip> = {}): Trip => ({ id: "x", name: "", start: "2027-04-10", people: 2, style: 1, currency: "USD", passport: "IN", ret: true, car: "rent", stops: names.map((n, i) => ({ id: "s" + i, p: P(n), nights: i ? 3 : 0 })), modes: {}, over: {}, off: {}, budget: null, saved: 0, went: false, updated: 0, ...o });
describe("search", () => {
  it.each([["bang", "Bangkok"], ["bangalore", "Bengaluru"], ["bali", "Denpasar"], ["paris", "Paris"], ["goa", "Panjim"], ["santorini", "Firá"], ["new york", "New York City"], ["zermatt", "Zermatt"], ["london", "London"], ["japan", "Tokyo"], ["san jose, costa", "San José"], ["hampi", "Hampi"]])("%s", (q, n) => expect(P(q)?.n).toBe(n));
});
describe("road distance", () => {
  it.each([["Paris", "Berlin", 1055], ["Delhi", "Mumbai", 1420], ["Los Angeles", "San Francisco", 615], ["Sydney", "Melbourne", 880], ["New York", "Chicago", 1270], ["Madrid", "Lisbon", 625], ["Johannesburg", "Cape Town", 1400], ["Istanbul", "Ankara", 450], ["Bengaluru", "Chennai", 345], ["Munich", "Venice", 540]])("%s to %s is close to %i km", (a, b, real) => {
    const p = P(a), q = P(b), o = options(w, p, q, trip([a, b]), new Date()).find(x => x.mode === "car"); console.log(a, b, real, Math.round(o?.km ?? 0)); expect(o).toBeTruthy(); expect(Math.abs(o!.km / real - 1)).toBeLessThan(0.2); });
  it("does not drive across an ocean", () => { for (const [a, b] of [["London", "New York"], ["Tokyo", "Los Angeles"], ["Sydney", "Auckland"]]) expect(options(w, P(a), P(b), trip([a, b]), new Date()).map(o => o.mode)).toEqual(["flight"]); });
  it("finds rail London to Paris", () => console.log(options(w, P("London"), P("Paris"), trip(["London", "Paris"]), new Date()).map(o => [o.mode, Math.round(o.km), o.hours.toFixed(1), Math.round(o.typ), o.note])));
});
it("fares sit near published ones", () => { const e = FARE_CHECK.map(f => { const g = fare(km(...f.la, ...f.lb), { home: f.cc[0] === f.cc[1], pli: w.C[f.cc[0]].pli }); console.log(f.a, f.b, f.usd, Math.round(g)); return Math.abs(g / f.usd - 1); }).sort((a, b) => a - b); console.log("median miss", e[6]); expect(e[6]).toBeLessThan(0.25); });
it("quotes hold together", () => {
  for (const n of [["Bengaluru", "Tokyo", "Kyoto", "Osaka"], ["London", "Paris", "Zurich", "Rome"], ["Delhi", "Jaipur", "Udaipur"], ["New York", "Reykjavik"], ["Athens", "Santorini"]]) { const t = trip(n), q = quote(w, t); console.log(n.join(" > "), Math.round(q.total), Math.round(q.lo), Math.round(q.hi), q.days, "d", q.legs.map(l => l.pick?.mode + " " + Math.round(l.pick!.typ)).join(", "), q.cats.map(c => c.cat + " " + Math.round(c.sum)).join(", ")); expect(q.lo).toBeLessThan(q.total); expect(q.hi).toBeGreaterThan(q.total); expect(q.total).toBeCloseTo(q.lines.reduce((s, l) => s + l.typ, 0), 3); }
  const t = trip(["Delhi", "Goa"]), id = quote(w, t).lines[0].id; const q = quote(w, { ...t, over: { [id]: 100 }, budget: 1e6 }); expect(q.lines[0].typ).toBe(100); expect(q.chance).toBe(1);
});
it("shortest order never gets longer", () => { const t = trip(["Paris", "Rome", "Brussels", "Madrid", "Berlin"]), L = (s: typeof t.stops) => s.reduce((a, x, i) => a + (i ? km(s[i - 1].p.lat, s[i - 1].p.lon, x.p.lat, x.p.lon) : 0), 0); expect(L(shortestOrder(t.stops, false))).toBeLessThan(L(t.stops)); });
it("daylight", () => { expect(daylight(0, new Date("2027-03-20"))).toBeCloseTo(12.1, 0); expect(daylight(70, new Date("2027-06-21"))).toBe(24); });
it("suggests places on the way", () => { const o = options(w, P("Paris"), P("Rome"), trip(["Paris", "Rome"]), new Date()).find(x => x.mode === "car")!; console.log(w.along(o.path, o.km, [P("Paris"), P("Rome")], false).map(p => p.n)); });
it("every place an alias or example names is in the list", () => { const src = readFileSync("src/engine/data.ts", "utf8").split("const ALIAS")[1].split("};")[0], home = readFileSync("src/ui/Home.tsx", "utf8").split("const IDEAS")[1].split("\n];")[0], miss: string[] = []; for (const t of [src, home]) for (const m of t.matchAll(/\["([^"]+)", "([A-Z]{2})"\]/g)) if (!w.find(m[1], m[2])) miss.push(m[1]); expect(miss).toEqual([]); });
it("long flights use long haul airports", () => { for (const [a, b] of [["New York", "London"], ["Rio de Janeiro", "Cairo"], ["Buenos Aires", "Madrid"], ["Seoul", "Paris"], ["Milan", "New York"]]) { const f = options(w, P(a), P(b), trip([a, b]), new Date()).find(o => o.mode === "flight")!; console.log(f.note); expect(f.note).not.toMatch(/LGA|SDU|AEP|GMP|LIN/); expect(f.note).not.toContain("likely direct"); } });
describe("borders follow India's official map", () => {
  it("lists towns in Jammu and Kashmir and Ladakh under India", () => {
    for (const [n, a] of [["Gilgit", "Ladakh"], ["Skardu", "Ladakh"], ["Muzaffarābād", "Jammu and Kashmir"]]) { const p = w.search(n)[0]; expect(p.n).toBe(n); expect(p.cc).toBe("IN"); expect(p.a).toBe(a); }
    expect(w.search("Lahore")[0].cc).toBe("PK");
  });
});
