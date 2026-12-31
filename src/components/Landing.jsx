import React from "react";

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
.lp .blob img{width:100%;height:100%;object-fit:cover;object-position:top}
.lp .card{position:absolute;right:0;background:#fff;border-radius:16px;box-shadow:0 10px 30px rgba(11,42,91,.12);padding:14px 16px;width:250px}
.lp .card small{display:block;font-size:11px;letter-spacing:.08em;font-weight:700;color:var(--gr);text-transform:uppercase}
.lp .card .v{font-size:24px;font-weight:800;margin-top:4px}
.lp .card .s{font-size:13px;color:var(--gr);margin-top:2px}
.lp .bar{height:8px;border-radius:5px;background:var(--lb);margin-top:10px;overflow:hidden}.lp .bar i{display:block;height:100%;width:81%;background:var(--bl)}
.lp .c1{top:40px}.lp .c2{top:190px;right:-20px}.lp .c3{top:340px}
.lp .pill{display:inline-block;background:var(--lb);color:var(--bl);font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;margin-top:8px}
.lp section{padding:72px 0}
.lp .eb{font-size:13px;letter-spacing:.12em;font-weight:700;color:var(--bl);text-transform:uppercase}
.lp h2{font-size:42px;letter-spacing:-1.2px;margin:10px 0 12px;font-weight:800;line-height:1.1}
.lp .sub{font-size:18px;color:var(--gr);max-width:620px;margin:0;line-height:1.5}
.lp .feat{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:40px}
.lp .f{background:var(--bg);border-radius:22px;padding:26px}
.lp .f .n{width:44px;height:44px;border-radius:12px;background:var(--bl);color:#fff;display:grid;place-items:center;font-weight:800}
.lp .f h3{font-size:20px;margin:18px 0 8px}.lp .f p{font-size:15px;color:var(--gr);line-height:1.5;margin:0}
.lp .split{display:grid;grid-template-columns:1fr 1fr;gap:60px;align-items:center}
.lp .phones{position:relative;height:520px;background:var(--lb);border-radius:36px;overflow:hidden}
.lp .ph{position:absolute;width:230px;padding:7px;border-radius:46px;background:linear-gradient(145deg,#1a3c75,#0B2A5B);box-shadow:0 24px 50px rgba(11,42,91,.22)}
.lp .ph img{width:100%;display:block;border-radius:39px}
.lp .ph1{left:12%;top:44px;transform:rotate(-4deg)}.lp .ph2{left:50%;top:84px;transform:rotate(4deg)}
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
  .lp .phones{height:440px}.lp .ph{width:180px}.lp .ph1{left:4%}.lp .ph2{left:46%}
  .lp .band{flex-direction:column;align-items:flex-start;padding:32px}
  .lp section{padding:52px 0}
}
`;

export default function Landing({ onLogin, onSignUp }) {
  return (
    <div className="lp">
      <style>{css}</style>
      <div className="hero">
        <div className="wrap">
          <header>
            <div className="nav">
              <div className="logo"><i>Spay</i>Spay</div>
              <nav className="links">
                <a href="#funkce">Funkce</a>
                <a href="#web">Bez instalace</a>
                <a href="#ceny">Ceny</a>
              </nav>
              <div className="right">
                <button className="btn p top" onClick={onSignUp}>Založit účet zdarma</button>
                <button className="btn g" onClick={onLogin}>Přihlásit se</button>
              </div>
            </div>
          </header>

          <div className="hgrid">
            <div>
              <h1>Směny, výplata a limity. <span>Konečně v klidu.</span></h1>
              <p className="lead">Zapiš směnu za pár vteřin a hned víš, kolik ti přijde. Spay hlídá limity DPP i DPČ, dýška i bonusy – bez Excelu a papírků.</p>
              <div className="cta">
                <button className="btn p" onClick={onSignUp}>Začít zdarma</button>
                <a href="#funkce" className="btn o" style={{ textDecoration: "none" }}>Jak to funguje</a>
              </div>
              <div className="trust"><span className="dot" /><span><b>Prvních 250 uživatelů</b> má Spay Plus navždy zdarma</span></div>
            </div>
            <div className="stage">
              <div className="blob"><img src="/maskot/ukazuje.png" alt="Ambasador Spay" /></div>
              <div className="card c1"><small>Tento měsíc</small><div className="v">12 480 Kč</div><div className="s">14 směn · 86 h</div></div>
              <div className="card c2"><small>Limit DPP</small><div className="v">zbývá 2 300 Kč</div><div className="bar"><i /></div><div className="s">do limitu bez odvodů</div></div>
              <div className="card c3"><small>Další směna</small><div className="v">Út 14:00</div><span className="pill">Kavárna · 6 h</span></div>
            </div>
          </div>
        </div>
      </div>

      <section id="funkce">
        <div className="wrap">
          <div className="eb">Co Spay umí</div>
          <h2>Všechno k brigádě na jednom místě.</h2>
          <p className="sub">Od zápisu směny po export pro účetní. Jednoduše, přehledně a v klidu.</p>
          <div className="feat">
            <div className="f"><div className="n">01</div><h3>Směny</h3><p>Zápis za pár vteřin, kalendář a vlastní typy směn.</p></div>
            <div className="f"><div className="n">02</div><h3>Peníze</h3><p>Výdělek v reálném čase vč. dýšek, bonusů a jídla.</p></div>
            <div className="f"><div className="n">03</div><h3>Práce</h3><p>Víc brigád najednou a hlídání limitů DPP/DPČ.</p></div>
            <div className="f"><div className="n">04</div><h3>Data</h3><p>Export do PDF a Excelu, import z Google Sheets.</p></div>
          </div>
        </div>
      </section>

      <section id="web" style={{ paddingTop: 0 }}>
        <div className="wrap split">
          <div className="phones">
            <div className="ph ph1"><img src="/landing/prehled.jpg" alt="Přehled v aplikaci Spay" /></div>
            <div className="ph ph2"><img src="/landing/trendy.jpg" alt="Trendy v aplikaci Spay" /></div>
          </div>
          <div>
            <div className="eb">Bez instalace</div>
            <h2>Funguje v mobilu i na webu.</h2>
            <p className="sub">Spay je webová aplikace – otevřeš ji v prohlížeči a přidáš si ji na plochu jako appku.</p>
            <ul className="check"><li>Žádné stahování z obchodu</li><li>Data v bezpečí a synchronizovaná</li><li>Tmavý režim pro noční směny</li></ul>
          </div>
        </div>
      </section>

      <section id="ceny" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="band">
            <div><h2>Studenti mají Spay zdarma.</h2><p>Spay Plus za 99 Kč měsíčně nebo 990 Kč ročně.</p></div>
            <button className="btn" onClick={onSignUp}>Založit účet zdarma</button>
          </div>
          <footer><span>© 2026 Tým Spay · školní projekt</span><span>Funkce · Ceny · Kontakt</span></footer>
        </div>
      </section>
    </div>
  );
}
