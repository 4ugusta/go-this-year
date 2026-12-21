// Lists every English sentence the site looks up, so each translation file can be checked against it.
// Run: node scripts/i18n-keys.mjs  (writes public/i18n/keys.json, and with --check reports gaps in each language)
import fs from "node:fs"; import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), files = [];
const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f) && !f.endsWith("i18n.ts")) files.push(p); } };
walk(path.join(root, "src"));
const keys = new Set(), lit = /"((?:[^"\\]|\\.)*)"|`([^`$]*)`/g;
for (const f of files) {
  const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(/\b(?:tr|t|tn)\(/g)) {
    let i = m.index + m[0].length, depth = 1, brace = 0, start = i;
    for (; i < s.length && depth; i++) { const c = s[i]; if (c === '"' || c === "`") { const q = c; i++; while (i < s.length && s[i] !== q) { if (s[i] === "\\") i++; i++; } continue; } if (c === "(") depth++; else if (c === ")") depth--; else if (c === "{") brace++; else if (c === "}") brace--; }
    // literals at brace depth 0 of this call only
    const body = s.slice(start, i - 1); let b = 0, j = 0;
    while (j < body.length) { const c = body[j]; if (c === "{") b++; else if (c === "}") b--; else if ((c === '"') && b === 0) { let k = j + 1; while (body[k] !== '"') { if (body[k] === "\\") k++; k++; } const v = JSON.parse(body.slice(j, k + 1)); if (/[A-Za-z]/.test(v) && !/^(en|UTC|numeric|short|long|narrow|day)$/.test(v)) keys.add(v); j = k; } j++; }
  }
}
// Sentences kept in tables and looked up by variable
const grab = (file, re) => { const s = fs.readFileSync(path.join(root, file), "utf8"), m = s.match(re); if (!m) throw new Error("table missing in " + file); for (const x of m[1].matchAll(/"([^"]+)"/g)) keys.add(x[1]); };
grab("src/ui/Planner.tsx", /MODE_EN[^=]*=\s*(\{[^}]*\})/); grab("src/ui/Planner.tsx", /STYLES[^=]*=\s*(\[.*\]);/); grab("src/ui/Planner.tsx", /const TABS[^=]*=\s*(\[.*?\]);/);
grab("src/ui/CostPanel.tsx", /NAME_EN[^=]*=\s*(\{[^}]*\})/); grab("src/ui/CostPanel.tsx", /(\[\["rent".*?\]\])/);
grab("src/ui/KnowPanel.tsx", /const r = \((\{.*?\})\s*as Record/); grab("src/ui/KnowPanel.tsx", /const h = (.*?), w =/);
const ideas = fs.readFileSync(path.join(root, "src/ui/Home.tsx"), "utf8"); for (const m of ideas.matchAll(/\{ id: "\w+", t: "([^"]+)"/g)) keys.add(m[1]);
const meth = fs.readFileSync(path.join(root, "src/ui/Method.tsx"), "utf8"); for (const m of meth.matchAll(/\["([^"]+)", "[^"]+", "https/g)) keys.add(m[1]);
for (const v of ["{t} and very wet", "{t} with rain", "{t} and dry", "visa required", "e-visa", "visa on arrival", "visa free", "no admission", "travel authorisation"]) keys.add(v);
for (const k of [...keys]) if (k.includes("{") === false && /^(stop|from|to|flight|train|bus|car|ferry|travel|stay|food|local|fun|papers|cushion|rent|own|route|cost|save|know|eta)$/.test(k)) keys.delete(k);
const list = [...keys].sort(), dir = path.join(root, "public/i18n"); fs.mkdirSync(dir, { recursive: true });
if (process.argv.includes("--check")) {
  let bad = 0;
  for (const f of fs.readdirSync(dir).filter(f => /^[a-z]{2}\.json$/.test(f))) { const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")), miss = list.filter(k => !d[k]), ph = list.filter(k => d[k] && [...k.matchAll(/\{\w+\}|\$\{\w+\}|\$\d+/g)].map(x => x[0]).sort().join() !== [...d[k].matchAll(/\{\w+\}|\$\{\w+\}|\$\d+/g)].map(x => x[0]).sort().join()); console.log(f, "missing", miss.length, "placeholder mismatch", ph.length); if (miss.length || ph.length) { bad++; console.log("  ", [...miss, ...ph].slice(0, 6)); } }
  process.exit(bad ? 1 : 0);
}
fs.writeFileSync(path.join(root, "scripts/i18n-keys.json"), JSON.stringify(list, null, 1)); console.log(list.length, "sentences");
