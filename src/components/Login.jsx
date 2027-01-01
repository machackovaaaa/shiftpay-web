import React, { useState } from "react";
import { supabase, setRemember } from "../lib/supabase";
import { Eye, EyeOff, Check } from "lucide-react";
import { visitorPrefix } from "../lib/mascot";

const FONT = "'Inter', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
const C = {
  ink: "#0B2A5B",
  sub: "#5A6B86",
  line: "#DCE6F5",
  soft: "#F4F8FF",
  blue: "#0A6FE6",
  red: "#D64545",
  green: "#1E9E55",
};

export default function Login({ onBack, initialMode = "signIn" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRem] = useState(() => { try { return localStorage.getItem("spay-remember") !== "0"; } catch { return true; } });
  const girl = visitorPrefix() === "h_";
  const [fullName, setFullName] = useState("");
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError("");
    setSuccess("");

    if (!email || !password) {
      setError("Vyplň e-mail a heslo.");
      return;
    }

    if (mode === "signUp" && !fullName.trim()) {
      setError("Vyplň i své jméno.");
      return;
    }

    setLoading(true);

    const { error: authError } =
      mode === "signIn"
        ? (setRemember(remember), await supabase.auth.signInWithPassword({ email, password }))
        : await supabase.auth.signUp({
            email,
            password,
            options: { data: { full_name: fullName.trim(), onboarding_completed: false } },
          });

    setLoading(false);

    if (authError) {
      const message = (authError.message || "").toLowerCase();

      if (mode === "signIn" && (message.includes("invalid login credentials") || message.includes("invalid credentials"))) {
        setError("Nesprávné heslo.");
      } else if (mode === "signIn" && message.includes("email not confirmed")) {
        setError("Nejdřív potvrď svůj e-mail.");
      } else if (mode === "signUp" && message.includes("already registered")) {
        setError("Účet s tímto e-mailem už existuje.");
      } else {
        setError("Něco se nepovedlo. Zkus to prosím znovu.");
      }
    } else if (mode === "signUp") {
      setSuccess("Účet vytvořen. Zkontroluj e-mail a pak se přihlas.");
    }
  };

  const sendPasswordReset = async () => {
    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("Nejdřív napiš svůj e-mail.");
      return;
    }

    setLoading(true);

    const redirectTo = `${window.location.origin}/?reset-password=1`;

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo }
    );

    setLoading(false);

    if (resetError) {
      const msg = (resetError.message || "").toLowerCase();
      setError(msg.includes("rate") || resetError.status === 429
        ? "Poslali jsme už hodně e-mailů za sebou. Zkus to prosím za chvíli znovu."
        : "E-mail se teď nepodařilo odeslat. Zkus to prosím později, případně nám napiš na\u00a0info@spay.cz.");
      return;
    }

    setSuccess("Poslali jsme ti e-mail s odkazem pro nastavení nového hesla.");
    setMode("signIn");
  };

  const isForgot = mode === "forgot";
  const isSignUp = mode === "signUp";
  const title = isForgot ? "Obnovit heslo." : isSignUp ? "Založ si účet." : "Vítej zpátky.";
  const subtitle = isForgot
    ? "Napiš e-mail ke svému účtu a pošleme ti odkaz pro nové heslo."
    : isSignUp
    ? "Pár vteřin a máš směny i výplatu pod kontrolou."
    : `Přihlas se a podívej se, kolik sis ${girl ? "vydělala" : "vydělal"}.`;

  const input = (props) => (
    <input
      {...props}
      onChange={(e) => { props.onChange(e); setError(""); setSuccess(""); }}
      onKeyDown={(e) => { if (e.key === "Enter") (isForgot ? sendPasswordReset : submit)(); }}
      style={{
        width: "100%", height: 50, borderRadius: 14, border: `1.5px solid ${C.line}`, background: C.soft,
        padding: props.type === "password" || (props.type === "text" && props.autoComplete?.includes("password")) ? "0 48px 0 14px" : "0 14px", fontSize: 16, color: C.ink, fontFamily: FONT, outline: "none", boxSizing: "border-box",
      }}
      onFocus={(e) => { e.target.style.borderColor = C.blue; e.target.style.background = "#fff"; }}
      onBlur={(e) => { e.target.style.borderColor = C.line; e.target.style.background = C.soft; }}
    />
  );
  const label = (text) => <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: C.ink, margin: "16px 0 6px" }}>{text}</label>;

  return (
    <div style={{ minHeight: "100vh", background: "#fff", fontFamily: FONT, color: C.ink, display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: 440, padding: "calc(env(safe-area-inset-top) + 14px) 16px calc(env(safe-area-inset-bottom) + 32px)", boxSizing: "border-box" }}>
        {onBack && (
          <button onClick={onBack} style={{ background: "none", border: "none", color: C.sub, fontSize: 14, fontWeight: 600, fontFamily: FONT, cursor: "pointer", padding: "4px 4px 10px" }}>← Zpět</button>
        )}
        <div style={{ position: "relative", height: 250, borderRadius: 30, background: "#E9F2FD", overflow: "hidden" }}>
          <style>{`
            @keyframes spWave { 0% { transform: rotate(0deg) } 14% { transform: rotate(-13deg) } 30% { transform: rotate(7deg) } 46% { transform: rotate(-13deg) } 62% { transform: rotate(7deg) } 80% { transform: rotate(-2deg) } 100% { transform: rotate(0deg) } }
            @keyframes spTilt { 0% { transform: rotate(0deg) } 22% { transform: rotate(-3deg) } 72% { transform: rotate(-3deg) } 100% { transform: rotate(0deg) } }
            .sp-hello { position: absolute; left: 0; top: 0; width: 100%; aspect-ratio: 1 / 1; }
            .sp-hello img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; user-select: none; -webkit-user-drag: none; }
            .sp-hello .sp-arm { animation: spWave 1.8s cubic-bezier(.45,.05,.35,1) .35s both; will-change: transform; }
            .sp-hello .sp-head { animation: spTilt 1.8s ease-in-out .35s both; will-change: transform; }
            @media (prefers-reduced-motion: reduce) { .sp-hello .sp-arm, .sp-hello .sp-head { animation: none; } }
          `}</style>
          {(() => {
            const P = visitorPrefix();
            const o = P === "h_" ? { elbow: "25.49% 83.62%", neck: "51.52% 49.21%" } : { elbow: "23.44% 81.05%", neck: "48.69% 49.58%" };
            return (
              <div className="sp-hello" role="img" aria-label="Ambasador Spay mává">
                <img src={`/maskot/${P}login_base.webp`} alt="" />
                <img className="sp-head" src={`/maskot/${P}login_head.webp`} alt="" style={{ transformOrigin: o.neck }} />
                <img className="sp-arm" src={`/maskot/${P}login_arm.webp`} alt="" style={{ transformOrigin: o.elbow }} />
              </div>
            );
          })()}
        </div>

        <div style={{ padding: "22px 8px 0" }}>
          <p style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em", margin: 0 }}>{title}</p>
          <p style={{ fontSize: 15, color: C.sub, margin: "6px 0 0", lineHeight: 1.45 }}>{subtitle}</p>

          {isSignUp && (<>{label("Jméno")}{input({ type: "text", placeholder: "Tvoje jméno", value: fullName, onChange: (e) => setFullName(e.target.value), autoComplete: "name" })}</>)}
          {label("E-mail")}
          {input({ type: "email", placeholder: "tvuj@email.cz", value: email, onChange: (e) => setEmail(e.target.value), autoComplete: "email" })}
          {!isForgot && (<>{label("Heslo")}
            <div style={{ position: "relative" }}>
              {input({ type: showPw ? "text" : "password", placeholder: "••••••••", value: password, onChange: (e) => setPassword(e.target.value), autoComplete: isSignUp ? "new-password" : "current-password" })}
              <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Skrýt heslo" : "Zobrazit heslo"} title={showPw ? "Skrýt heslo" : "Zobrazit heslo"} style={{ position: "absolute", right: 6, top: 5, width: 40, height: 40, border: "none", background: "none", color: C.sub, cursor: "pointer", display: "grid", placeItems: "center", borderRadius: 10 }}>
                {showPw ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </>)}

          {mode === "signIn" && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12, gap: 10 }}>
              <button type="button" role="checkbox" aria-checked={remember} onClick={() => setRem((v) => !v)} style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: FONT, fontSize: 13, fontWeight: 600, color: C.ink }}>
                <span style={{ width: 20, height: 20, borderRadius: 6, border: `1.5px solid ${remember ? C.blue : C.line}`, background: remember ? C.blue : "#fff", display: "grid", placeItems: "center", flexShrink: 0 }}>{remember && <Check size={14} color="#fff" strokeWidth={3} />}</span>
                {girl ? "Zůstat přihlášená" : "Zůstat přihlášený"}
              </button>
              <button onClick={() => { setMode("forgot"); setError(""); setSuccess(""); }} style={{ background: "none", border: "none", color: C.blue, fontSize: 13, fontWeight: 600, fontFamily: FONT, cursor: "pointer", padding: 0 }}>Zapomenuté heslo?</button>
            </div>
          )}

          {error && <p style={{ fontSize: 13, color: C.red, margin: "12px 0 0" }}>{error}</p>}
          {success && <p style={{ fontSize: 13, color: C.green, margin: "12px 0 0" }}>{success}</p>}

          <button
            onClick={isForgot ? sendPasswordReset : submit}
            disabled={loading}
            style={{ width: "100%", height: 54, marginTop: 20, borderRadius: 15, border: "none", background: C.blue, color: "#fff", fontSize: 16, fontWeight: 700, fontFamily: FONT, cursor: loading ? "default" : "pointer", opacity: loading ? 0.7 : 1, boxShadow: "0 10px 22px rgba(10,111,230,0.28)" }}
          >
            {loading ? "Chvilku…" : isForgot ? "Poslat odkaz" : isSignUp ? "Vytvořit účet" : "Přihlásit se"}
          </button>

          <p style={{ textAlign: "center", fontSize: 14, color: C.sub, margin: "20px 0 0" }}>
            {isForgot ? (girl ? "Vzpomněla sis? " : "Vzpomněl sis? ") : isSignUp ? "Už máš účet? " : "Nemáš účet? "}
            <button
              onClick={() => { setMode(isForgot ? "signIn" : isSignUp ? "signIn" : "signUp"); setError(""); setSuccess(""); }}
              style={{ background: "none", border: "none", color: C.blue, fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer", padding: 0 }}
            >
              {isForgot ? "Přihlásit se" : isSignUp ? "Přihlásit se" : "Zaregistruj se zdarma"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
