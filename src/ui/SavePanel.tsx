import { useState } from "react";
import { CalendarPlus, Check, Download } from "lucide-react";
import type { Quote } from "../engine/cost"; import { parseDate } from "../engine/cost"; import type { Trip } from "../engine/types";
import { globe } from "./App"; import { Jar, Suitcase } from "./art"; import { Roll } from "./Roll"; import { Money } from "./CostPanel";
import { card, csv, ics, save } from "./files";
import { edit, fdate, money, title, toast, usd } from "./store";
export const promise = (t: Trip) => { const n = [...new Set(t.stops.slice(1).map(s => s.p.n))], y = t.start.slice(0, 4), l = n.length > 4 ? [...n.slice(0, 3), `${n.length - 3} more places`] : n; return `In ${y} I will go to ${l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0]}.`; };
export function SavePanel({ t, q }: { t: Trip; q: Quote }) {
  const [busy, setBusy] = useState(false), m = (v: number) => money(v, t.currency), left = Math.max(0, q.total - t.saved), now = new Date(), go = parseDate(t.start), days = Math.ceil((+go - +now) / 864e5), months = Math.max(1, (go.getUTCFullYear() - now.getFullYear()) * 12 + go.getUTCMonth() - now.getMonth()), each = left / months, f = Math.min(1, t.saved / (q.total || 1));
  if (t.stops.length < 2) return <div className="empty"><Suitcase /><h2>Add a second place first</h2><p>Then we can work out what to set aside.</p></div>;
  const bars = Array.from({ length: Math.min(months, 18) }, (_, i) => { const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() + i, 1)); return { n: fdate(d, { month: "short" }), y: d.getUTCMonth() === 0 || i === 0 ? d.getUTCFullYear() : "", v: Math.min(1, (t.saved + each * (i + 1)) / q.total) }; });
  return <>
    <blockquote className="vow">{promise(t)}</blockquote>
    {t.went ? <div className="total"><strong>You went.</strong><p className="sub">This one is off the list.</p></div> : days < 0 ? <div className="total"><strong>That date has passed.</strong><p className="sub">Tick it off below, or pick a new date on the route.</p></div> : left <= 0 ? <div className="total"><strong>Paid for.</strong><p className="sub">You have the whole {m(q.total)}. {days} days to go.</p></div> :
      <div className="total jarrow"><Jar f={f} /><div><p>Put aside each month</p><strong><Roll text={m(each)} /></strong><p className="sub">For {months} month{months > 1 ? "s" : ""}, which is {m(left / Math.max(1, days / 7))} a week. You leave in {days} days.</p></div></div>}
    <div className="field"><label htmlFor="sv">Put aside so far ({t.currency})</label><Money id="sv" value={t.saved || null} rate={usd(t)} placeholder="0" onChange={v => edit(() => ({ saved: v ?? 0 }))} /></div>
    <div data-private className="prog" role="progressbar" aria-valuenow={Math.round(f * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Put aside"><i style={{ width: `${f * 100}%` }} /></div><p data-private className="pl"><span>{m(Math.min(t.saved, q.total))} of {m(q.total)}</span><span>{Math.round(f * 100)}%</span></p>
    {!t.went && left > 0 && days > 0 && bars.length > 1 && <div className="bars" aria-label="Total put aside by the end of each month, if you keep to it">{bars.map((b, i) => <div key={i}><span><i style={{ height: `${b.v * 100}%` }} /></span><small>{b.n}</small><small>{b.y}</small></div>)}</div>}
    <div className="acts"><button className="btn pri" disabled={busy} onClick={async () => { setBusy(true); try { await card(t, q, globe); } catch { toast("The picture could not be made in this browser."); } setBusy(false); }}><Download />Download the resolution as a picture</button>
      <button className="btn" onClick={() => save(`${title(t)}.ics`, "text/calendar", ics(t, q, left > 0 ? m(each) : "", months))}><CalendarPlus />Add dates and monthly reminders to my calendar</button>
      <div className="pair"><button className="btn sm" onClick={() => save(`${title(t)}.csv`, "text/csv", csv(t, q))}>Costs as a spreadsheet</button><button className="btn sm" onClick={() => save(`${title(t)}.json`, "application/json", JSON.stringify(t, null, 1))}>Trip as a backup file</button></div></div>
    <button className="btn went" aria-pressed={t.went} onClick={() => { edit(x => ({ went: !x.went })); if (!t.went) globe?.celebrate(t.stops[t.stops.length - 1].p); }}><span>{t.went && <Check />}</span>{t.went ? "I went" : "Tick it off when you have been"}</button>
  </>;
}
