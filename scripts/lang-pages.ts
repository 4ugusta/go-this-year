import fs from "node:fs"; import path from "node:path"; import type { Plugin } from "vite";
import { LANGS as NAMES } from "../src/i18n";
// One static page per language (gothisyear.com/es/ and so on) so search engines can find the site in each language.
// Each is the built English page with its search text swapped for scripts/seo/<lang>.json, its own address,
// and hreflang links between all of them. The app reads the language from the address (src/ui/store.ts).
const SITE = "https://gothisyear.com/", LANGS = ["es", "fr", "pt", "de", "it", "nl", "ar", "hi", "ru", "ja", "ko", "zh"];
const url = (l: string) => l === "en" ? SITE : `${SITE}${l}/`;
export const langPages = (): Plugin => ({
  name: "lang-pages", apply: "build",
  closeBundle() {
    const dist = path.resolve("dist"), seo = (l: string) => JSON.parse(fs.readFileSync(path.resolve("scripts/seo", l + ".json"), "utf8")), en = seo("en"), built = fs.readFileSync(path.join(dist, "index.html"), "utf8");
    const alt = ["en", ...LANGS].map(l => `<link rel="alternate" hreflang="${l}" href="${url(l)}">`).join("") + `<link rel="alternate" hreflang="x-default" href="${SITE}">`;
    // Plain links between the language pages: the picker in the app is a menu, which a crawler cannot follow.
    const nav = `<p>${NAMES.map(([l, n]) => `<a href="${url(l)}" hreflang="${l}" lang="${l}">${n}</a>`).join(", ")}</p>\n<noscript>`;
    const sub = (s: string, a: string, b: string) => { if (!s.includes(a)) throw new Error("lang-pages: text not found in the built page: " + a.slice(0, 60)); return s.split(a).join(b); };
    const html = sub(built, "<noscript>", nav);
    fs.writeFileSync(path.join(dist, "index.html"), sub(html, "</head>", alt + "</head>"));
    for (const l of LANGS) {
      const t = seo(l); let h = html;
      for (const k of Object.keys(en)) { if (!t[k]) throw new Error(`lang-pages: ${l}.json has no ${k}`); if (/"/.test(t[k])) throw new Error(`lang-pages: ${l}.${k} has a double quote`); }
      h = sub(h, `<title>${en.title}</title>`, `<title>${t.title}</title>`);
      for (const k of ["description", "ogTitle", "ogDescription", "twDescription"]) h = sub(h, `content="${en[k]}"`, `content="${t[k]}"`);
      h = sub(h, `"description":"${en.appDescription}"`, `"description":"${t.appDescription}","inLanguage":"${l}"`);
      for (let i = 1; en["q" + i]; i++) { h = sub(h, `"name":"${en["q" + i]}"`, `"name":"${t["q" + i]}"`); h = sub(h, `"text":"${en["a" + i]}"`, `"text":"${t["a" + i]}"`); }
      h = sub(h, `<h1>${en.h1}</h1>`, `<h1>${t.h1}</h1>`);
      for (const k of ["p1", "p2", "p3", "noscript"]) h = sub(h, `<p>${en[k]}</p>`, `<p>${t[k]}</p>`);
      for (const k of ["h2a", "h2b"]) h = sub(h, `<h2>${en[k]}</h2>`, `<h2>${t[k]}</h2>`);
      h = sub(h, '<html lang="en">', `<html lang="${l}">`);
      if (l === "ar") h = sub(h, '<div id="root"><main style="', '<div id="root"><main dir="rtl" style="');
      h = sub(h, `<link rel="canonical" href="${SITE}">`, `<link rel="canonical" href="${url(l)}">`);
      h = sub(h, `<meta property="og:url" content="${SITE}">`, `<meta property="og:url" content="${url(l)}">`);
      h = sub(h, `"url":"${SITE}"`, `"url":"${url(l)}"`);
      h = sub(h, '<meta charset="utf-8">', '<meta charset="utf-8"><base href="/">');
      h = sub(h, "</head>", alt + "</head>");
      fs.mkdirSync(path.join(dist, l), { recursive: true }); fs.writeFileSync(path.join(dist, l, "index.html"), h);
    }
    const links = ["en", ...LANGS].map(l => `<xhtml:link rel="alternate" hreflang="${l}" href="${url(l)}"/>`).join("") + `<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}"/>`;
    fs.writeFileSync(path.join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${["en", ...LANGS].map(l => `<url><loc>${url(l)}</loc>${links}<changefreq>weekly</changefreq></url>`).join("")}<url><loc>${SITE}privacy.html</loc><changefreq>yearly</changefreq></url></urlset>\n`);
  },
});
