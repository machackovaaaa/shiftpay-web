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

const nav = `<header><nav aria-label="Hlavní menu"><a href="/">Spay</a> · <a href="/funkce">Funkce</a> · <a href="/kalkulacka">Kalkulačka DPP/DPČ</a> · <a href="/poradna">Poradna</a> · <a href="/cenik">Ceník</a> · <a href="/o-nas">O nás</a> · <a href="/kontakt">Kontakt</a></nav></header>`;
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


// Podstránky
const crumb = (name, path) => ({ "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Spay", item: `${SITE}/` }, { "@type": "ListItem", position: 2, name, item: `${SITE}${path}` }] });
const SUB = [
  { path: "/funkce", name: "Funkce", title: "Funkce aplikace Spay – směny, výplata a limity DPP", description: "Odhad výplaty, zápis směn, stopky, hlídání limitů DPP a DPČ, víc brigád najednou a export do PDF a Excelu.", type: "WebPage",
    body: `<h1>Všechno k brigádě na jednom místě</h1><h2>Přehled výplaty</h2><p>Spay sečte odpracované i naplánované směny a ukáže odhad výplaty do konce měsíce – včetně dýšek, bonusů a strženého jídla.</p><h2>Směny a kalendář</h2><p>Zápis směny za pár vteřin, kalendář celého měsíce, sdílení rozvrhu jako obrázek nebo PDF.</p><h2>Stopky</h2><p>Spusť směnu jedním klepnutím, Spay počítá čas i výdělek naživo a po skončení směnu zapíše.</p><h2>Limity podle zákona</h2><p>U DPP hranice odvodů (2027: do 12 499 Kč měsíčně) a 300 hodin ročně, u DPČ průměr nejvýše 20 hodin týdně.</p><h2>Víc brigád najednou</h2><p>Každý zaměstnavatel má vlastní sazbu, typ smlouvy, barvu a ikonu.</p><h2>Export a import</h2><p>Pracovní výkaz do Excelu, rozvrh do PDF, import směn z Google Sheets nebo Excelu.</p>` },
  { path: "/kalkulacka", name: "Kalkulačka DPP a DPČ", title: "Kalkulačka DPP a DPČ 2027 – čistá odměna a odvody | Spay", description: "Spočítej si čistou odměnu z DPP a DPČ pro rok 2027: odvody, daň, sleva na poplatníka i na studenta.", type: "WebApplication",
    body: `<h1>Kalkulačka DPP a DPČ 2027: kolik ti z brigády opravdu přijde?</h1><p>Zadej hrubou měsíční odměnu a uvidíš čistou částku, odvody i daň podle pravidel pro rok 2027 (a 2026 pro srovnání).</p><h2>Jak kalkulačka počítá</h2><ul><li>DPP: sociální (7,1 %) a zdravotní (4,5 %) pojištění se platí od měsíční odměny 12 500 Kč u jednoho zaměstnavatele (2026: 12 000 Kč). Nejvýše 300 hodin ročně.</li><li>DPČ: odvody od 5 000 Kč měsíčně (2026: 4 500 Kč), průměrně nejvýše 20 hodin týdně.</li><li>Daň 15 % ze základu zaokrouhleného na stokoruny nahoru; s prohlášením k dani se odečte sleva na poplatníka 2 570 Kč a od roku 2027 sleva na studenta 335 Kč měsíčně.</li><li>Od roku 2027 se u dohod zrušila srážková daň – bez prohlášení se strhává záloha a přeplatek se vrací v daňovém přiznání.</li></ul><h2>Příklad</h2><p>DPP 12 000 Kč v roce 2027 s prohlášením: bez odvodů, daň 1 800 Kč pokryje sleva na poplatníka, čistá odměna 12 000 Kč.</p><p>Výpočet je orientační.</p>` },
  { path: "/poradna", name: "Poradna", title: "Poradna pro brigádníky – DPP, DPČ, daně | Spay", description: "Praktické články o DPP, DPČ, daních a výplatě. Srozumitelně a bez paragrafů.", type: "CollectionPage",
    body: `<h1>Poradna pro brigádníky</h1><p>Praktické články o DPP, DPČ, daních a výplatě.</p><ul>${artList}</ul>` },
  { path: "/cenik", name: "Ceník", title: "Ceník – Spay je pro studenty zdarma", description: "Studenti zdarma, Spay Plus pro ostatní za 99 Kč měsíčně nebo 990 Kč ročně. Prvních 250 uživatelů navždy zdarma.", type: "WebPage",
    body: `<h1>Ceník Spay</h1><ul><li>Studenti: 0 Kč – neomezeně směn, výpočet výdělku, DPP i DPČ, export do PDF a Excelu.</li><li>Spay Plus měsíčně: 99 Kč (připravujeme) – navíc notifikace a widget na plochu.</li><li>Spay Plus ročně: 990 Kč (připravujeme).</li></ul><p>Prvních 250 uživatelů má Spay Plus navždy zdarma. Dokud placenou verzi nespustíme, je vše zdarma.</p>` },
  { path: "/o-nas", name: "O nás", title: "O nás – kdo stojí za Spay", description: "Spay je školní projekt Nikol a Karolíny – appka pro brigádníky, která vznikla z vlastních zkušeností.", type: "AboutPage",
    body: `<h1>Spay vzniklo z vlastních brigád</h1><p>Jsme Nikol a Karolína. Obě chodíme na brigády a nebavilo nás počítat výplatu v poznámkách a hlídat limit DPP v Excelu. Tak jsme si udělaly appku.</p><h2>Co je pro nás důležité</h2><ul><li>Jednoduchost</li><li>Hravost</li><li>Soukromí – tvoje směny vidíš jen ty</li></ul><p>Spay je náš školní projekt.</p>` },
  { path: "/kontakt", name: "Kontakt", title: "Kontakt | Spay", description: "Napiš nám na info@spay.cz – dotazy, nápady i nahlášení chyby.", type: "ContactPage",
    body: `<h1>Kontakt</h1><p>Dotazy k appce, nápady na funkce i nahlášení chyby posílej na <a href="mailto:info@spay.cz">info@spay.cz</a>.</p>` },
];
for (const p of SUB) {
  const main = p.type === "WebApplication"
    ? { "@type": "WebApplication", name: "Kalkulačka DPP a DPČ 2027", url: `${SITE}${p.path}`, applicationCategory: "FinanceApplication", operatingSystem: "Web", inLanguage: "cs", offers: { "@type": "Offer", price: "0", priceCurrency: "CZK" }, description: p.description, publisher: { "@id": `${SITE}/#org` } }
    : { "@type": p.type, name: p.title, url: `${SITE}${p.path}`, inLanguage: "cs", description: p.description, isPartOf: { "@id": `${SITE}/#web` } };
  urls.push([page({ path: p.path, title: p.title, description: p.description, ld: [ORG, SITE_LD, main, crumb(p.name, p.path)], body: p.body }), p.path === "/kalkulacka" ? "0.9" : "0.7", null]);
}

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
- [Kalkulačka DPP a DPČ 2027](${SITE}/kalkulacka): čistá odměna, odvody a daň
- [Funkce](${SITE}/funkce)
- [Poradna](${SITE}/poradna)
- [Ceník](${SITE}/cenik)
- [O nás](${SITE}/o-nas)
- [Kontakt](${SITE}/kontakt)
${ARTICLES.map((a) => `- [${a.title}](${SITE}/clanek/${a.slug}): ${a.perex}`).join("\n")}
- [Podmínky používání](${SITE}/podminky)
- [Ochrana osobních údajů](${SITE}/soukromi)

## Kontakt
info@spay.cz
`);

// llms-full.txt – plné texty článků
writeFileSync(DIST + "llms-full.txt", `# Spay – Poradna pro brigádníky (plné texty)\n\n` + ARTICLES.map((a) => `## ${a.title}\n\n${a.date} · ${a.tag}\n\n${a.perex}\n\n${a.body.map(([t, x]) => (t === "h" ? `### ${x}` : t === "tip" ? `Tip: ${x}` : x)).join("\n\n")}\n\nZdroj: ${SITE}/clanek/${a.slug}\n`).join("\n---\n\n"));

console.log(`prerender: ${urls.length} stránek, sitemap.xml, llms.txt`);
