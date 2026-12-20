import { useEffect, useState } from "react";
/**
 * A number that rolls like an odometer: each digit slides to its new value on its own,
 * the rightmost first. Digits are keyed from the right so a change in magnitude keeps
 * the units column in place. Reduced motion swaps the digits without the slide.
 */
export function Roll({ text, className = "" }: { text: string; className?: string }) {
  const [on, setOn] = useState(false), ch = [...text];
  useEffect(() => { const r = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(r); }, []);
  return <span className={"roll " + className}>
    <span className="roll-sr">{text}</span>
    <span aria-hidden className="roll-in">{ch.map((c, i) => { const k = ch.length - 1 - i; return /\d/.test(c)
      ? <span className="rd" key={"d" + k} style={{ "--d": on ? +c : 0, "--i": k } as React.CSSProperties}><span>{"0123456789".split("").map(n => <span key={n}>{n}</span>)}</span><span className="rw">0</span></span>
      : <span className="rc" key={"c" + k + c}>{c}</span>; })}</span>
  </span>;
}
