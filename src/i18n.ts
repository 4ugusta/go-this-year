/** Every sentence on the site is written in English and looked up here by its English text.
 *  A translation keeps each {name} as it is. Missing ones fall back to English. */
export const LANGS: [string, string][] = [["en", "English"], ["es", "Español"], ["fr", "Français"], ["pt", "Português"], ["de", "Deutsch"], ["it", "Italiano"], ["nl", "Nederlands"], ["ar", "العربية"], ["hi", "हिन्दी"], ["ru", "Русский"], ["ja", "日本語"], ["ko", "한국어"], ["zh", "中文"]];
export const RTL = ["ar"];
let dict: Record<string, string> = {}, cur = "en";
export const lang = () => cur;
/** The locale for dates and numbers. Digits stay Latin everywhere so prices read the same in every language. */
export const loc = () => (cur === "en" ? "en-GB" : cur) + "-u-nu-latn";
export function t(s: string, v?: Record<string, string | number>) { let r = dict[s] || s; if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => k in v ? String(v[k]) : m); return r; }
/** One form for one, another for the rest. Enough for these languages at the counts a trip has. */
export const tn = (n: number, one: string, many: string, v: Record<string, string | number> = {}) => t(n === 1 ? one : many, { n, ...v });
const cache: Record<string, Record<string, string>> = { en: {} };
export async function setLang(l: string) {
  if (!LANGS.some(x => x[0] === l)) l = "en";
  if (!cache[l]) cache[l] = await fetch(`${import.meta.env.BASE_URL}i18n/${l}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  dict = cache[l]; cur = l;
  if (typeof document !== "undefined") { document.documentElement.lang = l; document.documentElement.toggleAttribute("data-rtl", RTL.includes(l)); }
}
export const rtl = () => RTL.includes(cur);
/** The visitor's language: their browser's, when it is set for their country (fr-BE in Belgium) or is the country's own;
 *  else the country's own; else the browser's; else English. */
export function pick(countryLang: string, browser: readonly string[], cc = "") {
  const ok = (x: string) => LANGS.some(l => l[0] === x), base = (x: string) => x.toLowerCase().split("-")[0], country = countryLang.split(",").map(base).filter(Boolean), b = browser.map(base);
  const local = browser.find(x => ok(base(x)) && cc && x.toUpperCase().endsWith("-" + cc));
  return (local && base(local)) ?? b.find(x => ok(x) && country.includes(x)) ?? country.find(ok) ?? b.find(ok) ?? "en";
}
/** A country's name in the reader's language. */
export function country(cc: string, fallback: string) { try { return new Intl.DisplayNames([cur], { type: "region" }).of(cc) || fallback; } catch { return fallback; } }
