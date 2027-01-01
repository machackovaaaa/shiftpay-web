import React, { useEffect, useState } from "react";
import { ARTICLES } from "../content/articles";
import { FAQ } from "../content/faq";
import { PAGES, PAGES_CSS, PAGE_META, SubPage, PricingPlans } from "./Pages";
import { visitorPrefix } from "../lib/mascot";
import { LANG, setLang } from "../lib/i18n";
import { CalendarClock, Wallet, BriefcaseBusiness, FileSpreadsheet } from "lucide-react";

const css = `
.lp{--bl:#0A6FE6;--nv:#0B2A5B;--gr:#5A6B86;--lb:#EAF2FF;--bg:#F4F8FF;font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;color:var(--nv);background:#fff;min-height:100vh}
.lp *{box-sizing:border-box}
.lp .wrap{max-width:1200px;margin:0 auto;padding:0 24px}
.lp .btn{border:0;border-radius:12px;font:600 15px 'Inter',sans-serif;padding:12px 20px;cursor:pointer;white-space:nowrap}
.lp .btn.p{background:var(--bl);color:#fff}
.lp .btn.g{background:none;color:var(--nv)}
.lp .btn.o{background:#fff;color:var(--nv);box-shadow:inset 0 0 0 1.5px #D5E3F8}
.lp .hero{background:linear-gradient(180deg,var(--bg),#fff);padding:calc(env(safe-area-inset-top) + 16px) 0 64px}
.lp header{position:sticky;top:calc(env(safe-area-inset-top) + 12px);z-index:5}
.lp .nav{background:#fff;border-radius:18px;box-shadow:0 6px 24px rgba(11,42,91,.08);display:flex;align-items:center;padding:10px 12px 10px 16px;gap:8px}
.lp .lang{display:inline-flex;gap:2px;background:#EEF3FB;padding:3px;border-radius:10px;margin-right:6px}
.lp .lang button{border:0;background:none;border-radius:8px;padding:6px 9px;font:700 12px Inter,sans-serif;color:#5A6B86;cursor:pointer}
.lp .lang button.on{background:#fff;color:#0B2A5B;box-shadow:0 1px 3px rgba(11,42,91,.12)}
.lp .logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:21px;letter-spacing:-.5px}
.lp .logo i{width:32px;height:32px;border-radius:10px;background:var(--bl);color:#fff;font-style:normal;font-size:10px;display:grid;place-items:center;font-weight:800}
.lp .links{display:flex;gap:26px;margin-left:36px;font-size:15px;font-weight:500;color:var(--gr)}
.lp .links a{color:inherit;text-decoration:none}
.lp .right{margin-left:auto;display:flex;gap:6px;align-items:center}
.lp .hgrid{display:grid;grid-template-columns:1.05fr 1fr;align-items:center;gap:20px;margin-top:56px}
.lp h1{font-size:62px;line-height:1.05;letter-spacing:-2px;font-weight:800;margin:0}
.lp h1 span{color:var(--bl)}
.lp .lead{font-size:19px;line-height:1.55;color:var(--gr);margin:22px 0 30px;max-width:520px}
.lp .cta{display:flex;gap:12px;flex-wrap:wrap}
.lp .cta .btn{padding:16px 26px;font-size:16px}
.lp .trust{margin-top:28px;display:inline-flex;gap:10px;align-items:center;background:#fff;border-radius:14px;padding:10px 16px;box-shadow:0 4px 16px rgba(11,42,91,.06);font-size:14px;color:var(--gr)}
.lp .trust b{color:var(--nv)}
.lp .dot{width:8px;height:8px;border-radius:50%;background:#1DB954;flex-shrink:0}
.lp .stage{position:relative;height:500px}
.lp .blob{position:absolute;left:30px;top:20px;width:400px;height:460px;border-radius:40px;background:#E6EFFC;overflow:hidden}
.lp .blob img{width:100%;height:100%;object-fit:contain;object-position:center bottom;padding:14px 10px 8px;box-sizing:border-box}
.lp .card{position:absolute;right:0;background:#fff;border-radius:16px;box-shadow:0 10px 30px rgba(11,42,91,.12);padding:14px 16px;width:250px}
.lp .card small{display:block;font-size:11px;letter-spacing:.08em;font-weight:700;color:var(--gr);text-transform:uppercase}
.lp .card .v{font-size:24px;font-weight:800;margin-top:4px}
.lp .card .s{font-size:13px;color:var(--gr);margin-top:2px}
.lp .bar{height:8px;border-radius:5px;background:var(--lb);margin-top:10px;overflow:hidden}.lp .bar i{display:block;height:100%;width:81%;background:var(--bl)}
.lp .c1{top:50px;right:26px}.lp .c2{top:210px;right:-17px}.lp .c3{top:355px;right:26px}
.lp .pill{display:inline-block;background:var(--lb);color:var(--bl);font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;margin-top:8px}
.lp section{padding:72px 0}
.lp .eb{font-size:13px;letter-spacing:.12em;font-weight:700;color:var(--bl);text-transform:uppercase}
.lp h2{font-size:42px;letter-spacing:-1.2px;margin:10px 0 12px;font-weight:800;line-height:1.1}
.lp .sub{font-size:18px;color:var(--gr);max-width:620px;margin:0;line-height:1.5}
.lp .feat{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:40px}
.lp .f{background:var(--bg);border-radius:22px;padding:26px}
.lp .f .n{width:44px;height:44px;color:var(--bl);display:grid;place-items:start;transition:transform .35s cubic-bezier(.34,1.56,.64,1)}
.lp .f h3{font-size:20px;margin:18px 0 8px}.lp .f p{font-size:15px;color:var(--gr);line-height:1.5;margin:0}
.lp .split{display:grid;grid-template-columns:1fr 1fr;gap:60px;align-items:center}
.lp .check{list-style:none;margin:26px 0 0;padding:0}.lp .check li{font-size:17px;padding:10px 0 10px 36px;position:relative}
.lp .check li:before{content:"✓";position:absolute;left:0;top:9px;width:24px;height:24px;border-radius:50%;background:var(--bl);color:#fff;font-size:13px;display:grid;place-items:center;font-weight:800}
.lp .band{background:var(--bl);border-radius:32px;color:#fff;padding:56px;display:flex;align-items:center;justify-content:space-between;gap:24px}
.lp .band h2{color:#fff;margin:0 0 8px}.lp .band p{font-size:18px;opacity:.85;margin:0}
.lp .band .btn{background:#fff;color:var(--bl);padding:16px 28px;font-size:16px}
.lp footer{padding:40px 0 50px;color:var(--gr);font-size:14px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
@media (max-width:980px){
  .lp .links{display:none}
  .lp .hgrid,.lp .split{grid-template-columns:1fr}
  .lp .feat{grid-template-columns:1fr 1fr}
  .lp .stage{height:460px;max-width:440px;width:100%;margin:0 auto}
  .lp .blob{left:0;width:72%;height:420px}
}
@media (max-width:600px){
  .lp .wrap{padding:0 14px}
  .lp .btn.p.top{display:none}
  .lp h1{font-size:40px;letter-spacing:-1.2px}
  .lp .hgrid{margin-top:36px}
  .lp .lead{font-size:17px}
  .lp h2{font-size:32px}
  .lp .feat{grid-template-columns:1fr}
  .lp .stage{height:400px}
  .lp .blob{height:370px;width:78%}
  .lp .card{width:200px;padding:12px 14px}.lp .card .v{font-size:20px}
  .lp .c1{top:20px}.lp .c2{top:150px;right:0}.lp .c3{top:280px}
  .lp .phones{height:470px}
  .lp .band{flex-direction:column;align-items:flex-start;padding:32px}
  .lp section{padding:52px 0}
}
.lp a{color:inherit}
.lp .links a{cursor:pointer}
.lp .art-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:20px;margin-top:36px}
.lp .art-big{background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 6px 24px rgba(11,42,91,.07);cursor:pointer;text-align:left;border:0;padding:0;font:inherit;color:inherit}
.lp .art-big img{width:100%;aspect-ratio:1200/630;object-fit:cover;display:block}
.lp .art-big .in{padding:22px 26px 26px}
.lp .art-big h3{font-size:26px;line-height:1.2;margin:8px 0 10px;letter-spacing:-.5px}
.lp .art-big p{color:var(--gr);font-size:15px;line-height:1.5;margin:0}
.lp .art-list{display:flex;flex-direction:column;gap:12px}
.lp .art-row{display:flex;gap:14px;align-items:center;background:var(--bg);border-radius:18px;padding:12px;cursor:pointer;border:0;text-align:left;font:inherit;color:inherit;width:100%}
.lp .art-row img{width:128px;height:67px;border-radius:12px;object-fit:cover;flex-shrink:0}
.lp .art-row h4{font-size:16px;line-height:1.3;margin:0 0 4px}
.lp .meta{font-size:12px;font-weight:700;color:var(--bl);letter-spacing:.04em;text-transform:uppercase}
.lp .meta span{color:var(--gr);font-weight:600}
.lp .faq{margin-top:30px;display:flex;flex-direction:column;gap:10px}
.lp .faq details{background:var(--bg);border-radius:16px;padding:16px 20px}
.lp .faq summary{font-weight:700;font-size:17px;cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:12px}
.lp .faq summary::-webkit-details-marker{display:none}
.lp .faq summary:after{content:"+";color:var(--bl);font-size:22px;line-height:1}
.lp .faq details[open] summary:after{content:"−"}
.lp .faq p{color:var(--gr);margin:10px 0 0;line-height:1.55}
.lp .foot{display:grid;grid-template-columns:1.3fr 1fr 1fr 1.2fr;gap:32px;padding:56px 0 32px}
.lp .foot h5{font-size:16px;margin:0 0 14px}
.lp .foot ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.lp .foot li button,.lp .foot li a{background:none;border:0;padding:0;font:500 15px Inter,sans-serif;color:var(--nv);cursor:pointer;text-decoration:none;text-align:left}
.lp .foot li button:hover,.lp .foot li a:hover{color:var(--bl)}
.lp .foot .about{color:var(--gr);font-size:14px;line-height:1.6;margin:14px 0 0}
.lp .bottom{border-top:1px solid #E3EAF5;padding:20px 0 40px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--gr);font-size:13px}
.lp .article{max-width:760px;margin:0 auto;padding:40px 24px 64px}
.lp .article .cover{width:100%;border-radius:24px;display:block;margin:20px 0 28px}
.lp .article h1{font-size:44px;line-height:1.1;letter-spacing:-1.2px;margin:14px 0 0}
.lp .article .perex{font-size:19px;line-height:1.55;color:var(--gr);margin:16px 0 0}
.lp .article h2{font-size:24px;margin:30px 0 8px;letter-spacing:-.4px}
.lp .article p{font-size:17px;line-height:1.7;margin:0 0 12px}
.lp .article .tip{display:flex;gap:14px;align-items:center;background:var(--lb);border-radius:18px;padding:16px;margin-top:26px}
.lp .article .tip img{width:64px;height:64px;border-radius:50%;object-fit:cover;flex-shrink:0;background:#E9F2FD}
.lp .article .tip p{margin:0;font-size:16px}
.lp .back{background:none;border:0;color:var(--gr);font:600 15px Inter,sans-serif;cursor:pointer;padding:0}
.lp .cookie{position:fixed;left:16px;right:16px;bottom:16px;z-index:50;max-width:560px;margin:0 auto;background:#fff;border-radius:20px;box-shadow:0 16px 50px rgba(11,42,91,.22);padding:20px 22px}
.lp .cookie h6{font-size:17px;margin:0 0 6px}
.lp .cookie p{margin:0;color:var(--gr);font-size:14px;line-height:1.5}
.lp .cookie .row{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}
.lp .cookie .opt{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-top:1px solid #E3EAF5;font-size:14px}
.lp .cookie .opt:first-of-type{margin-top:12px}
.lp .switch{width:42px;height:24px;border-radius:12px;background:#DCE6F5;position:relative;border:0;cursor:pointer;flex-shrink:0}
.lp .switch.on{background:var(--bl)}
.lp .switch i{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .15s}
.lp .switch.on i{left:21px}
.lp .switch:disabled{opacity:.6;cursor:default}
.lp .legal{max-width:760px;margin:0 auto;padding:40px 24px 64px}
.lp .legal h1{font-size:40px;letter-spacing:-1px;margin:14px 0 8px}
.lp .legal h2{font-size:20px;margin:26px 0 8px}
.lp .legal p,.lp .legal li{font-size:16px;line-height:1.65;color:#2A3F66}
@media (max-width:980px){.lp .art-grid{grid-template-columns:1fr}.lp .foot{grid-template-columns:1fr 1fr}}
@media (max-width:600px){.lp .foot{grid-template-columns:1fr}.lp .article h1{font-size:32px}.lp .art-row img{width:104px;height:55px}}
.lp .price{background:var(--bg);border-radius:32px;padding:40px}
.lp .plans{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:28px}
.lp .plan{background:#fff;border-radius:22px;padding:24px;box-shadow:0 4px 18px rgba(11,42,91,.05);position:relative}
.lp .plan.main{background:var(--bl);color:#fff}
.lp .plan small{display:block;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--gr)}
.lp .plan.main small{color:rgba(255,255,255,.8)}
.lp .plan .amt{font-size:52px;font-weight:800;letter-spacing:-1.5px;margin:6px 0 0;line-height:1.05}
.lp .plan .per{font-size:13px;color:var(--gr);margin:6px 0 0}
.lp .plan.main .per{color:rgba(255,255,255,.8)}
.lp .plan hr{border:0;border-top:1px solid #E3EAF5;margin:18px 0}
.lp .plan.main hr{border-top-color:rgba(255,255,255,.25)}
.lp .plan ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;font-size:15px}
.lp .plan li{display:flex;gap:10px;align-items:flex-start}
.lp .plan li:before{content:"✓";color:var(--bl);font-weight:800}
.lp .plan.main li:before{color:#fff}
.lp .badge{position:absolute;top:18px;right:18px;background:#1E9E55;color:#fff;font-size:11px;font-weight:800;letter-spacing:.06em;border-radius:999px;padding:5px 10px}
.lp .plan .btn{width:100%;margin-top:22px}
.lp .plan.main .btn{background:#fff;color:var(--bl)}
.lp .strip{margin-top:16px;background:var(--lb);border-radius:16px;padding:14px;text-align:center;font-weight:700;font-size:15px}
@media (max-width:900px){.lp .plans{grid-template-columns:1fr}.lp .price{padding:24px}}
.lp .contact{background:var(--bl);color:#fff;border-radius:24px;padding:22px;display:flex;flex-direction:column;gap:4px}
.lp .contact img{width:52px;height:52px;border-radius:50%;object-fit:cover;background:#E9F2FD;flex-shrink:0;box-shadow:0 0 0 3px rgba(255,255,255,.3)}
.lp .contact p{margin:10px 0 14px;opacity:.9;font-size:14px;line-height:1.5}
.lp .contact .mail{display:flex;align-items:center;justify-content:center;gap:8px;background:#fff;color:var(--bl);text-decoration:none;font-size:15px;padding:12px 16px}
.lp .phones{position:relative;height:640px}
.lp .phones{display:flex;align-items:center;justify-content:center}
.lp .phones .tel{width:118%;max-width:none;max-height:100%;object-fit:contain;filter:drop-shadow(0 34px 44px rgba(11,42,91,.22));animation:lpFloat 6s ease-in-out infinite}
@media (max-width:900px){.lp .phones{height:auto}.lp .phones .tel{width:100%}}

/* motion */
@keyframes lpUp{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:none}}
@keyframes lpIn{from{opacity:0;transform:translateX(40px) scale(.96)}to{opacity:1;transform:none}}
@keyframes lpPop{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:none}}
@keyframes lpFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
@keyframes lpBob{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-8px) rotate(.6deg)}}
@keyframes lpBar{from{width:0}}
@keyframes lpGlow{0%,100%{box-shadow:0 0 0 0 rgba(10,111,230,.35)}50%{box-shadow:0 0 0 10px rgba(10,111,230,0)}}
.lp .hgrid h1{animation:lpUp .8s cubic-bezier(.2,.7,.2,1) both}
.lp .hgrid .lead{animation:lpUp .8s .12s cubic-bezier(.2,.7,.2,1) both}
.lp .hgrid .cta{animation:lpUp .8s .24s cubic-bezier(.2,.7,.2,1) both}
.lp .hgrid .trust{animation:lpUp .8s .36s cubic-bezier(.2,.7,.2,1) both}
.lp .blob{animation:lpPop .9s .1s cubic-bezier(.2,.7,.2,1) both}
.lp .blob img{animation:lpBob 5s 1s ease-in-out infinite;transform-origin:50% 100%}
.lp .card.c1{animation:lpIn .7s .45s cubic-bezier(.2,.7,.2,1) both,lpFloat 5.5s 1.2s ease-in-out infinite}
.lp .card.c2{animation:lpIn .7s .6s cubic-bezier(.2,.7,.2,1) both,lpFloat 6.5s 1.4s ease-in-out infinite}
.lp .card.c3{animation:lpIn .7s .75s cubic-bezier(.2,.7,.2,1) both,lpFloat 6s 1.6s ease-in-out infinite}
.lp .card .bar i{animation:lpBar 1.4s 1s cubic-bezier(.2,.7,.2,1) both}
.lp .trust .dot{animation:lpGlow 2.2s ease-in-out infinite}
.lp .btn{transition:transform .2s ease,box-shadow .2s ease,background .2s}
.lp .btn:hover{transform:translateY(-2px)}
.lp .btn.p:hover{box-shadow:0 12px 26px rgba(10,111,230,.32)}
.lp .f{transition:transform .3s ease,box-shadow .3s ease}
.lp .f:hover{transform:translateY(-6px);box-shadow:0 18px 40px rgba(11,42,91,.10)}
.lp .f:hover .n{transform:scale(1.15) rotate(-6deg)}
.lp .plan{transition:transform .3s ease,box-shadow .3s ease}
.lp .plan:hover{transform:translateY(-6px)}
.lp .rv{opacity:0;transform:translateY(34px);transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .8s cubic-bezier(.2,.7,.2,1)}
.lp .rv.in{opacity:1;transform:none}
.lp .f.rv.in:hover,.lp .plan.rv.in:hover{transform:translateY(-6px)}
.lp .f.rv,.lp .plan.rv{transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .5s cubic-bezier(.2,.7,.2,1),box-shadow .3s ease}
@media (prefers-reduced-motion:reduce){.lp *,.lp *:before{animation:none!important;transition:none!important}.lp .rv{opacity:1;transform:none}}
.lp .ph{position:absolute;width:220px;padding:9px;border-radius:52px;background:#0F1626;box-shadow:inset 0 0 0 1.5px #3A4458,0 0 0 1px rgba(255,255,255,.6),0 30px 60px rgba(11,42,91,.28)}
.lp .ph:before{content:"";position:absolute;top:19px;left:50%;transform:translateX(-50%);width:74px;height:22px;border-radius:12px;background:#0F1626;z-index:2}
.lp .ph img{width:100%;display:block;border-radius:43px}
.lp .ph1{left:calc(50% - 220px + 8px);top:50px;z-index:2}
.lp .ph2{left:calc(50% + 6px);top:80px;z-index:1;transform:scale(.94);transform-origin:top left;opacity:.97}
@media (max-width:600px){.lp .ph{width:170px;padding:7px;border-radius:38px}.lp .ph img{border-radius:31px}.lp .ph:before{top:14px;width:54px;height:16px}.lp .ph1{left:calc(50% - 170px + 6px);top:40px}.lp .ph2{left:calc(50% + 2px);top:64px}}
`;


const COOKIE_KEY = "spay-cookie-consent";
function nb(text) {
  // Pevná mezera za jednopísmennými slovy, aby nezůstávala na konci řádku.
  return String(text).replace(/(^|[\s(„])([vVkKsSzZoOuUiIaA]) (?=\S)/g, "$1$2\u00a0");
}

function CookieBar({ open, onClose }) {
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  if (!open) return null;
  const save = (value) => {
    try { localStorage.setItem(COOKIE_KEY, JSON.stringify({ necessary: true, analytics: value, at: new Date().toISOString() })); } catch {}
    onClose();
  };
  return (
    <div className="cookie" role="dialog" aria-label="Nastavení cookies">
      <h6>Používáme cookies 🍪</h6>
      <p>{nb("Spay používá jen nezbytné cookies a úložiště prohlížeče, aby fungovalo přihlášení a tvoje nastavení. Analytické cookies zatím nepoužíváme, ale můžeš si dopředu vybrat, jestli s nimi souhlasíš.")}</p>
      {settings && (
        <div>
          <div className="opt"><span><b>Nezbytné</b><br /><span style={{ color: "var(--gr)" }}>Přihlášení, tmavý režim, tvoje volby</span></span><button className="switch on" disabled aria-label="Nezbytné cookies jsou vždy zapnuté"><i /></button></div>
          <div className="opt"><span><b>Analytické</b><br /><span style={{ color: "var(--gr)" }}>Anonymní statistiky návštěvnosti</span></span><button className={`switch${analytics ? " on" : ""}`} onClick={() => setAnalytics((v) => !v)} aria-label="Přepnout analytické cookies"><i /></button></div>
        </div>
      )}
      <div className="row">
        {settings ? (
          <button className="btn p" onClick={() => save(analytics)}>Uložit volbu</button>
        ) : (
          <>
            <button className="btn g" onClick={() => setSettings(true)}>Nastavení</button>
            <button className="btn o" onClick={() => save(false)}>Jen nezbytné</button>
            <button className="btn p" onClick={() => save(true)}>Přijmout vše</button>
          </>
        )}
      </div>
    </div>
  );
}

function ArticleView({ a, go, onSignUp }) {
  return (
    <article className="article">
      <button className="back" onClick={() => go("#poradna")}>← Zpět na Poradnu</button>
      <div className="meta" style={{ marginTop: 22 }}>{a.tag} <span>· {a.date} · {a.read} čtení</span></div>
      <h1>{nb(a.title)}</h1>
      <p className="perex">{nb(a.perex)}</p>
      <img className="cover" src={`/clanky/${a.slug}.webp`} alt="" />
      {a.body.map(([type, text], i) => {
        if (type === "h") return <h2 key={i}>{nb(text)}</h2>;
        if (type === "tip") return (
          <div className="tip" key={i}><img loading="lazy" decoding="async" src={`/avatar/${visitorPrefix()}skace.webp`} alt="" /><p><b>Tip od Spay:</b> {nb(text)}</p></div>
        );
        return <p key={i}>{nb(text)}</p>;
      })}
      <div className="band" style={{ marginTop: 40, padding: 32 }}>
        <div><h2 style={{ color: "#fff", margin: "0 0 6px", fontSize: 28 }}>Měj směny i výplatu pod kontrolou.</h2><p>{nb("Spay je pro studenty zdarma.")}</p></div>
        <button className="btn" onClick={onSignUp}>Založit účet zdarma</button>
      </div>
      <p style={{ fontSize: 13, color: "var(--gr)", marginTop: 24 }}>{nb("Článek má informativní charakter a nenahrazuje odbornou daňovou ani právní radu. Aktuální částky si vždy ověř u zaměstnavatele nebo na webu státní správy.")}</p>
    </article>
  );
}

function LegalView({ kind, go, openCookies }) {
  const terms = kind === "podminky";
  return (
    <div className="legal">
      <button className="back" onClick={() => go("")}>← Zpět na úvod</button>
      {terms ? (
        <>
          <h1>Podmínky používání</h1>
          <p>{nb("Spay je školní projekt Nikol a Karolíny. Aplikace slouží k osobní evidenci směn a orientačnímu výpočtu výdělku. Kontakt: info@spay.cz.")}</p>
          <h2>Co Spay je a není</h2>
          <p>{nb("Výpočty v aplikaci jsou orientační. Spay není mzdová účetní ani daňový poradce a nenese odpovědnost za rozdíly oproti skutečné výplatě. Za správnost zadaných údajů odpovídá uživatel.")}</p>
          <h2>Účet</h2>
          <p>{nb("Účet si zakládáš zdarma pomocí e-mailu a hesla. Své přihlašovací údaje nikomu neposílej. Účet můžeš kdykoli smazat sám v aplikaci v Profilu (Smazat účet) – spolu s ním smažeme i všechna tvoje data.")}</p>
          <h2>Spay Plus</h2>
          <p>{nb("Placená verze Spay Plus je zatím ve fázi návrhu a v aplikaci se neplatí. Prvních 250 uživatelů ji bude mít navždy zdarma.")}</p>
        </>
      ) : (
        <>
          <h1>Ochrana osobních údajů</h1>
          <p>{nb("Záleží nám na tom, aby tvoje data zůstala jen tvoje. Tady je přehled, co ukládáme a proč.")}</p>
          <h2>Jaké údaje ukládáme</h2>
          <ul>
            <li>{nb("e-mail a jméno, které zadáš při registraci,")}</li>
            <li>{nb("tvoje směny, zaměstnavatele a nastavení (např. avatar, tmavý režim).")}</li>
          </ul>
          <h2>Kdo data spravuje</h2>
          <p>{nb("Správcem údajů jsou autorky školního projektu Spay, Nikol a Karolína. Napsat nám můžeš na info@spay.cz.")}</p>
          <h2>Proč je zpracováváme</h2>
          <p>{nb("Údaje potřebujeme jen k tomu, aby aplikace fungovala: aby ses mohl/a přihlásit, ukládat směny a vidět výpočty. Údaje nikomu neprodáváme ani nepředáváme pro reklamu.")}</p>
          <h2>Kdo nám s tím pomáhá</h2>
          <ul>
            <li>{nb("Supabase – databáze a přihlašování (každý uživatel vidí jen svoje vlastní záznamy),")}</li>
            <li>{nb("Vercel – provoz webu a aplikace,")}</li>
            <li>{nb("Brevo – odesílání e-mailů (potvrzení registrace, obnova hesla).")}</li>
          </ul>
          <p>{nb("Některé z těchto služeb mohou data zpracovávat i mimo EU, vždy podle svých smluvních záruk pro ochranu osobních údajů.")}</p>
          <h2>Jak dlouho je uchováváme</h2>
          <p>{nb("Dokud máš účet. Když ho smažeš, smažeme i všechny tvoje směny, zaměstnavatele a nastavení.")}</p>
          <h2>Tvoje práva</h2>
          <p>{nb("Své údaje můžeš kdykoli upravit v Profilu, směny si vyexportovat do PDF nebo Excelu a účet smazat přímo v aplikaci. S čímkoli dalším nám napiš na info@spay.cz.")}</p>
          <h2>Cookies a úložiště prohlížeče</h2>
          <p>{nb("Používáme jen nezbytné cookies a úložiště prohlížeče pro přihlášení a tvoje nastavení. Analytické cookies zatím nepoužíváme. Svoji volbu můžeš kdykoli změnit.")}</p>
          <p><button className="btn o" onClick={openCookies}>Nastavení cookies</button></p>
        </>
      )}
    </div>
  );
}

function ArticlesSection({ go, all }) {
  const [first, ...rest] = ARTICLES;
  return (
    <section id="poradna" style={{ paddingTop: all ? 40 : 0 }}>
      <div className="wrap">
        {!all && <div className="eb">Poradna</div>}
        <h2>{nb("Všechno, co potřebuješ vědět o brigádách.")}</h2>
        <p className="sub">{nb("Krátké články o DPP, DPČ, daních a výplatě. Bez paragrafů a lidsky.")}</p>
        <div className="art-grid">
          <button className="art-big" onClick={() => go(`clanek/${first.slug}`)}>
            <img loading="lazy" decoding="async" src={`/clanky/${first.slug}.webp`} alt="" />
            <div className="in">
              <div className="meta">{first.tag} <span>· {first.date}</span></div>
              <h3>{nb(first.title)}</h3>
              <p>{nb(first.perex)}</p>
            </div>
          </button>
          <div className="art-list">
            {rest.map((a) => (
              <button key={a.slug} className="art-row" onClick={() => go(`clanek/${a.slug}`)}>
                <img loading="lazy" decoding="async" src={`/clanky/${a.slug}-m.webp`} alt="" />
                <div><div className="meta">{a.tag} <span>· {a.read}</span></div><h4>{nb(a.title)}</h4></div>
              </button>
            ))}
          </div>
        </div>
        <a className="more" href="/poradna" onClick={(e) => { e.preventDefault(); go("poradna"); }}>Všechny články →</a>
      </div>
    </section>
  );
}



const SITE = "https://spay-cz.vercel.app";
function parseRoute() {
  const p = window.location.pathname.replace(/\/+$/, "");
  if (p.startsWith("/clanek/")) return "clanek/" + p.slice(8);
  if (p === "/podminky" || p === "/soukromi" || PAGES.includes(p.slice(1))) return p.slice(1);
  return "";
}
function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}
function routeMeta(route) {
  if (route.startsWith("clanek/")) {
    const a = ARTICLES.find((x) => `clanek/${x.slug}` === route);
    if (a) return { title: `${a.title} | Spay`, description: a.perex, url: `${SITE}/clanek/${a.slug}` };
  }
  if (PAGE_META[route]) return { ...PAGE_META[route], url: `${SITE}/${route}` };
  if (route === "podminky") return { title: "Podmínky používání | Spay", description: "Podmínky používání aplikace Spay pro evidenci směn a výplaty.", url: `${SITE}/podminky` };
  if (route === "soukromi") return { title: "Ochrana osobních údajů | Spay", description: "Jaké údaje Spay ukládá, proč a kdo nám s tím pomáhá.", url: `${SITE}/soukromi` };
  return { title: "Spay – směny a výplata v klidu", description: "Zapiš směnu za pár vteřin a hned vidíš, kolik ti přijde. Dýška, bonusy i limity DPP a DPČ pohlídá Spay za tebe.", url: `${SITE}/` };
}

export default function Landing({ onLogin, onSignUp }) {
  const [route, setRoute] = useState(() => {
    // staré odkazy s # (#clanek/…, #podminky) převedeme na skutečné adresy
    const h = window.location.hash;
    if (h.startsWith("#clanek/") || h === "#podminky" || h === "#soukromi") history.replaceState(null, "", "/" + h.slice(1));
    return parseRoute();
  });
  const [cookieOpen, setCookieOpen] = useState(() => { try { return !localStorage.getItem(COOKIE_KEY); } catch { return true; } });
  useEffect(() => {
    const onPop = () => setRoute(parseRoute());
    const onHash = () => {
      const h = window.location.hash;
      if (h && parseRoute() !== "") { history.replaceState(null, "", "/" + h); setRoute(""); setTimeout(() => scrollToId(h.slice(1)), 80); }
      else if (h) scrollToId(h.slice(1));
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onHash);
    if (window.location.hash && parseRoute() === "") setTimeout(() => scrollToId(window.location.hash.slice(1)), 120);
    return () => { window.removeEventListener("popstate", onPop); window.removeEventListener("hashchange", onHash); };
  }, []);
  const go = (target) => {
    if (target === "") { history.pushState(null, "", "/"); setRoute(""); window.scrollTo(0, 0); return; }
    if (target.startsWith("#")) {
      if (route !== "") { history.pushState(null, "", "/" + target); setRoute(""); setTimeout(() => scrollToId(target.slice(1)), 80); }
      else { history.pushState(null, "", target); scrollToId(target.slice(1)); }
      return;
    }
    history.pushState(null, "", "/" + target);
    setRoute(target);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    const meta = routeMeta(route);
    document.title = meta.title;
    const d = document.querySelector('meta[name="description"]');
    if (d) d.setAttribute("content", meta.description);
    const c = document.querySelector('link[rel="canonical"]');
    if (c) c.setAttribute("href", meta.url);
  }, [route]);
  useEffect(() => {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sel = ".lp section .eb, .lp section h2, .lp section .sub, .lp .f, .lp .phones, .lp .plan, .lp .price, .lp .strip, .lp .faq details, .lp .art, .lp .band, .lp .foot > *, .lp .cover, .lp .perex";
    const els = Array.from(document.querySelectorAll(sel)).filter((el) => !el.closest(".hero"));
    els.forEach((el) => {
      el.classList.add("rv");
      const sibs = Array.from(el.parentElement.children).filter((c) => c.matches(sel));
      el.style.transitionDelay = `${Math.min(sibs.indexOf(el), 5) * 90}ms`;
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { const t = e.target; t.classList.add("in"); io.unobserve(t); setTimeout(() => { t.style.transitionDelay = ""; }, 1400); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [route]);

  const article = route.startsWith("clanek/") ? ARTICLES.find((a) => `clanek/${a.slug}` === route) : null;
  const legal = route === "podminky" || route === "soukromi" ? route : null;
  const page = PAGES.includes(route) ? route : null;
  const L = (to, label, cls) => <a className={cls} href={"/" + to} onClick={(e) => { e.preventDefault(); go(to); }}>{label}</a>;

  return (
    <div className="lp">
      <style>{css + PAGES_CSS}</style>
      <div className="hero">
        <div className="wrap">
          <header>
            <div className="nav">
              <button className="logo" onClick={() => go("")} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: "inherit", font: "inherit" }}><i>Spay</i>Spay</button>
              <nav className="links">
                {L("funkce", "Funkce")}
                {L("kalkulacka", "Kalkulačka")}
                {L("poradna", "Poradna")}
                {L("cenik", "Ceník")}
                {L("o-nas", "O nás")}
              </nav>
              <div className="right">
                <div className="lang" data-no-i18n role="group" aria-label="Jazyk / Language">
                  {[["cs", "CZ"], ["sk", "SK"]].map(([l, t]) => <button key={l} type="button" aria-pressed={LANG === l} className={LANG === l ? "on" : ""} onClick={() => LANG !== l && setLang(l)}>{t}</button>)}
                </div>
                <button className="btn p top" onClick={onSignUp}>Založit účet zdarma</button>
                <button className="btn g" onClick={onLogin}>Přihlásit se</button>
              </div>
            </div>
          </header>

          {!article && !legal && !page && (<div className="hgrid">
            <div>
              <h1>Směny,<br />výplata a limity. <span>Konečně v klidu.</span></h1>
              <p className="lead">Zapiš směnu za pár vteřin a hned vidíš, kolik ti přijde.<br />Dýška, bonusy i limity DPP a DPČ pohlídá Spay za tebe.</p>
              <div className="cta">
                <button className="btn p" onClick={onSignUp}>Začít zdarma</button>
                <a href="#funkce" className="btn o" style={{ textDecoration: "none" }}>Jak to funguje</a>
              </div>
              <div className="trust"><span className="dot" /><span><b>Prvních 250 uživatelů</b> dostane Spay Plus navždy zdarma</span></div>
            </div>
            <div className="stage">
              <div className="blob"><img src={`/maskot/${visitorPrefix()}hero_ukazuje.webp`} alt="Ambasador Spay" /></div>
              <div className="card c1"><small>Tento měsíc</small><div className="v">12 480 Kč</div><div className="s">14 směn · 86 h</div></div>
              <div className="card c2"><small>Limit DPP</small><div className="v">zbývá 2 300 Kč</div><div className="bar"><i /></div><div className="s">do limitu bez odvodů</div></div>
              <div className="card c3"><small>Další směna</small><div className="v">Út 14:00</div><span className="pill">Kavárna · 6 h</span></div>
            </div>
          </div>)}
        </div>
      </div>

      {article ? <ArticleView a={article} go={go} onSignUp={onSignUp} /> : page ? <SubPage page={page} go={go} onSignUp={onSignUp} /> : legal ? <LegalView kind={legal} go={go} openCookies={() => setCookieOpen(true)} /> : (<>

      <section id="funkce">
        <div className="wrap">
          <div className="eb">Co Spay umí</div>
          <h2>Všechno o brigádách na jednom místě.</h2>
          <p className="sub">Od zápisu směny až po výkaz pro účetní. Jednoduše a přehledně.</p>
          <div className="feat">
            <div className="f"><div className="n"><CalendarClock size={34} strokeWidth={1.8} /></div><h3>Směny</h3><p>Zápis za pár vteřin, kalendář a vlastní typy směn.</p></div>
            <div className="f"><div className="n"><Wallet size={34} strokeWidth={1.8} /></div><h3>Peníze</h3><p>Vidíš, kolik máš vyděláno, včetně dýška, bonusů a jídla.</p></div>
            <div className="f"><div className="n"><BriefcaseBusiness size={34} strokeWidth={1.8} /></div><h3>Práce</h3><p>Víc brigád najednou a limity DPP i DPČ pod kontrolou.</p></div>
            <div className="f"><div className="n"><FileSpreadsheet size={34} strokeWidth={1.8} /></div><h3>Data</h3><p>Export do PDF a Excelu, import z Google Sheets.</p></div>
          </div>
          {L("funkce", "Všechny funkce →", "more")}
        </div>
      </section>

      <section id="web" style={{ paddingTop: 0 }}>
        <div className="wrap split">
          <div className="phones">
            <img className="tel" loading="lazy" decoding="async" src="/landing/telefony.webp" alt="Aplikace Spay v telefonu: přihlášení, načítání a přehled výplaty" />
          </div>
          <div>
            <div className="eb">Bez instalace</div>
            <h2>Funguje v mobilu i na webu.</h2>
            <p className="sub">Spay otevřeš v prohlížeči a přidáš si ho na plochu jako běžnou appku.</p>
            <ul className="check"><li>Žádné stahování z obchodu</li><li>Data v bezpečí na všech zařízeních</li><li>Tmavý režim pro noční směny</li></ul>
          </div>
        </div>
      </section>

      <ArticlesSection go={go} />

      <section id="dotazy">
        <div className="wrap">
          <div className="eb">Časté dotazy</div>
          <h2>Na co se nejčastěji ptáte.</h2>
          <div className="faq">
            {FAQ.map(([q, a]) => (
              <details key={q}><summary>{nb(q)}</summary><p>{nb(a)}</p></details>
            ))}
          </div>
        </div>
      </section>

      <section id="ceny" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="price">
            <div className="eb">Ceník</div>
            <h2>Ceny a předplatné.</h2>
            <p className="sub">Pro studenty zdarma. Ostatní si vyberou měsíční nebo roční předplatné.</p>
            <PricingPlans onSignUp={onSignUp} />
            {L("cenik", "Porovnání a dotazy k ceně →", "more")}
          </div>
        </div>
      </section>
      </>)}

      <div style={{ background: "var(--bg)" }}>
        <div className="wrap">
          <div className="foot">
            <div>
              <div className="logo"><i>Spay</i>Spay</div>
              <p className="about">Aplikace pro studenty a brigádníky na evidenci směn, výplaty a limitů DPP i DPČ. Školní projekt Nikol a Karolíny.</p>
            </div>
            <div>
              <h5>Spay</h5>
              <ul>
                <li>{L("funkce", "Funkce")}</li>
                <li>{L("kalkulacka", "Kalkulačka DPP/DPČ")}</li>
                <li>{L("poradna", "Poradna")}</li>
                <li>{L("cenik", "Ceník")}</li>
                <li>{L("o-nas", "O nás")}</li>
                <li>{L("kontakt", "Kontakt")}</li>
              </ul>
            </div>
            <div>
              <h5>Informace</h5>
              <ul>
                <li><button onClick={() => go("podminky")}>Podmínky používání</button></li>
                <li><button onClick={() => go("soukromi")}>Ochrana osobních údajů</button></li>
                <li><button onClick={() => setCookieOpen(true)}>Nastavení cookies</button></li>
              </ul>
            </div>
            <div className="contact">
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <img loading="lazy" decoding="async" src={`/avatar/${visitorPrefix()}skace.webp`} alt="" />
                <b style={{ fontSize: 18 }}>Máš dotaz?</b>
              </div>
              <p>Napiš nám a ozveme se co nejdřív.</p>
              <a className="btn mail" href="mailto:info@spay.cz">info@spay.cz</a>
            </div>
          </div>
          <div className="bottom"><span>© 2027 Tým Spay</span><span>školní projekt</span></div>
        </div>
      </div>

      <CookieBar open={cookieOpen} onClose={() => setCookieOpen(false)} />
    </div>
  );
}
