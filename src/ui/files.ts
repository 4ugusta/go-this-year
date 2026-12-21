import { rtl as isRtl, t as tr } from "../i18n";
import { track } from "./track";
import type { Quote } from "../engine/cost"; import type { Trip } from "../engine/types"; import type { Globe } from "../globe/Globe";
import { promise } from "./SavePanel"; import { fdate, money, title, usd } from "./store";
export function save(name: string, type: string, body: BlobPart) { track("file_downloaded", { kind: name.split(".").pop() || "" }); const a = document.createElement("a"), u = URL.createObjectURL(new Blob([body], { type })); a.href = u; a.download = name.replace(/[\\/:*?"<>|]/g, "").slice(0, 90); a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
const cell = (s: string) => `"${(/^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
export const csv = (t: Trip, q: Quote) => "\ufeff" + [[tr("Kind"), tr("Item"), tr("Low {c}", { c: t.currency }), tr("Likely {c}", { c: t.currency }), tr("High {c}", { c: t.currency }), tr("Your own price")].map(cell).join(","), ...q.lines.filter(l => !l.off).map(l => [cell(l.cat), cell(l.label), ...[l.lo, l.typ, l.hi].map(v => Math.round(v * usd(t))), l.fixed ? tr("yes") : tr("no")].join(","))].join("\r\n");
export function ics(t: Trip, q: Quote, each: string, months: number) {
  const d = (x: Date) => x.toISOString().slice(0, 10).replace(/-/g, ""), esc = (s: string) => s.replace(/[\r\n]+/g, " ").replace(/[\x00-\x1f\x7f]/g, "").replace(/([\\;,])/g, "\\$1"), next = (x: Date) => new Date(+x + 864e5), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ""), E: string[] = [];
  const ev = (id: string, a: Date, b: Date, s: string, x: string[] = []) => E.push("BEGIN:VEVENT", `UID:${esc(t.id)}-${id}@go-this-year`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d(a)}`, `DTEND;VALUE=DATE:${d(b)}`, `SUMMARY:${esc(s)}`, ...x, "END:VEVENT");
  q.legs.forEach(l => ev(`leg${l.i}`, l.depart, next(l.depart), tr("{a} to {b}", { a: l.a.n, b: l.b.n }))); t.stops.slice(1).forEach((s, i) => s.nights && ev(`stay${i}`, q.arrive[i + 1], new Date(+q.arrive[i + 1] + s.nights * 864e5), s.p.n));
  if (each) { const n = new Date(), f = new Date(Date.UTC(n.getFullYear(), n.getMonth() + 1, 1)); ev("save", f, next(f), tr("Put aside {money} for {name}", { money: each, name: title(t) }), [`RRULE:FREQ=MONTHLY;COUNT=${months}`, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + esc(tr("Trip money")), "TRIGGER:PT9H", "END:VALARM"]); }
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Go This Year//EN", ...E, "END:VCALENDAR"].join("\r\n");
}
export async function card(t: Trip, q: Quote, g: Globe | null) { track("resolution_card_made", { stops: t.stops.length });
  await document.fonts.load("700 60px 'Overpass Variable'"); const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const x = c.getContext("2d")!, gr = x.createLinearGradient(0, 0, 0, 1350); gr.addColorStop(0, "#0e2a5c"); gr.addColorStop(0.26, "#1b4a8c"); gr.addColorStop(1, "#1b4a8c"); x.fillStyle = gr; x.fillRect(0, 0, 1080, 1350);
  if (g) { x.drawImage(g.snapshot(1080, 1000), 0, 350); const f = x.createLinearGradient(0, 350, 0, 600); f.addColorStop(0, "#1b4a8c"); f.addColorStop(1, "#1b4a8c00"); x.fillStyle = f; x.fillRect(0, 349, 1080, 251); const d = x.createLinearGradient(0, 1180, 0, 1350); d.addColorStop(0, "#0e2a5c00"); d.addColorStop(1, "#0e2a5cdd"); x.fillStyle = d; x.fillRect(0, 1180, 1080, 170); }
  const F = (w: number, s: number) => (x.font = `${w} ${s}px 'Overpass Variable', sans-serif`), wrapT = (s: string, w: number) => { const L: string[] = []; let l = ""; for (const k of s.split(" ")) { if (x.measureText(l + " " + k).width > w && l) { L.push(l); l = k; } else l = l ? l + " " + k : k; } return [...L, l]; };
  const rtl = isRtl(), X = rtl ? 1008 : 72; x.direction = rtl ? "rtl" : "ltr"; x.textAlign = rtl ? "right" : "left";
  x.fillStyle = "#fff"; let s = 84, L: string[] = []; do { F(750, s); L = wrapT(promise(t), 936); s -= 4; } while (L.length * s * 1.1 > 330 && s > 36); s += 4; L.forEach((l, i) => x.fillText(l, X, 140 + i * s * 1.1)); let y = 140 + L.length * s * 1.1 + 4;
  F(450, 34); x.fillText(tr(t.people === 1 ? "Leaving {date}. About {money} for one." : "Leaving {date}. About {money} for {n}.", { date: fdate(q.arrive[0], { day: "numeric", month: "long", year: "numeric" }), money: money(q.total, t.currency), n: t.people }), X, y);
  x.fillStyle = "#fff"; F(700, 30); x.fillText("Go This Year", X, 1306); const b = await new Promise<Blob | null>(r => c.toBlob(r, "image/png")); if (!b) throw new Error("no picture"); save(`${title(t)}.png`, "image/png", b);
}
