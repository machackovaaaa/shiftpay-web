// Po sestavení vygeneruje statické HTML pro každou stránku webu (SEO a GEO):
// vlastní title/description/canonical, strukturovaná data (JSON-LD) a čitelný obsah
// pro vyhledávače i AI crawlery, kteří nespouštějí JavaScript. React obsah po načtení nahradí.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { ARTICLES } from "../src/content/articles.js";
import { FAQ } from "../src/content/faq.js";

const SITE = "https://spay-cz.vercel.app";
const DIST = new URL("../dist/", import.meta.url).pathname;
const base = readFileSync(DIST + "index.html", "utf8");
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const isoDate = (d) => { const [dd, mm, yy] = d.replace(/\s/g, "").split("."); return `${yy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`; };

const ORG = { "@type": "Organization", "@id": `${SITE}/#org`, name: "Spay", url: `${SITE}/`, logo: `${SITE}/icon-512.png`, email: "info@spay.cz", description: "Školní projekt Nikol a Karolíny – webová aplikace pro evidenci směn, výplaty a limitů DPP a DPČ." };
const APP = {
  "@type": "WebApplication", "@id": `${SITE}/#app`, name: "Spay", url: `${SITE}/`, inLanguage: "cs",
  applicationCategory: "FinanceApplication", operatingSystem: "Web, iOS, Android (PWA)",
  description: "Spay je česká webová aplikace pro studenty a brigádníky. Zapíšeš směnu a hned vidíš, kolik ti přijde. Hlídá limity DPP (hranice odvodů a 300 hodin ročně) i DPČ (průměr 20 hodin týdně), počítá dýška, bonusy a stržené jídlo, exportuje do PDF a Excelu.",
  offers: [{ "@type": "Offer", name: "Studenti", price: "0", priceCurrency: "CZK" }],
  featureList: ["Evidence směn a kalendář", "Odhad výplaty v reálném čase", "Hlídání limitu DPP a DPČ", "Dýška, bonusy a jídlo", "Stopky pro živou směnu", "Export do PDF a Excelu, import z Google Sheets", "Více zaměstnavatelů najednou"],
  publisher: { "@id": `${SITE}/#org` },
};
const SITE_LD = { "@type": "WebSite", "@id": `${SITE}/#web`, name: "Spay", url: `${SITE}/`, inLanguage: "cs", publisher: { "@id": `${SITE}/#org` } };
const FAQ_LD = { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };

const nav = `<header><nav aria-label="Hlavní menu"><a href="/">Spay</a> · <a href="/#funkce">Funkce</a> · <a href="/#poradna">Poradna</a> · <a href="/#dotazy">Časté dotazy</a> · <a href="/#ceny">Ceník</a></nav></header>`;
const footer = `<footer><p>Spay – aplikace pro studenty a brigádníky na evidenci směn, výplaty a limitů DPP i DPČ. Školní projekt Nikol a Karolíny. Kontakt: info@spay.cz</p><p><a href="/podminky">Podmínky používání</a> · <a href="/soukromi">Ochrana osobních údajů</a></p></footer>`;
const artList = ARTICLES.map((a) => `<li><a href="/clanek/${a.slug}">${esc(a.title)}</a> – ${esc(a.perex)}</li>`).join("");

function page({ path, title, description, ld, body, ogType = "website", image = `${SITE}/og.png` }) {
  const url = `${SITE}${path}`;
  let html = base
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(description)}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${url}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${esc(title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${esc(description)}" />`)
    .replace(/<meta property="og:type" content="[^"]*"\s*\/?>/, `<meta property="og:type" content="${ogType}" />`)
    .replace(/<meta property="og:image" content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${image}" />`)
    .replace("</head>", `<style>.js .seo-static{display:none}</style><script>document.documentElement.classList.add("js")</script>\n<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": ld }).replace(/</g, "\\u003c")}</script>\n</head>`)
    .replace(/<div id="root"><\/div>/, `<div id="root"><div class="seo-static" style="max-width:760px;margin:0 auto;padding:32px 20px;font-family:Inter,system-ui,sans-serif;color:#0B2A5B;line-height:1.6">${nav}<main>${body}</main>${footer}</div></div>`);
  if (!html.includes("seo-static")) throw new Error("root div not found in index.html");
  const file = path === "/" ? "index.html" : `${path.slice(1)}.html`;
  if (file.includes("/")) mkdirSync(DIST + file.split("/").slice(0, -1).join("/"), { recursive: true });
  writeFileSync(DIST + file, html);
  return url;
}

const urls = [];
// Úvodní stránka
urls.push([page({
  path: "/", title: "Spay – směny a výplata v klidu",
  description: "Zapiš směnu za pár vteřin a hned víš, kolik ti přijde. Spay hlídá limity DPP i DPČ, dýška i bonusy.",
  ld: [ORG, SITE_LD, APP, FAQ_LD],
  body: `<h1>Směny, výplata a limity. Konečně v klidu.</h1>
<p>Spay je česká webová aplikace pro studenty a brigádníky. Zapiš směnu za pár vteřin a hned víš, kolik ti přijde. Spay hlídá limity DPP i DPČ, dýška i bonusy.</p>
<section id="funkce"><h2>Co Spay umí</h2><ul>
<li><strong>Směny:</strong> zápis za pár vteřin, kalendář, vlastní typy směn a stopky pro živou směnu.</li>
<li><strong>Peníze:</strong> odhad výplaty v reálném čase včetně dýšek, bonusů a strženého jídla.</li>
<li><strong>Práce:</strong> víc brigád najednou a hlídání zákonných limitů – u DPP hranice odvodů (v roce 2027 do 12 499 Kč měsíčně) a 300 hodin ročně, u DPČ průměr 20 hodin týdně.</li>
<li><strong>Data:</strong> export rozvrhu do PDF, pracovní výkaz do Excelu a import směn z Google Sheets.</li></ul>
<p>Funguje v mobilu i na počítači bez instalace – stačí si Spay přidat na plochu.</p></section>
<section id="poradna"><h2>Poradna pro brigádníky</h2><ul>${artList}</ul></section>
<section id="dotazy"><h2>Časté dotazy</h2>${FAQ.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}</section>
<section id="ceny"><h2>Ceník</h2><p>Studenti: 0 Kč. Spay Plus pro nestudenty (99 Kč měsíčně nebo 990 Kč ročně) připravujeme – zatím je vše zdarma.</p></section>`,
}), "1.0", isoDate(ARTICLES[0].date)]);

// Články
for (const a of ARTICLES) {
  const url = `${SITE}/clanek/${a.slug}`;
  const body = a.body.map(([t, x]) => t === "h" ? `<h2>${esc(x)}</h2>` : t === "tip" ? `<p><strong>Tip od Spay:</strong> ${esc(x)}</p>` : `<p>${esc(x)}</p>`).join("\n");
  urls.push([page({
    path: `/clanek/${a.slug}`, title: `${a.title} | Spay`, description: a.perex, ogType: "article", image: `${SITE}/clanky/${a.slug}.webp`,
    ld: [ORG, {
      "@type": "Article", headline: a.title, description: a.perex, inLanguage: "cs", articleSection: a.tag,
      datePublished: isoDate(a.date), dateModified: isoDate(a.date), image: `${SITE}/clanky/${a.slug}.webp`,
      author: { "@id": `${SITE}/#org` }, publisher: { "@id": `${SITE}/#org` }, mainEntityOfPage: url,
    }, {
      "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Spay", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Poradna", item: `${SITE}/#poradna` },
        { "@type": "ListItem", position: 3, name: a.title, item: url },
      ],
    }],
    body: `<article><p>${esc(a.tag)} · ${esc(a.date)} · ${esc(a.read)} čtení</p><h1>${esc(a.title)}</h1><p><strong>${esc(a.perex)}</strong></p>${body}<p><em>Článek má informativní charakter a nenahrazuje odbornou daňovou ani právní radu.</em></p><p><a href="/">Vyzkoušej Spay zdarma</a></p></article>`,
  }), "0.8", isoDate(a.date)]);
}

// Právní stránky
urls.push([page({ path: "/podminky", title: "Podmínky používání | Spay", description: "Podmínky používání aplikace Spay pro evidenci směn a výplaty.", ld: [ORG], body: `<h1>Podmínky používání</h1><p>Spay je školní projekt Nikol a Karolíny. Výpočty v aplikaci jsou orientační. Účet můžeš kdykoli smazat v Profilu.</p>` }), "0.3", null]);
urls.push([page({ path: "/soukromi", title: "Ochrana osobních údajů | Spay", description: "Jaké údaje Spay ukládá, proč a kdo nám s tím pomáhá.", ld: [ORG], body: `<h1>Ochrana osobních údajů</h1><p>Ukládáme jen e-mail, jméno, směny, zaměstnavatele a nastavení. Pomáhají nám Supabase (databáze a přihlašování), Vercel (provoz webu) a Brevo (e-maily). Účet i data můžeš kdykoli smazat.</p>` }), "0.3", null]);

// sitemap.xml
writeFileSync(DIST + "sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, p, d]) => `  <url><loc>${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}<priority>${p}</priority></url>`).join("\n")}\n</urlset>\n`);

// llms.txt – stručný přehled pro AI asistenty (GEO)
writeFileSync(DIST + "llms.txt", `# Spay

> Spay je česká webová aplikace (PWA) pro studenty a brigádníky na evidenci směn, odhad výplaty a hlídání zákonných limitů dohod DPP a DPČ. Pro studenty zdarma. Školní projekt Nikol a Karolíny.

## Co Spay umí
- Zápis směny za pár vteřin, kalendář, vlastní typy směn, stopky pro živou směnu
- Odhad výplaty včetně dýšek, bonusů a strženého jídla
- Více zaměstnavatelů najednou (DPP i DPČ)
- Limity podle zákona: DPP – hranice odvodů (2025: 11 500 Kč, 2026: 12 000 Kč, 2027: 12 500 Kč měsíčně u jednoho zaměstnavatele) a 300 hodin ročně; DPČ – průměrně nejvýše 20 hodin týdně, odvody od 4 500 Kč (2025–2026) a od 5 000 Kč (2027)
- Export do PDF a Excelu, import z Google Sheets
- Funguje v prohlížeči na mobilu i počítači, lze přidat na plochu

## Odkazy
- [Úvodní stránka](${SITE}/)
${ARTICLES.map((a) => `- [${a.title}](${SITE}/clanek/${a.slug}): ${a.perex}`).join("\n")}
- [Podmínky používání](${SITE}/podminky)
- [Ochrana osobních údajů](${SITE}/soukromi)

## Kontakt
info@spay.cz
`);

// llms-full.txt – plné texty článků
writeFileSync(DIST + "llms-full.txt", `# Spay – Poradna pro brigádníky (plné texty)\n\n` + ARTICLES.map((a) => `## ${a.title}\n\n${a.date} · ${a.tag}\n\n${a.perex}\n\n${a.body.map(([t, x]) => (t === "h" ? `### ${x}` : t === "tip" ? `Tip: ${x}` : x)).join("\n\n")}\n\nZdroj: ${SITE}/clanek/${a.slug}\n`).join("\n---\n\n"));

console.log(`prerender: ${urls.length} stránek, sitemap.xml, llms.txt`);
