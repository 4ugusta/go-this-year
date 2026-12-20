import { km } from "./geo";
import type { GroundRoute } from "./types";
/** A road or rail network from Natural Earth, routed on the visitor's own machine. */
export class Graph {
  n: number; nd: Int32Array; a: Uint32Array; b: Uint32Array; len: Float32Array; d: Int16Array; off: Uint32Array; fl: Uint8Array;
  start: Uint32Array; adj: Uint32Array; cells = new Map<number, number[]>();
  constructor(buf: ArrayBuffer) {
    const [n, e, p] = new Uint32Array(buf, 0, 3); let o = 16; this.n = n;
    this.nd = new Int32Array(buf, o, n * 2); o += n * 8;
    this.a = new Uint32Array(buf, o, e); o += e * 4; this.b = new Uint32Array(buf, o, e); o += e * 4;
    this.len = new Float32Array(buf, o, e); o += e * 4; this.d = new Int16Array(buf, o, p * 2); o += p * 4;
    const c = new Uint16Array(buf, o, e); o += e * 2; this.fl = new Uint8Array(buf, o, e);
    this.off = new Uint32Array(e + 1); for (let i = 0; i < e; i++) this.off[i + 1] = this.off[i] + c[i];
    this.start = new Uint32Array(n + 1);
    for (let i = 0; i < e; i++) { this.start[this.a[i] + 1]++; this.start[this.b[i] + 1]++; }
    for (let i = 0; i < n; i++) this.start[i + 1] += this.start[i];
    const at = this.start.slice(); this.adj = new Uint32Array(e * 2);
    for (let i = 0; i < e; i++) { this.adj[at[this.a[i]]++] = i; this.adj[at[this.b[i]]++] = i; }
    for (let i = 0; i < n; i++) { const k = this.cell(this.nd[i * 2] / 1e4, this.nd[i * 2 + 1] / 1e4); (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(i); }
  }
  cell(lon: number, lat: number) { return Math.floor(lon + 180) * 200 + Math.floor(lat + 90); }
  near(lat: number, lon: number, max: number, count = 10) {
    const r: [number, number][] = [], w = Math.ceil(max / 111 / Math.max(0.25, Math.cos(lat * Math.PI / 180)));
    for (let i = -w; i <= w; i++) for (let j = -2; j <= 2; j++) for (const n of this.cells.get(this.cell(lon + i, lat + j)) ?? []) {
      const d = km(lat, lon, this.nd[n * 2 + 1] / 1e4, this.nd[n * 2] / 1e4); if (d <= max) r.push([n, d]);
    }
    return r.sort((x, y) => x[1] - y[1]).slice(0, count);
  }
  route(aLat: number, aLon: number, bLat: number, bLon: number, snap = 70): GroundRoute | null {
    const A = this.near(aLat, aLon, snap), B = this.near(bLat, bLon, snap); if (!A.length || !B.length) return null;
    const N = this.n, dist = new Float64Array(N + 1).fill(Infinity), from = new Int32Array(N + 1).fill(-1), done = new Uint8Array(N + 1);
    const goal = new Map(B.map(([n, d]) => [n, d * 1.6]));
    const h = (n: number) => n === N ? 0 : km(this.nd[n * 2 + 1] / 1e4, this.nd[n * 2] / 1e4, bLat, bLon) * 0.98;
    const hp: number[] = [], hk: number[] = [];
    const push = (n: number, k: number) => { let i = hp.length; hp.push(n); hk.push(k); while (i) { const q = (i - 1) >> 1; if (hk[q] <= k) break; hp[i] = hp[q]; hk[i] = hk[q]; i = q; } hp[i] = n; hk[i] = k; };
    const pop = () => { const r = hp[0], n = hp.pop()!, k = hk.pop()!; if (hp.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hp.length) break; if (c + 1 < hp.length && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hp[i] = hp[c]; hk[i] = hk[c]; i = c; } hp[i] = n; hk[i] = k; } return r; };
    for (const [n, d] of A) { dist[n] = d * 1.6; push(n, dist[n] + h(n)); }
    while (hp.length) {
      const n = pop(); if (done[n]) continue; done[n] = 1; if (n === N) break;
      const g = goal.get(n); if (g !== undefined && dist[n] + g < dist[N]) { dist[N] = dist[n] + g; from[N] = n; push(N, dist[N]); }
      for (let q = this.start[n]; q < this.start[n + 1]; q++) {
        const e = this.adj[q], m = this.a[e] === n ? this.b[e] : this.a[e]; if (done[m]) continue;
        const f = this.fl[e], c = dist[n] + this.len[e] * (f & 1 ? 1.9 : f & 2 ? 1 : 1.12);
        if (c < dist[m]) { dist[m] = c; from[m] = e; push(m, c + h(m)); }
      }
    }
    if (dist[N] === Infinity) return null;
    let n = from[N], total = 0, ferry = 0; const seg: [number, number][][] = [], end = n;
    while (from[n] >= 0) {
      const e = from[n], prev = this.a[e] === n ? this.b[e] : this.a[e]; total += this.len[e]; if (this.fl[e] & 1) ferry += this.len[e];
      const p = this.edge(e); seg.push(this.b[e] === n ? p : p.reverse()); n = prev;
    }
    const path: [number, number][] = [[aLon, aLat]]; for (const s of seg.reverse()) path.push(...s); path.push([bLon, bLat]);
    const acc = km(aLat, aLon, this.nd[n * 2 + 1] / 1e4, this.nd[n * 2] / 1e4) + km(bLat, bLon, this.nd[end * 2 + 1] / 1e4, this.nd[end * 2] / 1e4);
    return { km: total + acc * 1.25, ferryKm: ferry, path };
  }
  edge(e: number) {
    const A = this.a[e], B = this.b[e], r: [number, number][] = [[this.nd[A * 2] / 1e4, this.nd[A * 2 + 1] / 1e4]];
    let x = Math.round(this.nd[A * 2] / 10), y = Math.round(this.nd[A * 2 + 1] / 10);
    for (let i = this.off[e]; i < this.off[e + 1]; i++) { x += this.d[i * 2]; y += this.d[i * 2 + 1]; r.push([x / 1e3, y / 1e3]); }
    r.push([this.nd[B * 2] / 1e4, this.nd[B * 2 + 1] / 1e4]); return r;
  }
}
