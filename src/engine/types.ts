export type Mode = "flight" | "train" | "bus" | "car" | "ferry";
export interface Place { n: string; cc: string; a: string; lat: number; lon: number; pop: number; tz: string; sea: number }
export interface Stop { id: string; p: Place; nights: number }
export interface Trip {
  id: string; name: string; start: string; people: number; style: 0 | 1 | 2; currency: string; passport: string;
  ret: boolean; car: "own" | "rent"; stops: Stop[]; modes: Record<string, Mode>; over: Record<string, number>; off: Record<string, boolean>;
  budget: number | null; saved: number; went: boolean; updated: number;
}
export interface Country { n: string; ct: string; cur: string; lang: string; pli: number; y?: number; e?: number }
export interface Airport { code: string; n: string; lat: number; lon: number; size: number; cc: string }
export interface GroundRoute { km: number; ferryKm: number; path: [number, number][] }
export interface Line { id: string; cat: Cat; label: string; how: string; lo: number; typ: number; hi: number; fixed?: boolean; off?: boolean }
export type Cat = "travel" | "stay" | "food" | "local" | "fun" | "papers" | "cushion";
export interface Option { mode: Mode; km: number; hours: number; lo: number; typ: number; hi: number; co2: number; path: [number, number][]; note: string; how: string; nights: number; ferryKm: number; from?: Airport; to?: Airport; changes?: number; guess?: boolean }
