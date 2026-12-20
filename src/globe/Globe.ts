import * as T from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { VEHICLE, house, landmark } from "./models";
import type { Mode, Place } from "../engine/types";
export interface GLeg { key: string; mode: Mode; path: [number, number][] }
export interface GStop { id: string; p: Place; n: number; home: boolean }
const R = Math.PI / 180, GW = 720, GH = 360, FOV = 34, LIFT = 0.024;
const vec = (lat: number, lon: number, r = 1, o = new T.Vector3()) => o.set(Math.cos(lat * R) * Math.sin(lon * R) * r, Math.sin(lat * R) * r, Math.cos(lat * R) * Math.cos(lon * R) * r);
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180, clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const img = (u: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
const toonRamp = () => { const t = new T.DataTexture(new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; };
interface Track { pts: T.Vector3[]; cum: number[]; len: number; mesh: T.Mesh; lines: Line2[]; mode: Mode }
export class Globe {
  r: T.WebGLRenderer; scene = new T.Scene(); cam = new T.PerspectiveCamera(FOV, 1, 0.01, 20); W = 1; H = 1; hgt = new Float32Array((GW + 1) * (GH + 1));
  cur = { lat: 20, lon: 60, h: 2.3 }; to = { lat: 20, lon: 60, h: 2.3 }; inset = { l: 0, r: 0, t: 0, b: 0 }; /** home preview: never zoom past the point where the whole globe fits beside the text */ keepWhole = false; insCur = { l: 0, r: 0, t: 0, b: 0 };
  mode: "home" | "plan" = "home"; night = false; still = matchMedia("(prefers-reduced-motion: reduce)").matches; midnight = 128; drag = 0; onMidnight?: (name: string) => void; onPick?: (lat: number, lon: number, x: number, y: number) => void; onPlay?: (leg: number) => void; onReady?: () => void;
  earth!: T.ShaderMaterial; ink?: T.Mesh; halo?: T.Mesh; lights?: T.Points; line?: Line2; fw!: T.Points; fwN = 0; cities: { n: string; v: T.Vector3; lon: number }[] = []; fired = new Set<number>(); nk = 1;
  routes = new T.Group(); marks = new T.Group(); tracks: Track[] = []; stops: GStop[] = []; tags: HTMLElement[] = []; sun = new T.DirectionalLight(0xffffff, 2.6); fill = new T.HemisphereLight(0xdcecff, 0x7c8a9c, 1.5);
  t = 0; last = 0; raf = 0; playing: { i: number; t: number; h: number } | null = null; dead = false; lastName = ""; gap = 1; idle = 0; pace = 2.6; drawT = 1;
  constructor(public cv: HTMLCanvasElement, public tagBox: HTMLElement) {
    this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: "high-performance" }); this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene.add(this.sun, this.fill, this.routes, this.marks); this.input(); this.fireworks();
    this.size(); new ResizeObserver(() => this.size()).observe(cv.parentElement!); this.build();
  }
  async build() {
    const big = this.r.capabilities.maxTextureSize >= 8192 && innerWidth > 900, h = await img("./tex/height.png"), c = document.createElement("canvas"); c.width = GW; c.height = GH; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(h, 0, 0, GW, GH); const d = g.getImageData(0, 0, GW, GH).data;
    for (let j = 0; j <= GH; j++) for (let i = 0; i <= GW; i++) { const v = d[(Math.min(j, GH - 1) * GW + (i % GW)) * 4] / 255; this.hgt[j * (GW + 1) + i] = v * v; }
    const pos = new Float32Array((GW + 1) * (GH + 1) * 3), uv = new Float32Array((GW + 1) * (GH + 1) * 2), ix = new Uint32Array(GW * GH * 6), v = new T.Vector3(); let q = 0;
    for (let j = 0; j <= GH; j++) for (let i = 0; i <= GW; i++) { const n = j * (GW + 1) + i; vec(90 - (j * 180) / GH, (i * 360) / GW - 180, 1 + this.hgt[n] * LIFT, v); pos.set([v.x, v.y, v.z], n * 3); uv.set([i / GW, 1 - j / GH], n * 2); if (i < GW && j < GH) { const a = n, b = n + GW + 1; ix.set([a, b, a + 1, b, b + 1, a + 1], q); q += 6; } }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); geo.setIndex(new T.BufferAttribute(ix, 1)); geo.computeVertexNormals();
    const tex = async (f: string) => { const t = new T.Texture(await img(f)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t; };
    this.earth = new T.ShaderMaterial({ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, uniforms: { map: { value: await tex("./tex/earth-4096.webp") }, sun: { value: new T.Vector3(0, 0, 1) }, night: { value: 1 }, eye: { value: new T.Vector3() } },
      vertexShader: `varying vec2 vu; varying vec3 vn; varying vec3 vp; void main(){ vu=uv; vn=normal; vp=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 sun, eye; uniform float night; varying vec2 vu; varying vec3 vn, vp;
        void main(){ vec3 c=texture2D(map,vu).rgb; vec3 up=normalize(vp); float s=dot(up,sun), aa=fwidth(s)*1.2+.0015;
          float b1=smoothstep(.2-aa,.2+aa,s), b2=smoothstep(-.18-aa,-.18+aa,s);
          vec3 dayc=c*mix(mix(vec3(.74,.79,.97),vec3(.88,.91,1.),b2),vec3(1.),b1);
          float t=smoothstep(-aa,aa,s), dawn=t*(1.-smoothstep(.13-aa,.13+aa,s));
          vec3 dark=c*vec3(.19,.25,.52), lit=c*mix(vec3(1.),vec3(1.12,.9,.74),dawn);
          gl_FragColor=vec4(mix(dayc,mix(dark,lit,t),night),1.);
#include <colorspace_fragment>
}` });
    this.scene.add(new T.Mesh(geo, this.earth));
    const hull = (r: number, color: number, opacity: number) => { const m = new T.Mesh(new T.SphereGeometry(r, 128, 96), new T.MeshBasicMaterial({ color, side: T.BackSide, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 })); this.scene.add(m); return m; };
    this.ink = hull(1.012, 0x1d2f52, 1); this.halo = hull(1.055, 0xffffff, 0.2);
    this.loop(0); this.onReady?.();
    if (big) { const t = await tex("./tex/earth-8192.webp"); this.earth.uniforms.map.value.dispose(); this.earth.uniforms.map.value = t; }
  }
  ground(lat: number, lon: number) { const x = ((wrap(lon) + 180) / 360) * GW, y = ((90 - lat) / 180) * GH, i = Math.min(GW - 1, Math.floor(x)), j = Math.min(GH - 1, Math.floor(y)), fx = x - i, fy = y - j, W = GW + 1, h = this.hgt; return 1 + LIFT * ((h[j * W + i] * (1 - fx) + h[j * W + i + 1] * fx) * (1 - fy) + (h[(j + 1) * W + i] * (1 - fx) + h[(j + 1) * W + i + 1] * fx) * fy); }
  setCities(c: { n: string; lat: number; lon: number; pop: number }[]) {
    const n = c.length, p = new Float32Array(n * 3), s = new Float32Array(n), v = new T.Vector3(); c.forEach((x, i) => { vec(x.lat, x.lon, this.ground(x.lat, x.lon) + 0.002, v); p.set([v.x, v.y, v.z], i * 3); s[i] = clamp(Math.log10(x.pop + 1) - 0.9, 0.5, 3.6); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("s", new T.BufferAttribute(s, 1));
    this.lights = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...this.earth.uniforms, px: { value: 1 } }, vertexShader: `attribute float s; uniform vec3 sun; uniform float night, px; varying float a; void main(){ float d=dot(normalize(position),sun); a=night*(1.-smoothstep(-.2,.02,d))*(.42+.24*s); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=a<.01?0.:max(1.3,s*1.5/pow(max(.3,-m.z),.45))*px; }`, fragmentShader: `varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(1.,.80,.46,a*pow(max(0.,1.-d),1.5)); }` })); this.scene.add(this.lights);
    this.cities = c.filter(x => x.pop > 900).slice(0, 420).map(x => ({ n: x.n, v: vec(x.lat, x.lon, this.ground(x.lat, x.lon)), lon: x.lon }));
  }
  fireworks() {
    const B = 60, N = 44, p = new Float32Array(B * N * 3), d = new Float32Array(B * N * 3), o = new Float32Array(B * N * 4).fill(-99), c = new Float32Array(B * N * 3), g = new T.BufferGeometry();
    for (let i = 0; i < B * N; i++) { const z = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - z * z), m = 0.75 + Math.random() * 0.35; d.set([q * Math.cos(a) * m, q * Math.sin(a) * m, z * m], i * 3); }
    g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("d", new T.BufferAttribute(d, 3)); g.setAttribute("o", new T.BufferAttribute(o, 4)); g.setAttribute("c", new T.BufferAttribute(c, 3));
    this.fw = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, px: { value: 1 }, k: { value: 1 } }, vertexShader: `attribute vec3 d,c; attribute vec4 o; uniform float t,px,k; varying vec3 vc; varying float a; void main(){ float g=t-o.w; vec3 up=normalize(o.xyz); float b=max(0.,g-.45); vec3 p=o.xyz+up*k*(.055*smoothstep(0.,.45,g)-.02*b*b)+d*k*.045*(1.-exp(-3.2*b)); a=(g<0.||g>2.6)?0.:(g<.45?.5:pow(1.-(g-.45)/2.15,1.6)); vc=c; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=a<.01?0.:px*3.4*(.6+.4*a); }`, fragmentShader: `varying vec3 vc; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vc,a*pow(max(0.,1.-d),1.2)); }` }));
    this.fw.frustumCulled = false; this.scene.add(this.fw);
  }
  burst(v: T.Vector3) { const N = 44, b = this.fwN++ % 60, o = this.fw.geometry.attributes.o as T.BufferAttribute, c = this.fw.geometry.attributes.c as T.BufferAttribute, C = (this.night ? [[1, 0.82, 0.35], [1, 0.45, 0.35], [0.5, 0.85, 1], [1, 1, 0.92], [0.6, 1, 0.7]] : [[0.98, 0.62, 0.05], [0.9, 0.25, 0.2], [0.12, 0.42, 0.85], [0.85, 0.2, 0.55], [0.1, 0.6, 0.35]])[Math.floor(Math.random() * 5)]; for (let i = b * N; i < b * N + N; i++) { o.setXYZW(i, v.x, v.y, v.z, this.t); c.setXYZ(i, C[0], C[1], C[2]); } o.needsUpdate = c.needsUpdate = true; }
  celebrate(p: Place) { const v = vec(p.lat, p.lon, this.ground(p.lat, p.lon)); for (let i = 0; i < 7; i++) setTimeout(() => this.burst(v.clone().add(new T.Vector3().randomDirection().multiplyScalar(0.03 * this.cur.h))), i * 260); }
  setMode(m: "home" | "plan", night: boolean) { const was = this.mode; this.mode = m; this.night = night; (this.fw.material as T.ShaderMaterial).blending = night ? T.AdditiveBlending : T.NormalBlending; if (m === "home") { this.clear(); this.drag = 0; this.to.lat = 20; this.to.h = innerWidth < 900 ? (innerWidth < 600 ? 6 : 3.4) : 2.9; } else if (was === "home") this.stop(); }
  clear() { for (const g of [this.routes, this.marks]) for (const o of [...g.children]) { g.remove(o); (o as T.Mesh).geometry?.dispose(); } this.tracks = []; this.tagBox.replaceChildren(); this.tags = []; this.stops = []; this.playing = null; }
  mat = new T.MeshToonMaterial({ vertexColors: true, side: T.DoubleSide, gradientMap: toonRamp() }); casing = new LineMaterial({ color: 0x16284a, linewidth: 6, depthWrite: false }); core = new LineMaterial({ color: 0xffc81f, linewidth: 3, depthWrite: false });
  setTrip(stops: GStop[], legs: GLeg[], fit = true) {
    this.clear(); this.stops = stops;
    for (const [li, l] of legs.entries()) {
      const fly = l.mode === "flight", raw = l.path, pts: T.Vector3[] = [], a = vec(raw[0][1], raw[0][0]), b = vec(raw[raw.length - 1][1], raw[raw.length - 1][0]), ang = a.angleTo(b), top = clamp(ang * 0.24, 0.012, 0.34) * (1 + (li % 3) * 0.28); let acc = [0]; for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + vec(raw[i][1], raw[i][0]).distanceTo(vec(raw[i - 1][1], raw[i - 1][0]))); const tot = acc[acc.length - 1] || 1;
      raw.forEach(([lon, lat], i) => { const g = this.ground(lat, lon) + 0.0032, t = acc[i] / tot, r = fly ? Math.max(g, 1.0032 + Math.sin(Math.PI * t) * top) : g; const v = vec(lat, lon, r), p = pts[pts.length - 1]; if (p && !fly) { const n = Math.floor(p.distanceTo(v) / 0.008); for (let k = 1; k < n; k++) { const m = p.clone().lerp(v, k / n).normalize(), la = Math.asin(m.y) / R, lo = Math.atan2(m.x, m.z) / R; pts.push(m.multiplyScalar(this.ground(la, lo) + 0.0032)); } } if (!p || p.distanceTo(v) > 1e-5) pts.push(v); });
      if (pts.length < 2) continue; const flat = pts.flatMap(p => [p.x, p.y, p.z]), lines = [this.casing, this.core].map((m, i) => { const g = new LineGeometry(); g.setPositions(flat); const L = new Line2(g, m); L.renderOrder = 2 + li * 2 + i; if (i) L.position.copy(pts[0]).normalize().multiplyScalar(0.0006); this.routes.add(L); return L; });
      const mesh = new T.Mesh((VEHICLE[l.mode] ?? VEHICLE.car)(), this.mat); this.marks.add(mesh); const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); this.tracks.push({ pts, cum, len: cum[cum.length - 1], mesh, lines, mode: l.mode });
    }
    for (const s of stops) { const m = new T.Mesh(s.home ? house() : landmark(s.p), this.mat), up = vec(s.p.lat, s.p.lon); m.position.copy(up).multiplyScalar(this.ground(s.p.lat, s.p.lon) + 0.001); m.userData.mark = up; this.marks.add(m);
      const t = document.createElement("div"); t.className = "tag"; t.textContent = s.p.n; this.tagBox.append(t); this.tags.push(t); }
    this.drawT = this.still ? 1 : 0; this.drawn();
    const G = stops.map(s => vec(s.p.lat, s.p.lon)); this.gap = Math.min(1, ...G.flatMap((a, i) => G.slice(i + 1).map(b => a.distanceTo(b)))); if (fit) this.fit();
  }
  /** Grow each leg's line in order, so a new trip draws itself across the globe. */
  drawn() { const n = this.tracks.length; this.tracks.forEach((tr, i) => { const k = clamp(this.drawT * n - i, 0, 1), e = 1 - (1 - k) ** 3, c = k >= 1 ? Infinity : Math.round(e * (tr.pts.length - 1)); tr.lines.forEach(L => (L.geometry.instanceCount = c)); tr.mesh.visible = k > 0.15; }); }
  fit() {
    if (!this.stops.length) return; const c = new T.Vector3(), P = [...this.stops.map(s => vec(s.p.lat, s.p.lon)), ...this.tracks.map(t => t.pts[t.pts.length >> 1].clone().normalize())]; P.forEach(p => c.add(p)); if (c.length() < 0.05) c.copy(P[0]); c.normalize(); const ang = Math.max(...P.map(p => p.angleTo(c)), 0.015), { l, r, t, b } = this.inset, av = Math.min(this.W - l - r, (this.H - t - b) * 1.05) / this.H, k = Math.tan((FOV / 2) * R);
    this.to.h = ang > 1.1 ? clamp(1.12 / (k * av) - 0.9, 2, 4.2) : clamp((1.42 * Math.sin(ang)) / (k * Math.max(0.2, av)) + (1 - Math.cos(ang)) * 0.6, 0.36, 4); if (this.keepWhole) { const q = k * (this.W - l - r) / this.H * 0.86; this.to.h = Math.max(this.to.h, Math.sqrt(1 + 1 / (q * q)) - 1); } this.to.lat = clamp(Math.asin(c.y) / R, -75, 75); this.turn(Math.atan2(c.x, c.z) / R);
  }
  turn(lon: number) { this.to.lon = this.cur.lon + wrap(lon - this.cur.lon); }
  look(p: Place, h = 0.6) { this.stop(); this.to.lat = p.lat; this.turn(p.lon); this.to.h = h; }
  play() { if (!this.tracks.length) return; this.playing = { i: 0, t: 0, h: 1 }; this.onPlay?.(0); }
  stop() { if (this.playing) { this.playing = null; this.onPlay?.(-1); } }
  zoom(f: number) { this.stop(); this.to.h = clamp(this.to.h * f, 0.3, 4.5); }
  input() {
    const P = new Map<number, { x: number; y: number }>(); let moved = 0, pinch = 0; const c = this.cv; c.style.touchAction = "none";
    c.addEventListener("pointerdown", e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = P.size > 1 ? 99 : 0; pinch = 0; });
    c.addEventListener("pointermove", e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) this.zoom(pinch / d); pinch = d; return; } if (moved < 5) return;
      const k = (2 * this.cur.h * Math.tan((FOV / 2) * R)) / this.H / R * Math.min(1, 0.55 + 0.45 / this.cur.h); this.stop(); if (this.mode === "home") { this.drag = clamp(this.drag - dx * k, -120, 120); this.idle = this.t; } else { this.to.lon -= (dx * k) / Math.max(0.3, Math.cos(this.cur.lat * R)); } this.to.lat = clamp(this.to.lat + dy * k, -80, 80); });
    const up = (e: PointerEvent) => { if (P.delete(e.pointerId) && moved < 5 && e.type === "pointerup") this.pick(e.clientX, e.clientY); pinch = 0; }; c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
    c.addEventListener("wheel", e => { e.preventDefault(); this.zoom(Math.exp(clamp(e.deltaY, -80, 80) * 0.0022)); }, { passive: false });
    c.addEventListener("keydown", e => { const s = this.cur.h * 14, m: Record<string, () => void> = { ArrowLeft: () => (this.to.lon -= s), ArrowRight: () => (this.to.lon += s), ArrowUp: () => (this.to.lat = clamp(this.to.lat + s, -80, 80)), ArrowDown: () => (this.to.lat = clamp(this.to.lat - s, -80, 80)), "+": () => this.zoom(0.8), "=": () => this.zoom(0.8), "-": () => this.zoom(1.25) }; if (m[e.key]) { e.preventDefault(); m[e.key](); } });
  }
  pick(x: number, y: number) { const b = this.cv.getBoundingClientRect(), r = new T.Raycaster(); r.setFromCamera(new T.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.cam); const h = r.ray.intersectSphere(new T.Sphere(new T.Vector3(), 1.002), new T.Vector3()); if (h) { h.normalize(); this.onPick?.(Math.asin(h.y) / R, Math.atan2(h.x, h.z) / R, x - b.left, y - b.top); } }
  size() { const b = this.cv.parentElement!.getBoundingClientRect(); if (!b.width || !b.height) return; this.W = b.width; this.H = b.height; this.r.setSize(b.width, b.height, false); this.cam.aspect = b.width / b.height; if (this.mode === "plan" && !this.playing) this.fit(); }
  at(t: Track, u: number, o: T.Vector3) { const d = clamp(u, 0, 1) * t.len; let lo = 0, hi = t.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t.cum[m] <= d) lo = m; else hi = m; } return o.lerpVectors(t.pts[lo], t.pts[hi], (d - t.cum[lo]) / (t.cum[hi] - t.cum[lo] || 1)); }
  loop = (now: number) => { if (this.dead) return; this.raf = requestAnimationFrame(this.loop); const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016); this.last = now; if (document.hidden) return; this.step(dt); this.r.render(this.scene, this.cam); };
  step(dt: number) {
    if (this.drawT < 1) { this.drawT = Math.min(1, this.drawT + dt / (0.7 + 0.45 * this.tracks.length)); this.drawn(); }
    this.t += dt; const U = this.earth.uniforms, home = this.mode === "home", v = new T.Vector3(), px = this.r.getPixelRatio();
    if (home) {
      if (!this.still) { const was = this.midnight; { const ahead = this.cities.reduce((k, c) => { const d = wrap(this.midnight - c.lon); return k + (d > -4 && d < 14 ? 1 : 0); }, 0); this.pace += ((ahead > 5 ? 2.6 : 13) - this.pace) * Math.min(1, dt * 1.5); this.midnight = wrap(this.midnight - dt * this.pace); } if (was < this.midnight) this.fired.clear(); this.cities.forEach((c, i) => { if (!this.fired.has(i) && Math.abs(wrap(c.lon - this.midnight)) < 1.2) { this.fired.add(i); if (Math.random() < 0.75) { this.burst(c.v); if (i < 90) { setTimeout(() => this.burst(c.v), 500); if (c.n !== this.lastName) { this.lastName = c.n; this.onMidnight?.(c.n); } } } } }); if (this.t - this.idle > 6) this.drag *= 1 - dt * 0.5; }
      this.turn(this.midnight + 6 + this.drag); if (this.t < 0.1) this.cur.lon = this.to.lon;
    }
    const e = this.still ? 1 : 1 - Math.exp(-dt * (this.playing ? 2.6 : 3.6)); this.cur.lat += (this.to.lat - this.cur.lat) * e; this.cur.lon += (this.to.lon - this.cur.lon) * e; this.cur.h += (this.to.h - this.cur.h) * e; for (const s of ["l", "r", "t", "b"] as const) this.insCur[s] += (this.inset[s] - this.insCur[s]) * (this.t < 0.2 ? 1 : e);
    const { lat, lon, h } = this.cur, up = vec(lat, lon), north = new T.Vector3(-Math.sin(lat * R) * Math.sin(lon * R), Math.cos(lat * R), -Math.sin(lat * R) * Math.cos(lon * R)), east = new T.Vector3().crossVectors(north, up), tilt = home ? 0 : 0.62 * (1 - clamp((h - 0.35) / 1.5, 0, 1)) ** 1.4;
    const P = up.clone(); this.cam.position.copy(P).addScaledVector(up, h * Math.cos(tilt)).addScaledVector(north, -h * Math.sin(tilt)); this.cam.up.copy(north); this.cam.lookAt(P); this.cam.near = Math.max(0.01, h * 0.15); this.cam.far = h + 4; const I = this.insCur; this.cam.setViewOffset(this.W, this.H, (I.r - I.l) / 2, (I.b - I.t) / 2, this.W, this.H); this.cam.updateMatrixWorld();
    const nt = this.night ? 1 : 0; this.nk += (nt - this.nk) * (this.still ? 1 : 1 - Math.exp(-dt * 2.2)); U.night.value = this.nk; U.eye.value.copy(this.cam.position); if (home) vec(-23.4, this.midnight + 180, 1, v); else if (this.night) v.copy(up).multiplyScalar(-1).addScaledVector(east, 0.35).normalize(); else v.copy(up).addScaledVector(north, 0.45).addScaledVector(east, -0.5).normalize(); U.sun.value.lerp(v, home ? 1 : e).normalize();
    this.sun.position.copy(up).addScaledVector(north, -0.35).addScaledVector(east, -0.55); this.fill.position.copy(up); this.sun.intensity = 2.6 - this.nk * 0.7; this.fill.intensity = 1.5 - this.nk * 0.3;
    if (this.lights) (this.lights.material as T.ShaderMaterial).uniforms.px.value = px; const F = (this.fw.material as T.ShaderMaterial).uniforms; F.t.value = this.t; F.px.value = px; F.k.value = clamp(h * 0.62, 0.3, 1.4);
    const size = Math.min(clamp(h * 0.085, 0.022, 0.15), Math.max(h * 0.03, this.gap * 0.78)) * clamp(this.W / this.H / 1.1, 0.5, 1); const lean = home ? 0 : 1.02 - tilt * 1.3; this.marks.children.forEach(m => { const u = m.userData.mark as T.Vector3 | undefined; if (!u) return; m.scale.setScalar(size * 1.15); const no = north.clone().addScaledVector(u, -north.dot(u)).normalize(), y = u.clone().multiplyScalar(Math.cos(lean)).addScaledVector(no, Math.sin(lean)), z = no.multiplyScalar(-Math.cos(lean)).addScaledVector(u, Math.sin(lean)); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y, z), y, z)); });
    this.tracks.forEach((k, i) => { const pl = this.playing, cyc = 9 + k.len * 5; let u = this.still ? 0.5 : ((this.t / cyc + i * 0.37) % 1.15) / 1.15; const dk = clamp(this.drawT * this.tracks.length - i, 0, 1); if (this.drawT < 1) u = 1 - (1 - dk) ** 3; if (pl) u = pl.i === i ? pl.t : pl.i > i ? 1 : 0; const a = this.at(k, u, new T.Vector3()), b = this.at(k, Math.min(1, u + 0.012), new T.Vector3()), c = u > 0.985 ? this.at(k, 0.985, new T.Vector3()) : a, f = b.sub(c).normalize(), n = a.clone().normalize(); f.addScaledVector(n, k.mode === "flight" ? 0 : -f.dot(n)).normalize(); const s = new T.Vector3().crossVectors(n, f).normalize(), y = new T.Vector3().crossVectors(f, s); k.mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(s, y, f)); const z = size * (k.mode === "flight" ? 0.56 : 0.44) * (pl ? 1.15 : 1) * Math.min(1, Math.min(u, 1 - u) * 14 + (pl ? 0.5 : 0)); k.mesh.position.copy(a).addScaledVector(n, z * 0.2); k.mesh.scale.setScalar(Math.max(1e-4, z)); k.mesh.visible = (!pl || pl.i === i) && (this.drawT >= 1 || (dk > 0 && dk < 1));
      if (pl && pl.i === i) { pl.t += dt / clamp(2.6 + k.len * 3.2, 3, 8); this.to.lat = clamp(Math.asin(n.y) / R, -78, 78); this.turn(Math.atan2(n.x, n.z) / R); this.to.h = clamp(k.len * 0.75, 0.38, 1.7); } });
    if (this.playing && this.playing.t >= 1) { if (this.playing.i + 1 < this.tracks.length) { this.playing = { i: this.playing.i + 1, t: 0, h: 1 }; this.onPlay?.(this.playing.i); } else { this.stop(); this.fit(); const l = this.stops[this.stops.length - 1]; if (l) this.celebrate(l.p); } }
    if (home && !this.still) this.midLine(); else if (this.line) this.line.visible = false; this.placeTags(size);
  }
  midLine() { if (!this.line) { const g = new LineGeometry(), p: number[] = []; for (let a = -88; a <= 88; a += 1) { const v = vec(a, 0, 1.006); p.push(v.x, v.y, v.z); } g.setPositions(p); this.line = new Line2(g, new LineMaterial({ color: 0xffd65a, linewidth: 1.6, transparent: true, opacity: 0.75 })); this.scene.add(this.line); } this.line.visible = true; this.line.rotation.y = this.midnight * R; }
  placeTags(size: number) { const used: number[][] = [], v = new T.Vector3(), c = this.cam.position; this.stops.forEach((s, i) => { const t = this.tags[i]; vec(s.p.lat, s.p.lon, this.ground(s.p.lat, s.p.lon), v); const vis = v.clone().normalize().dot(c.clone().sub(v).normalize()) > 0.06; v.project(this.cam); let x = (v.x * 0.5 + 0.5) * this.W, y = (0.5 - v.y * 0.5) * this.H + 8; const w = t.offsetWidth || 70; x = Math.min(Math.max(x, w / 2 + 6), this.W - w / 2 - 6); for (let k = 0; k < 6; k++) { const hit = used.find(u => Math.abs(u[0] - x) < (u[2] + w) / 2 + 4 && Math.abs(u[1] - y) < 26); if (!hit) break; y = hit[1] + 27; } if (vis) used.push([x, y, w]); t.style.opacity = vis ? "1" : "0"; t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateX(-50%)`; }); }
  /** A square picture of the trip for the resolution card. */
  snapshot(w: number, h: number) { const keep = { W: this.W, H: this.H, pr: this.r.getPixelRatio(), c: { ...this.cur }, t: { ...this.to }, i: { ...this.inset }, ic: { ...this.insCur }, s: this.still, p: this.playing }; this.playing = null; this.r.setPixelRatio(1); this.W = w; this.H = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.inset = { l: 40, r: 40, t: 40, b: 40 }; this.fit(); this.still = true; this.step(0); this.r.render(this.scene, this.cam); const o = document.createElement("canvas"); o.width = w; o.height = h; o.getContext("2d")!.drawImage(this.cv, 0, 0); this.still = keep.s; this.cur = keep.c; this.to = keep.t; this.inset = keep.i; this.insCur = keep.ic; this.playing = keep.p; this.r.setPixelRatio(keep.pr); this.size(); return o; }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.r.dispose(); }
}
