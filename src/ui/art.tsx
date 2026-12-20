/**
 * Illustrations, one style: flat fills from the atlas palette, a 2px ink line with
 * round joins, one highlight shape. Colours are CSS variables (--a-*) so the night
 * theme can tone them down without redrawing.
 */
import type { CSSProperties, JSX, ReactNode } from "react";
import type { Cat, Mode } from "../engine/types";

const S = { fill: "none", stroke: "var(--a-ink)", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const F = (c: string) => ({ ...S, fill: `var(--a-${c})` });
const Svg = ({ vb, children, cls, label, style }: { vb: string; children: ReactNode; cls?: string; label?: string; style?: CSSProperties }) =>
  <svg viewBox={vb} className={"art " + (cls ?? "")} style={style} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>{children}</svg>;

/* Vehicles, side view, facing right. viewBox 96 x 48. */
const Plane = () => <Svg vb="0 0 96 48" cls="veh">
  <path {...F("coral")} d="M13 23 9 7h8l11 15z" />
  <path {...F("paper")} d="M9 30c0-5 6-8 14-8h51c8 0 14 3 17 7-2 3-7 5-13 5H18c-6 0-9-1-9-4z" />
  <path d="M12 30h76" stroke="var(--a-sun)" strokeWidth="3" strokeLinecap="round" />
  {[30, 36, 42, 48, 54, 60, 66].map(x => <circle key={x} cx={x} cy={26.5} r={1.6} fill="var(--a-navy)" />)}
  <path {...F("navy")} d="M80 23.5c4 1 7 3 8.6 5.5H80z" />
  <path {...F("navy")} d="M40 31h18L44 44h-8z" />
</Svg>;
const Train = () => <Svg vb="0 0 96 48" cls="veh">
  <path d="M2 43h92" {...S} />
  <path {...F("paper")} d="M6 12h62c13 0 22 10 24 21v3H6z" />
  <rect x="11" y="17" width="54" height="9" rx="2" fill="var(--a-sea)" />
  <path fill="var(--a-sea)" d="M72 17h6c5 2 8 5 9.5 9H72z" />
  <path d="M33 17v9M49 17v9" stroke="var(--a-paper)" strokeWidth="2" />
  <rect x="6" y="29" width="86" height="3" fill="var(--a-coral)" />
  {[18, 30, 62, 74].map(x => <circle key={x} cx={x} cy={38.5} r={4} {...F("navy")} />)}
</Svg>;
const Coach = () => <Svg vb="0 0 96 48" cls="veh">
  <path d="M2 43h92" {...S} strokeDasharray="6 5" />
  <path {...F("sun")} d="M8 10h70c6 0 10 4 11 10l2 15c0 2-1 3-3 3H8c-2 0-3-1-3-3V13c0-2 1-3 3-3z" />
  {[12, 27, 42, 57].map(x => <rect key={x} x={x} y={15} width={12} height={10} rx={2} fill="var(--a-sky)" stroke="var(--a-ink)" strokeWidth="1.5" />)}
  <path fill="var(--a-sky)" stroke="var(--a-ink)" strokeWidth="1.5" d="M73 15h5c3 0 5 2 6 5l1 6H73z" />
  <rect x="5" y="29" width="86" height="3" fill="var(--a-coral)" />
  {[22, 74].map(x => <g key={x}><circle cx={x} cy={38} r={5.5} {...F("navy")} /><circle cx={x} cy={38} r={2} fill="var(--a-paper)" /></g>)}
</Svg>;
const Car = () => <Svg vb="0 0 96 48" cls="veh">
  <path d="M2 43h92" {...S} strokeDasharray="6 5" />
  <path {...F("coral")} d="M10 36v-8c0-3 2-5 5-5l12-1 10-9c2-2 4-3 7-3h17c3 0 5 1 7 3l9 9 7 1c3 0 5 3 5 6v7z" />
  <path fill="var(--a-sky)" stroke="var(--a-ink)" strokeWidth="1.5" d="M33 22l8-7c1-1 2-1 3-1h8v8zM56 14h6c2 0 3 0 4 1l7 7H56z" />
  <path d="M10 29h80" stroke="var(--a-paper)" strokeWidth="2" opacity=".7" />
  {[26, 70].map(x => <g key={x}><circle cx={x} cy={37} r={6} {...F("navy")} /><circle cx={x} cy={37} r={2.2} fill="var(--a-paper)" /></g>)}
</Svg>;
const Ferry = () => <Svg vb="0 0 96 48" cls="veh">
  <path {...F("coral")} d="M58 6h8v10h-8z" />
  <path {...F("paper")} d="M24 16h50v14H24z" />
  {[29, 37, 45, 53, 61].map(x => <rect key={x} x={x} y={20} width={5} height={5} rx={1} fill="var(--a-navy)" />)}
  <path {...F("navy")} d="M6 30h86l-8 11H15z" />
  <path d="M8 34h82" stroke="var(--a-paper)" strokeWidth="2" />
  <path d="M2 45c4 0 4-2 8-2s4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2" {...S} stroke="var(--a-sea)" />
</Svg>;
export const VEH: Record<Mode, () => JSX.Element> = { flight: Plane, train: Train, bus: Coach, car: Car, ferry: Ferry };

/* Spots for each cost, viewBox 64 x 64, drawn on a sticker disc. */
const Disc = ({ c }: { c: string }) => <circle cx="32" cy="32" r="29" fill={`var(--a-${c})`} opacity=".55" />;
const Ticket = () => <Svg vb="0 0 64 64"><Disc c="sky" />
  <g transform="rotate(-14 32 32)"><path {...F("paper")} d="M12 22h40v6a4 4 0 0 0 0 8v6H12v-6a4 4 0 0 0 0-8z" /><path d="M40 23v18" {...S} strokeDasharray="2 3" /><path {...F("coral")} d="M18 30h10l4 2-4 2H18z" /><path d="M18 38h14" {...S} strokeWidth="1.5" /></g></Svg>;
const Bed = () => <Svg vb="0 0 64 64"><Disc c="sage" />
  <path {...F("navy")} d="M44 12a7 7 0 1 0 6 9 6 6 0 0 1-6-9z" />
  <path {...S} d="M10 46V24M54 46V36" />
  <path {...F("paper")} d="M10 36h44v6H10z" />
  <rect x="13" y="29" width="13" height="7" rx="3" {...F("paper")} />
  <path {...F("sea")} d="M26 30h24c2 0 4 2 4 4v2H26z" />
</Svg>;
const Bowl = () => <Svg vb="0 0 64 64"><Disc c="ochre" />
  <path {...S} d="M22 12c-3 4 3 6 0 10M32 10c-3 4 3 6 0 10M42 12c-3 4 3 6 0 10" stroke="var(--a-ink)" opacity=".6" />
  <path {...S} d="M38 22 54 14M40 25l16-6" />
  <path {...F("coral")} d="M10 30h44c0 12-9 20-22 20S10 42 10 30z" />
  <path d="M15 36h34" stroke="var(--a-paper)" strokeWidth="2" strokeLinecap="round" />
  <path {...F("paper")} d="M24 50h16v3H24z" />
</Svg>;
const Tram = () => <Svg vb="0 0 64 64"><Disc c="green" />
  <path {...S} d="M24 8h16M32 8v6" />
  <rect x="17" y="14" width="30" height="34" rx="6" {...F("sun")} />
  <rect x="21" y="19" width="22" height="12" rx="2" fill="var(--a-sky)" stroke="var(--a-ink)" strokeWidth="1.5" />
  <circle cx="24" cy="40" r="2.5" fill="var(--a-paper)" stroke="var(--a-ink)" strokeWidth="1.5" /><circle cx="40" cy="40" r="2.5" fill="var(--a-paper)" stroke="var(--a-ink)" strokeWidth="1.5" />
  <path {...S} d="M20 48l-4 7M44 48l4 7M12 55h40" />
</Svg>;
const Camera = () => <Svg vb="0 0 64 64"><Disc c="sun" />
  <path {...F("navy")} d="M22 18h20l3 5H19z" />
  <rect x="10" y="22" width="44" height="28" rx="5" {...F("paper")} />
  <circle cx="32" cy="36" r="10" {...F("sea")} /><circle cx="32" cy="36" r="4.5" fill="var(--a-navy)" />
  <circle cx="35" cy="33" r="1.6" fill="var(--a-paper)" />
  <rect x="44" y="26" width="6" height="3" rx="1" fill="var(--a-coral)" />
</Svg>;
const Passport = () => <Svg vb="0 0 64 64"><Disc c="clay" />
  <g transform="rotate(8 32 32)"><rect x="17" y="10" width="30" height="42" rx="3" {...F("navy")} />
    <circle cx="32" cy="27" r="7.5" fill="none" stroke="var(--a-sun)" strokeWidth="2" /><path d="M24.5 27h15M32 19.5c-3 4-3 11 0 15M32 19.5c3 4 3 11 0 15" fill="none" stroke="var(--a-sun)" strokeWidth="1.5" />
    <path d="M24 42h16" stroke="var(--a-sun)" strokeWidth="2" strokeLinecap="round" /></g>
</Svg>;
const Umbrella = () => <Svg vb="0 0 64 64"><Disc c="sky" />
  <path {...F("coral")} d="M10 32a22 20 0 0 1 44 0c-3-3-7-3-11 0-3-3-8-3-11 0-3-3-8-3-11 0-4-3-8-3-11 0z" />
  <path {...S} d="M21 32c1-10 5-16 11-18M43 32c-1-10-5-16-11-18" opacity=".55" />
  <path {...S} d="M32 32v16c0 4 6 4 6 0" />
</Svg>;
export const CAT_ART: Record<Cat, () => JSX.Element> = { travel: Ticket, stay: Bed, food: Bowl, local: Tram, fun: Camera, papers: Passport, cushion: Umbrella };

/* Postcards for the example trips, viewBox 220 x 140. */
const Sky = ({ a, b }: { a: string; b: string }) => <><rect width="220" height="140" fill={`var(--a-${a})`} /><rect y="70" width="220" height="70" fill={`var(--a-${b})`} /></>;
const Japan = () => <Svg vb="0 0 220 140" cls="card-art">
  <Sky a="sky" b="sea" />
  <circle cx="150" cy="42" r="20" fill="var(--a-coral)" />
  <path {...F("paper")} d="M28 92 82 34c4-4 8-4 12 0l56 58z" />
  <path {...F("navy")} d="M28 92 70 47c6 6 9 3 13-1s7 2 12 1l55 45z" />
  <path d="M0 104c18 0 18-4 36-4s18 4 36 4 18-4 36-4 18 4 36 4 18-4 36-4 18 4 40 4" {...S} stroke="var(--a-paper)" opacity=".8" />
  <path d="M0 118c18 0 18-4 36-4s18 4 36 4 18-4 36-4 18 4 36 4 18-4 36-4 18 4 40 4" {...S} stroke="var(--a-paper)" opacity=".5" />
  <g transform="translate(150 66)"><path {...F("coral")} d="M-28 6c18-5 38-5 56 0v6c-18-4-38-4-56 0z" /><path {...F("coral")} d="M-22 14h44v5h-44z" /><path {...F("coral")} d="M-17 12h7v58h-7zM10 12h7v58h-7z" /></g>
</Svg>;
const Europe = () => <Svg vb="0 0 220 140" cls="card-art">
  <Sky a="sky" b="sage" />
  <path {...F("paper")} d="M60 80 92 38l18 22 14-16 36 36z" />
  <path {...F("clay")} d="M60 80 85 48l9 10 6-6 10 8 14-16 36 36z" opacity=".85" />
  <path {...F("green")} d="M0 96c40-14 80-14 120-6s70 6 100 0v50H0z" />
  <g transform="translate(36 22)"><path {...F("navy")} d="M14 0h4l6 50 10 44h-9l-9-26-9 26H-2L8 50z" /><path d="M5 52h22M2 70h28" {...S} stroke="var(--a-paper)" /></g>
  <g transform="translate(140 84)"><path {...F("ochre")} d="M0 34V14C0 6 18 0 36 0s36 6 36 14v20z" />{[8, 22, 36, 50].map(x => <path key={x} {...F("clay")} d={`M${x} 34V22a5 5 0 0 1 10 0v12z`} />)}{[12, 26, 40, 54].map(x => <path key={x} {...F("clay")} d={`M${x} 13a3 3 0 0 1 6 0v4h-6z`} />)}</g>
</Svg>;
const India = () => <Svg vb="0 0 220 140" cls="card-art">
  <rect width="220" height="140" fill="var(--a-sun)" opacity=".55" />
  <circle cx="58" cy="44" r="22" fill="var(--a-coral)" />
  <path {...F("clay")} d="M90 78V48h10v-8h8v8h18v-10c0-6 10-6 10 0v10h16v-8h8v8h10v30z" />
  <path {...F("coral")} d="M126 38c0-8 10-8 10 0z" />
  {[100, 116, 150, 164].map(x => <rect key={x} x={x} y={58} width={6} height={9} rx={3} fill="var(--a-navy)" />)}
  <path {...F("ochre")} d="M0 90c40-16 90-16 130-2s60 10 90 0v52H0z" />
  <path {...F("clay")} d="M0 112c50-12 110-10 150 0s50 6 70 2v26H0z" opacity=".7" />
  <g transform="translate(150 84)" {...S} fill="var(--a-navy)"><path d="M6 20c0-8 6-14 14-12 3-6 10-6 13 0 4-2 8 0 8 4v8c3-2 6-6 6-10l4-4v8c0 6-4 10-8 12v12h-3V28h-20v10h-3V26c-6 0-11-2-11-6z" /></g>
</Svg>;
export const POSTCARD = [Japan, Europe, India];

/* Savings jar. f is 0..1. */
export function Jar({ f }: { f: number }) {
  const y = 132 - Math.max(0, Math.min(1, f)) * 92;
  return <Svg vb="0 0 140 150" cls="jar">
    <defs><clipPath id="jarIn"><path d="M30 44c0-6 6-10 10-10h60c4 0 10 4 10 10v78c0 9-7 16-16 16H46c-9 0-16-7-16-16z" /></clipPath></defs>
    <path d="M30 44c0-6 6-10 10-10h60c4 0 10 4 10 10v78c0 9-7 16-16 16H46c-9 0-16-7-16-16z" fill="var(--a-sky)" opacity=".45" />
    <g clipPath="url(#jarIn)"><g className="jar-fill" style={{ transform: `translateY(${y}px)` }}>
      <path d="M20 4c10-4 20 4 30 0s20-4 30 0 20 4 30 0 20-4 30 0V130H20z" fill="var(--a-sun)" />
      {[[48, 26], [70, 18], [92, 30], [58, 48], [84, 52], [44, 70], [72, 76], [96, 72]].map(([cx, cy], i) => <ellipse key={i} cx={cx} cy={cy} rx="9" ry="4" fill="var(--a-ochre)" stroke="var(--a-ink)" strokeWidth="1.5" />)}
    </g></g>
    <path d="M30 44c0-6 6-10 10-10h60c4 0 10 4 10 10v78c0 9-7 16-16 16H46c-9 0-16-7-16-16z" {...S} />
    <rect x="36" y="16" width="68" height="18" rx="4" {...F("coral")} />
    <path d="M60 25h20" {...S} stroke="var(--a-paper)" strokeWidth="3" />
    <path d="M38 52v50" stroke="var(--a-paper)" strokeWidth="4" strokeLinecap="round" opacity=".8" />
  </Svg>;
}

/* An open suitcase for empty states. */
export const Suitcase = () => <Svg vb="0 0 120 100" cls="empty-art">
  <path {...S} d="M46 26v-8c0-3 2-5 5-5h18c3 0 5 2 5 5v8" />
  <rect x="14" y="26" width="92" height="62" rx="8" {...F("coral")} />
  <path d="M14 48h92" {...S} />
  <rect x="26" y="56" width="22" height="14" rx="3" {...F("sun")} transform="rotate(-8 37 63)" />
  <circle cx="80" cy="66" r="9" {...F("sky")} />
  <path d="M74 66h12M80 60c-2 3-2 9 0 12M80 60c2 3 2 9 0 12" {...S} strokeWidth="1.2" />
  <path {...F("navy")} d="M54 44h12v8H54z" />
</Svg>;

/* Weather glyphs for the know panel, viewBox 32 x 32. */
export const Sky32 = ({ c, r }: { c: number; r: number }) => {
  const wet = r > 110, sun = c > 12 && r < 160;
  return <Svg vb="0 0 32 32" cls="wx">
    {sun && <circle cx={wet ? 12 : 16} cy={wet ? 11 : 16} r={wet ? 6 : 7} fill="var(--a-sun)" stroke="var(--a-ink)" strokeWidth="1.5" />}
    {(wet || !sun) && <path d="M8 22a5 5 0 0 1 1-10 7 7 0 0 1 13-1 5 5 0 0 1 2 11z" fill={c <= 0 ? "var(--a-paper)" : "var(--a-sky)"} stroke="var(--a-ink)" strokeWidth="1.5" strokeLinejoin="round" />}
    {wet && <path d="M11 25l-1 3M17 25l-1 3M23 25l-1 3" stroke="var(--a-sea)" strokeWidth="2" strokeLinecap="round" />}
  </Svg>;
};
