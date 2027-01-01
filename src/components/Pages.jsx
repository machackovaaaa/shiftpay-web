import React, { useState } from "react";
import { CalendarClock, Wallet, BriefcaseBusiness, FileSpreadsheet, Timer, ShieldCheck, Mail, Sparkles, Heart, Lock, Calculator, BookOpen } from "lucide-react";
import { ARTICLES } from "../content/articles";
import { visitorPrefix } from "../lib/mascot";

export const PAGES = ["funkce", "kalkulacka", "poradna", "cenik", "o-nas", "kontakt"];

function nb(text) {
  return String(text).replace(/(^|[\s(„])([vVkKsSzZoOuUiIaA]) (?=\S)/g, "$1$2\u00a0");
}
const fmt = (n) => Math.round(n).toLocaleString("cs-CZ").replace(/\u00a0/g, " ") + "\u00a0Kč";

export const PAGES_CSS = `
.lp .phero{padding:30px 0 10px}
.lp .phero .wrap{display:grid;grid-template-columns:1.3fr .7fr;gap:40px;align-items:center}
.lp .phero h1{font-size:54px}
.lp .phero .lead{margin-bottom:0}
.lp .phero .pm{justify-self:end}
.lp .mc{width:340px;max-width:100%;height:420px;overflow:hidden}
.lp .mc img{width:100%;height:100%;object-fit:contain;object-position:center bottom;display:block}
.lp .fi.mascot{background:none;height:420px}
.lp .fi .mc img{max-height:none;max-width:100%;width:100%;height:100%}
.lp .more{display:inline-block;margin-top:22px;color:var(--bl);font-weight:700;text-decoration:none}
.lp .calc{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:start}
.lp .calc .box{background:var(--bg);border-radius:24px;padding:26px}
.lp .calc label{display:block;font-weight:700;font-size:14px;margin:0 0 8px}
.lp .seg{display:flex;background:#fff;border-radius:14px;padding:4px;gap:4px;margin-bottom:18px}
.lp .seg button{flex:1;border:0;background:none;border-radius:10px;padding:10px;font:600 15px 'Inter',sans-serif;color:var(--gr);cursor:pointer}
.lp .seg button.on{background:var(--bl);color:#fff}
.lp .calc input[type=number]{width:100%;box-sizing:border-box;border:1.5px solid #D5E3F8;border-radius:14px;padding:14px;font:700 22px 'Inter',sans-serif;color:var(--nv);background:#fff;margin-bottom:18px}
.lp .tg{display:flex;align-items:center;gap:10px;font-size:15px;margin:10px 0;cursor:pointer}
.lp .calc .hx{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.lp .calc .hx input[type=number]{margin-bottom:10px}
.lp .calc .hxr{margin:0 0 18px;font-size:15px;color:var(--gr)}
.lp .calc .hxr b{color:var(--nv)}
.lp .tg input{width:20px;height:20px;accent-color:#0A6FE6}
.lp .res{background:var(--bl);color:#fff;border-radius:24px;padding:26px}
.lp .res .big{font-size:46px;font-weight:800;letter-spacing:-1px;margin:4px 0 14px}
.lp .res .row{display:flex;justify-content:space-between;padding:9px 0;border-top:1px solid rgba(255,255,255,.18);font-size:15px}
.lp .res .st{display:inline-block;background:rgba(255,255,255,.18);border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700}
.lp .res .hint{background:#fff;color:var(--nv);border-radius:16px;padding:14px;margin-top:16px;font-size:14px;line-height:1.45}
.lp .prose{max-width:760px}
.lp .prose h2{font-size:30px;margin-top:40px}
.lp .prose p,.lp .prose li{font-size:17px;line-height:1.65;color:#2B3E5C}
.lp .agrid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;margin-top:30px}
.lp .acard{background:var(--bg);border-radius:22px;overflow:hidden;border:0;padding:0;text-align:left;font:inherit;color:inherit;cursor:pointer;transition:transform .3s ease}
.lp .acard:hover{transform:translateY(-6px)}
.lp .acard img{width:100%;aspect-ratio:1200/630;object-fit:cover;display:block}
.lp .acard .in{padding:18px 20px 22px}
.lp .acard h3{font-size:20px;margin:8px 0;line-height:1.25}
.lp .acard p{color:var(--gr);font-size:15px;line-height:1.5;margin:0}
.lp .fb{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center;padding:40px 0;border-top:1px solid #E8EFFA}
.lp .fb:nth-child(even) .fi{order:-1}
.lp .fb h3{font-size:32px;letter-spacing:-.8px;margin:12px 0 10px}
.lp .fb p{font-size:17px;line-height:1.6;color:var(--gr);margin:0}
.lp .fb .ic{color:var(--bl)}
.lp .fi{background:#E6EFFC;border-radius:30px;height:340px;overflow:hidden;display:flex;align-items:flex-end;justify-content:center}
.lp .fi img{max-height:100%;max-width:100%;object-fit:contain}
.lp .fi.shot{background:linear-gradient(160deg,#EAF2FF,#D9E8FF);height:440px;align-items:flex-start;padding-top:40px;box-sizing:border-box}
.lp .fi.shot img{width:240px;max-width:none;max-height:none;filter:drop-shadow(0 22px 30px rgba(11,42,91,.25))}
.lp table.cmp{width:100%;border-collapse:collapse;margin-top:28px;font-size:16px}
.lp table.cmp th,.lp table.cmp td{padding:14px 12px;border-bottom:1px solid #E8EFFA;text-align:center}
.lp table.cmp th:first-child,.lp table.cmp td:first-child{text-align:left}
.lp table.cmp td.y{color:var(--bl);font-weight:800}
.lp table.cmp td.n{color:#B7C4D8}
.lp .vals{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:28px}
.lp .team{display:grid;grid-template-columns:repeat(2,1fr);gap:20px;margin:28px auto 0;max-width:760px}
.lp .ctr-h{text-align:center;font-size:30px;margin:48px 0 0}
.lp .outro{display:table;margin:32px auto 0;text-align:left}
.lp .outro p{font-size:17px;line-height:1.65;color:#2B3E5C;margin:0 0 10px}
@media (min-width:901px){.lp .outro p{white-space:nowrap}}
.lp .tm{background:var(--bg);border-radius:22px;padding:24px;display:flex;gap:16px;align-items:center}
.lp .tm .av{width:64px;height:64px;border-radius:50%;background:var(--bl);color:#fff;display:grid;place-items:center;font-weight:800;font-size:24px;flex-shrink:0}
.lp .cbig{background:var(--bl);color:#fff;border-radius:28px;padding:34px;display:flex;gap:24px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.lp .cbig h2{color:#fff;margin:0 0 6px}
.lp .cbig a{background:#fff;color:var(--bl);text-decoration:none;font-weight:800;border-radius:14px;padding:16px 24px;font-size:18px}
@media (max-width:900px){.lp .phero .wrap,.lp .calc,.lp .fb{grid-template-columns:1fr}.lp .phero .pm{display:none}.lp .phero h1{font-size:38px}.lp .agrid,.lp .vals,.lp .team{grid-template-columns:1fr}.lp .fb:nth-child(even) .fi{order:0}.lp .fi{height:260px}}
`;

function PageHero({ eb, title, lead, pose }) {
  return (
    <div className="phero">
      <div className="wrap">
        <div>
          <h1>{nb(title)}</h1>
          {lead && <p className="lead">{nb(lead)}</p>}
        </div>
        {pose && <div className="pm mc"><img src={`/maskot/cut/${visitorPrefix()}${pose}.webp`} alt="Maskot Spay" /></div>}
      </div>
    </div>
  );
}

function Band({ title, text, cta, onClick }) {
  return (
    <section style={{ paddingTop: 0 }}>
      <div className="wrap">
        <div className="band">
          <div><h2 style={{ color: "#fff", margin: "0 0 6px", fontSize: 32 }}>{nb(title)}</h2><p>{nb(text)}</p></div>
          <button className="btn" onClick={onClick}>{cta}</button>
        </div>
      </div>
    </section>
  );
}

export function PricingPlans({ onSignUp }) {
  return (
    <>
      <div className="plans">
        <div className="plan main">
          <small>Studenti</small>
          <p className="amt">0 Kč</p>
          <p className="per">měsíčně · po ověření statusu studenta</p>
          <hr />
          <ul><li>Neomezený počet směn</li><li>Automatický výpočet výdělku</li><li>DPP i DPČ</li><li>Export do PDF a Excelu</li></ul>
          <button className="btn" onClick={onSignUp}>Začít zdarma</button>
        </div>
        <div className="plan">
          <small>Spay Plus · měsíčně</small>
          <p className="amt">99 Kč</p>
          <p className="per">za měsíc · kdykoliv zrušíš</p>
          <hr />
          <ul><li>Vše ze základu</li><li>Notifikace a připomínky směn</li><li>Widget na plochu</li><li>Pro nestudenty</li></ul>
          <button className="btn o" onClick={onSignUp}>Brzy · zatím zdarma</button>
        </div>
        <div className="plan">
          <span className="badge">VÝHODNĚJŠÍ</span>
          <small>Spay Plus · ročně</small>
          <p className="amt">990 Kč</p>
          <p className="per">za rok · 2 měsíce zdarma</p>
          <hr />
          <ul><li>Vše ze Spay Plus</li><li>Vychází na 82,50 Kč měsíčně</li><li>Ušetříš 198 Kč ročně</li><li>Pro nestudenty</li></ul>
          <button className="btn o" onClick={onSignUp}>Brzy · zatím zdarma</button>
        </div>
      </div>
      <div className="strip">{nb("Prvních 250 uživatelů dostane Spay Plus navždy zdarma jako poděkování.")}</div>
    </>
  );
}

// ---------- Kalkulačka ----------
const HRANICE = { 2026: { DPP: 12000, DPC: 4500 }, 2027: { DPP: 12500, DPC: 5000 } };
const SLEVA_POPLATNIK = 2570;
const SLEVA_STUDENT_2027 = 335;
export function calcNet({ year, type, gross, prohlaseni, student }) {
  const g = Math.max(0, Number(gross) || 0);
  const hranice = HRANICE[year][type];
  const pojisteni = g >= hranice;
  const social = pojisteni ? Math.ceil(g * 0.071) : 0;
  const health = pojisteni ? Math.ceil(g * 0.045) : 0;
  const zaklad = g > 100 ? Math.ceil(g / 100) * 100 : Math.ceil(g);
  const dan = Math.ceil(zaklad * 0.15);
  const slevy = prohlaseni ? SLEVA_POPLATNIK + (student && year >= 2027 ? SLEVA_STUDENT_2027 : 0) : 0;
  const tax = Math.max(0, dan - slevy);
  return { g, hranice, pojisteni, social, health, dan, slevaUplatnena: Math.min(dan, slevy), tax, net: g - social - health - tax };
}

function CalculatorPage({ go, onSignUp }) {
  const [type, setType] = useState("DPP");
  const [year, setYear] = useState(2027);
  const [gross, setGross] = useState(10000);
  const [mode, setMode] = useState("month");
  const [hours, setHours] = useState(40);
  const [rate, setRate] = useState(200);
  const [prohlaseni, setProhlaseni] = useState(true);
  const [student, setStudent] = useState(true);
  const hourGross = Math.round((Number(hours) || 0) * (Number(rate) || 0));
  const grossUsed = mode === "hours" ? hourGross : gross;
  const r = calcNet({ year, type, gross: grossUsed, prohlaseni, student });
  const pod = calcNet({ year, type, gross: r.hranice - 1, prohlaseni, student });
  const tipPod = r.pojisteni && r.g - r.hranice < 2500 && pod.net > r.net;
  return (
    <>
      <PageHero eb="Kalkulačka DPP a DPČ 2027" title="Kolik ti z brigády opravdu přijde?" lead="Zadej, kolik máš dostat hrubého, a hned uvidíš, kolik ti přijde na účet. Počítáme podle pravidel pro rok 2027, pro srovnání i 2026." pose="ukazuje" />
      <section style={{ paddingTop: 30 }}>
        <div className="wrap calc">
          <div className="box">
            <label>Typ dohody</label>
            <div className="seg">
              <button className={type === "DPP" ? "on" : ""} onClick={() => setType("DPP")}>DPP</button>
              <button className={type === "DPC" ? "on" : ""} onClick={() => setType("DPC")}>DPČ</button>
            </div>
            <label>Rok</label>
            <div className="seg">
              <button className={year === 2027 ? "on" : ""} onClick={() => setYear(2027)}>2027</button>
              <button className={year === 2026 ? "on" : ""} onClick={() => setYear(2026)}>2026</button>
            </div>
            <label>Jak chceš zadat odměnu?</label>
            <div className="seg">
              <button className={mode === "month" ? "on" : ""} onClick={() => setMode("month")}>Měsíční částka</button>
              <button className={mode === "hours" ? "on" : ""} onClick={() => setMode("hours")}>Hodiny × sazba</button>
            </div>
            {mode === "month" ? (<>
              <label htmlFor="gross">Hrubá odměna za měsíc (Kč)</label>
              <input id="gross" type="number" min="0" step="100" value={gross} onChange={(e) => setGross(e.target.value)} />
            </>) : (<>
              <div className="hx">
                <div><label htmlFor="hours">Hodiny za měsíc</label><input id="hours" type="number" min="0" step="1" value={hours} onChange={(e) => setHours(e.target.value)} /></div>
                <div><label htmlFor="rate">Hodinová sazba (Kč)</label><input id="rate" type="number" min="0" step="5" value={rate} onChange={(e) => setRate(e.target.value)} /></div>
              </div>
              <p className="hxr">Hrubá odměna: <b>{fmt(hourGross)}</b></p>
            </>)}
            <label className="tg"><input type="checkbox" checked={prohlaseni} onChange={(e) => setProhlaseni(e.target.checked)} /> Mám u tohoto zaměstnavatele podepsané prohlášení k dani</label>
            {year >= 2027 && <label className="tg"><input type="checkbox" checked={student} disabled={!prohlaseni} onChange={(e) => setStudent(e.target.checked)} /> Jsem student/ka (sleva 335 Kč měsíčně)</label>}
          </div>
          <div className="res" aria-live="polite">
            <span className="st">{r.pojisteni ? `Platíš odvody – hranice je ${fmt(r.hranice)}` : `Bez odvodů – jsi pod hranicí ${fmt(r.hranice)}`}</span>
            <p style={{ margin: "18px 0 0", opacity: .85 }}>Čistá odměna</p>
            <div className="big">{fmt(r.net)}</div>
            <div className="row"><span>Hrubá odměna</span><b>{fmt(r.g)}</b></div>
            <div className="row"><span>Sociální pojištění (7,1 %)</span><b>−{fmt(r.social)}</b></div>
            <div className="row"><span>Zdravotní pojištění (4,5 %)</span><b>−{fmt(r.health)}</b></div>
            <div className="row"><span>Daň (15 %)</span><b>−{fmt(r.dan)}</b></div>
            {r.slevaUplatnena > 0 && <div className="row"><span>Slevy na dani</span><b>+{fmt(r.slevaUplatnena)}</b></div>}
            {tipPod && <div className="hint"><b>Tip od Spay:</b> {nb(`Kdybys vydělal/a ${fmt(r.hranice - 1)}, dostaneš na ruku ${fmt(pod.net)} – o ${fmt(pod.net - r.net)} víc než teď.`)}</div>}
            {!prohlaseni && <div className="hint">{nb("Bez prohlášení se strhává 15 % daně bez slevy. Přeplatek si můžeš po skončení roku vrátit v daňovém přiznání.")}</div>}
          </div>
        </div>
      </section>
      <section style={{ paddingTop: 10 }}>
        <div className="wrap prose">
          <h2>Jak kalkulačka počítá</h2>
          <p>{nb("Pojistné se u dohod platí, jen když měsíční odměna u jednoho zaměstnavatele dosáhne zákonné hranice. Pak se z celé odměny strhává 7,1 % na sociální a 4,5 % na zdravotní pojištění.")}</p>
          <ul>
            <li>{nb("DPP: odvody od 12 500 Kč (2027), v roce 2026 od 12 000 Kč. Nejvýše 300 hodin ročně u jednoho zaměstnavatele.")}</li>
            <li>{nb("DPČ: odvody od 5 000 Kč (2027), v roce 2026 od 4 500 Kč. Průměrně nejvýše 20 hodin týdně.")}</li>
            <li>{nb("Daň: 15 % ze základu zaokrouhleného na stokoruny nahoru. S prohlášením se odečte sleva na poplatníka 2 570 Kč, od roku 2027 i sleva na studenta 335 Kč.")}</li>
            <li>{nb("Od roku 2027 se u dohod zrušila srážková daň – bez prohlášení se strhává záloha a přeplatek si vrátíš v přiznání.")}</li>
          </ul>
          <p style={{ fontSize: 14, color: "var(--gr)" }}>{nb("Výpočet je orientační. Nezahrnuje třeba doplatek zdravotního pojištění do minimálního vyměřovacího základu, který se může týkat nestudentů na DPČ. Konkrétní částky si vždy ověř u zaměstnavatele.")}</p>
          <a className="more" href="/clanek/limit-dpp-2027" onClick={(e) => { e.preventDefault(); go("clanek/limit-dpp-2027"); }}>Přečti si, jak funguje limit DPP v roce 2027 →</a>
        </div>
      </section>
      <Band title="Hlídej si limit automaticky." text="Spay ti u každé brigády ukáže, kolik ti do hranice odvodů zbývá." cta="Založit účet zdarma" onClick={onSignUp} />
    </>
  );
}

// ---------- Poradna ----------
function PoradnaPage({ go, onSignUp }) {
  return (
    <>
      <PageHero eb="Poradna" title="Všechno, co potřebuješ vědět o brigádách." lead="Krátké články o DPP, DPČ, daních a výplatě. Bez paragrafů a lidsky." pose="sedi" />
      <section style={{ paddingTop: 20 }}>
        <div className="wrap">
          <div className="agrid">
            {ARTICLES.map((a) => (
              <button key={a.slug} className="acard" onClick={() => go(`clanek/${a.slug}`)}>
                <img loading="lazy" decoding="async" src={`/clanky/${a.slug}.webp`} alt="" />
                <div className="in">
                  <div className="meta">{a.tag} <span>· {a.date} · {a.read}</span></div>
                  <h3>{nb(a.title)}</h3>
                  <p>{nb(a.perex)}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
      <Band title="Spočítej si čistou odměnu." text="Kalkulačka DPP a DPČ podle pravidel pro rok 2027." cta="Otevřít kalkulačku" onClick={() => go("kalkulacka")} />
    </>
  );
}

// ---------- Funkce ----------
const FEATURES = [
  { Icon: Wallet, eb: "Přehled", title: "Víš, kolik ti přijde, ještě před výplatou.", text: "Spay sečte odpracované i naplánované směny a spočítá, kolik ti přijde na konci měsíce. Počítá i s dýškem, bonusy a strženým jídlem.", app: "app_prehled", alt: "Přehled výplaty v aplikaci Spay" },
  { Icon: CalendarClock, eb: "Směny a kalendář", title: "Zápis za pár vteřin.", text: "Vybereš brigádu a typ směny, zbytek dopočítá Spay. V kalendáři vidíš celý měsíc a rozvrh pošleš jako obrázek nebo PDF.", app: "app_kalendar", alt: "Kalendář směn v aplikaci Spay" },
  { Icon: Timer, eb: "Stopky", title: "Spusť směnu jedním klepnutím.", text: "V práci zapneš stopky, Spay počítá čas i výdělek a po konci směnu sám zapíše.", app: "app_smeny", alt: "Seznam směn a spuštění stopek v aplikaci Spay" },
  { Icon: ShieldCheck, eb: "Limity podle zákona", title: "Limity DPP a DPČ hlídá za tebe.", text: "U DPP hlídá hranici odvodů a 300 hodin za rok, u DPČ průměr 20 hodin týdně. Když se blížíš k limitu, karta zoranžoví.", app: "app_limity", alt: "Limity DPP a DPČ v aplikaci Spay" },
  { Icon: BriefcaseBusiness, eb: "Víc brigád", title: "Kavárna, bar i kancelář zároveň.", text: "Každý zaměstnavatel má vlastní sazbu, typ smlouvy, barvu a ikonu. Přehled ukáže, kolik ti která brigáda vydělala.", app: "app_zamestnavatel", alt: "Přidání zaměstnavatele v aplikaci Spay" },
  { Icon: FileSpreadsheet, eb: "Data", title: "Výkaz pro účetní a import z tabulky.", text: "Pracovní výkaz stáhneš do Excelu, rozvrh do PDF. Starší směny naimportuješ z Google Sheets nebo Excelu.", app: "app_export", alt: "PDF rozvrh směn z aplikace Spay" },
];
function FeaturesPage({ onSignUp }) {
  return (
    <>
      <PageHero eb="Funkce" title="Všechno o brigádách na jednom místě." lead="Od zápisu směny po export pro účetní. Podívej se, co všechno Spay umí." pose="skace" />
      <section style={{ paddingTop: 20 }}>
        <div className="wrap">
          {FEATURES.map((f) => (
            <div className="fb" key={f.eb}>
              <div>
                <div className="ic"><f.Icon size={36} strokeWidth={1.8} /></div>
                <div className="eb" style={{ marginTop: 10 }}>{f.eb}</div>
                <h3>{nb(f.title)}</h3>
                <p>{nb(f.text)}</p>
              </div>
              <div className={`fi${f.app ? " shot" : " mascot"}`}>
                {f.app
                  ? <img loading="lazy" decoding="async" src={`/landing/${visitorPrefix()}${f.app}.webp`} alt={f.alt} />
                  : <div className="mc"><img loading="lazy" decoding="async" src={`/maskot/cut/${visitorPrefix()}${f.pose}.webp`} alt="" /></div>}
              </div>
            </div>
          ))}
        </div>
      </section>
      <Band title="Vyzkoušej to na svých směnách." text="Pro studenty zdarma, bez stahování z obchodu." cta="Založit účet zdarma" onClick={onSignUp} />
    </>
  );
}

// ---------- Ceník ----------
const CMP = [
  ["Neomezený počet směn a brigád", true, true],
  ["Odhad výplaty, dýška a bonusy", true, true],
  ["Limity DPP a DPČ podle zákona", true, true],
  ["Export do PDF a Excelu", true, true],
  ["Notifikace a připomínky směn", false, true],
  ["Widget na plochu", false, true],
];
const PRICE_FAQ = [
  ["Kdo je student?", "Každý, kdo studuje střední, vyšší odbornou nebo vysokou školu. Status studenta budeme ověřovat přes školní e-mail."],
  ["Musím teď něco platit?", "Ne. Spay Plus připravujeme, a dokud ho nespustíme, je všechno zdarma pro všechny."],
  ["Co znamená prvních 250 uživatelů?", "Kdo si založí účet mezi prvními 250, dostane Spay Plus navždy zdarma – i po spuštění placené verze."],
];
function PricingPage({ onSignUp }) {
  return (
    <>
      <PageHero eb="Ceník" title="Pro studenty zdarma. Napořád." lead="Ostatní si vyberou měsíční nebo roční Spay Plus. Placenou verzi zatím připravujeme." pose="palec" />
      <section style={{ paddingTop: 20 }}>
        <div className="wrap"><div className="price"><PricingPlans onSignUp={onSignUp} /></div></div>
      </section>
      <section style={{ paddingTop: 0 }}>
        <div className="wrap prose" style={{ maxWidth: 900 }}>
          <h2>Porovnání</h2>
          <table className="cmp">
            <thead><tr><th>Funkce</th><th>Studenti</th><th>Spay Plus</th></tr></thead>
            <tbody>{CMP.map(([f, a, b]) => <tr key={f}><td>{nb(f)}</td><td className={a ? "y" : "n"}>{a ? "✓" : "–"}</td><td className={b ? "y" : "n"}>{b ? "✓" : "–"}</td></tr>)}</tbody>
          </table>
          <h2>Časté dotazy k ceně</h2>
          <div className="faq">{PRICE_FAQ.map(([q, a]) => <details key={q}><summary>{nb(q)}</summary><p>{nb(a)}</p></details>)}</div>
        </div>
      </section>
    </>
  );
}

// ---------- O nás ----------
function AboutPage({ go }) {
  return (
    <>
      <PageHero eb="O nás" title="Spay vzniklo z vlastních brigád." lead="Jsme Nikol a Karolína. Obě chodíme na brigády a už nás nebavilo počítat výplatu v poznámkách a hlídat limit DPP v Excelu. Tak jsme si udělaly vlastní appku." pose="mava" />
      <section style={{ paddingTop: 20 }}>
        <div className="wrap prose">
          <h2>Proč Spay</h2>
          <p>{nb("Každá brigáda platí jinak, jinou sazbou a v jiný den. Dýška, bonusy, stržené jídlo a k tomu limity DPP a DPČ – snadno se stane, že nevíš, kolik ti vlastně přijde, nebo omylem přetáhneš hranici pro odvody.")}</p>
          <p>{nb("Spay to všechno spojí na jednom místě. Přehledně, s nadhledem a tak, aby zápis směny zabral pár vteřin.")}</p>
        </div>
        <div className="wrap">
          <h2 className="ctr-h">Co je pro nás důležité</h2>
          <div className="vals">
            <div className="f"><div className="n"><Sparkles size={34} strokeWidth={1.8} /></div><h3>Jednoduchost</h3><p>{nb("Žádné tabulky a paragrafy. Jen to, co potřebuješ vědět.")}</p></div>
            <div className="f"><div className="n"><Heart size={34} strokeWidth={1.8} /></div><h3>Hravost</h3><p>{nb("Brigády jsou dost práce. Appka má být radost, ne administrativa.")}</p></div>
            <div className="f"><div className="n"><Lock size={34} strokeWidth={1.8} /></div><h3>Soukromí</h3><p>{nb("Tvoje směny vidíš jen ty. Data neprodáváme a účet smažeš jedním klepnutím.")}</p></div>
          </div>
        </div>
        <div className="wrap">
          <h2 className="ctr-h">Kdo za Spay stojí</h2>
          <div className="team">
            <div className="tm"><div className="av">N</div><div><b style={{ fontSize: 18 }}>Nikol</b><p style={{ margin: "4px 0 0", color: "var(--gr)" }}>Spoluautorka Spay</p></div></div>
            <div className="tm"><div className="av">K</div><div><b style={{ fontSize: 18 }}>Karolína</b><p style={{ margin: "4px 0 0", color: "var(--gr)" }}>Spoluautorka Spay</p></div></div>
          </div>
        </div>
        <div className="wrap">
          <div className="outro">
          <p>{nb("Spay je náš školní projekt, ale chceme, aby opravdu pomáhal. Napiš nám, co ti v něm chybí.")}</p>
          <a className="more" href="/kontakt" onClick={(e) => { e.preventDefault(); go("kontakt"); }}>Napiš nám →</a>
          </div>
        </div>
      </section>
    </>
  );
}

// ---------- Kontakt ----------
function ContactPage({ go }) {
  return (
    <>
      <PageHero eb="Kontakt" title="Máš dotaz nebo nápad?" lead="Napiš nám. Čteme všechno a ozveme se co nejdřív." pose="mava" />
      <section style={{ paddingTop: 20 }}>
        <div className="wrap">
          <div className="cbig">
            <div><h2>{nb("info@spay.cz")}</h2><p style={{ margin: 0, opacity: .9 }}>{nb("Dotazy k appce, nápady na funkce i nahlášení chyby.")}</p></div>
            <a href="mailto:info@spay.cz"><Mail size={18} style={{ verticalAlign: "-3px", marginRight: 8 }} />Napsat e-mail</a>
          </div>
          <div className="vals">
            <button className="f" style={{ border: 0, textAlign: "left", font: "inherit", color: "inherit", cursor: "pointer" }} onClick={() => go("#dotazy")}><div className="n"><BookOpen size={34} strokeWidth={1.8} /></div><h3>Časté dotazy</h3><p>{nb("Odpovědi na to, na co se ptáte nejčastěji.")}</p></button>
            <button className="f" style={{ border: 0, textAlign: "left", font: "inherit", color: "inherit", cursor: "pointer" }} onClick={() => go("kalkulacka")}><div className="n"><Calculator size={34} strokeWidth={1.8} /></div><h3>Kalkulačka</h3><p>{nb("Spočítej si čistou odměnu z DPP a DPČ.")}</p></button>
            <button className="f" style={{ border: 0, textAlign: "left", font: "inherit", color: "inherit", cursor: "pointer" }} onClick={() => go("poradna")}><div className="n"><BriefcaseBusiness size={34} strokeWidth={1.8} /></div><h3>Poradna</h3><p>{nb("Články o brigádách, daních a výplatě.")}</p></button>
          </div>
        </div>
      </section>
    </>
  );
}

export function SubPage({ page, go, onSignUp }) {
  if (page === "kalkulacka") return <CalculatorPage go={go} onSignUp={onSignUp} />;
  if (page === "poradna") return <PoradnaPage go={go} onSignUp={onSignUp} />;
  if (page === "funkce") return <FeaturesPage onSignUp={onSignUp} />;
  if (page === "cenik") return <PricingPage onSignUp={onSignUp} />;
  if (page === "o-nas") return <AboutPage go={go} />;
  if (page === "kontakt") return <ContactPage go={go} />;
  return null;
}

export const PAGE_META = {
  funkce: { title: "Funkce aplikace Spay – směny, výplata a limity DPP", description: "Odhad výplaty, zápis směn, stopky, hlídání limitů DPP a DPČ, víc brigád najednou a export do PDF a Excelu." },
  kalkulacka: { title: "Kalkulačka DPP a DPČ 2027 – čistá odměna a odvody | Spay", description: "Spočítej si čistou odměnu z DPP a DPČ pro rok 2027: odvody, daň, sleva na poplatníka i na studenta." },
  poradna: { title: "Poradna pro brigádníky – DPP, DPČ, daně | Spay", description: "Krátké články o DPP, DPČ, daních a výplatě. Bez paragrafů a lidsky." },
  cenik: { title: "Ceník – Spay je pro studenty zdarma", description: "Studenti zdarma, Spay Plus pro ostatní za 99 Kč měsíčně nebo 990 Kč ročně. Prvních 250 uživatelů navždy zdarma." },
  "o-nas": { title: "O nás – kdo stojí za Spay", description: "Spay je školní projekt Nikol a Karolíny – appka pro brigádníky, která vznikla z vlastních zkušeností." },
  kontakt: { title: "Kontakt | Spay", description: "Napiš nám na info@spay.cz – dotazy, nápady i nahlášení chyby." },
};
