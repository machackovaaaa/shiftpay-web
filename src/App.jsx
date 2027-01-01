import React, { useState, useEffect, useCallback } from "react";
import { Sun, Sunset, Moon, Clock, Plus, Home, Calendar, Settings as SettingsIcon, Coins, Trash2, LogOut, X, Play, Square, ChevronRight, Briefcase, Megaphone, Martini, UtensilsCrossed, Coffee, ShoppingBag, Truck, Wrench, Copy, Pencil, CircleUserRound, CalendarPlus, Globe, Share2, FileText, FileSpreadsheet, Upload, Check } from "lucide-react";
import { supabase } from "./lib/supabase";
import { localKey, shiftWarnings, isOvernight } from "./lib/shiftRules";
import { LOCALE, LANG, setLang } from "./lib/i18n";
import { computeHours, computePay, hoursForShift, payForShift, effectivePauseMin, isLiveShift, liveElapsedLabel, rawDurationLabel, fmtK, fmtH, fmtT, typeLabel } from "./lib/calc";
import Login from "./components/Login";
import Landing from "./components/Landing";
import { visitorPrefix } from "./lib/mascot";

const FONT = "'Inter', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
const C = {
  bg: "var(--sp-bg)", card: "var(--sp-card)", ink: "var(--sp-ink)", sub: "var(--sp-sub)", line: "var(--sp-line)",
  blue: "#0A6FE6", green: "#34C759", orange: "#FF9500", purple: "#5E5CE6", red: "#FF3B30",
  black: "#000000", navy: "#0B2A5B",
};
const ICONS = { Sun, Sunset, Moon, Clock };
const ICON_COLORS = { Sun: C.orange, Sunset: C.blue, Moon: C.purple, Clock: "#8E8E93" };
const EMPLOYER_ICONS = { Briefcase, Megaphone, Martini, UtensilsCrossed, Coffee, ShoppingBag, Truck, Wrench, Coins };
const JOB_POSE = { Briefcase: "kancelar", Megaphone: "marketing", Martini: "bar", UtensilsCrossed: "restaurace", Coffee: "kavarna", ShoppingBag: "prodejna", Truck: "rozvoz" };
const EMPLOYER_ICON_LABELS = { Briefcase: "Kancelář", Megaphone: "Marketing", Martini: "Barman", UtensilsCrossed: "Servírka", Coffee: "Barista", ShoppingBag: "Prodejna", Truck: "Rozvoz", Wrench: "Manuální", Coins: "Jiné" };
const EMPLOYER_COLORS = ["#0A6FE6", "#0B2A5B", "#3DA5F4", "#1E9E55", "#F2A93B", "#E5484D", "#8E6CEF", "#5A6B86"];
const DEFAULT_SHIFT_TYPES = [
  { name: "Ranní", start_time: "06:00", end_time: "14:00", pause_min: 30, surcharge_pct: 0, icon: "Sun" },
  { name: "Odpolední", start_time: "14:00", end_time: "22:00", pause_min: 30, surcharge_pct: 0, icon: "Sunset" },
  { name: "Noční", start_time: "22:00", end_time: "06:00", pause_min: 45, surcharge_pct: 15, icon: "Moon" },
];

const SHIFT_STATUSES = [
  { id: "planned", label: "Plánovaná", color: C.blue, text: "var(--sp-chip-text)", bg: "var(--sp-blue-soft)" },
  { id: "worked", label: "Odpracovaná", color: C.green, text: "var(--sp-pos-text)", bg: "var(--sp-green-soft)" },
  { id: "cancelled", label: "Zrušená", color: C.red, text: "var(--sp-loss-text)", bg: "var(--sp-red-soft)" },
];

function shiftStatusMeta(status) {
  return SHIFT_STATUSES.find((s) => s.id === status) || SHIFT_STATUSES[1];
}


const FALLBACK_EMPLOYER = { id: null, name: "Brigáda", type: "DPP", rate: 0, icon_color: "#0A6FE6" };
function fallbackShiftType(shift) {
  return { id: null, name: "Směna", start_time: shift?.custom_start_time || "00:00", end_time: shift?.custom_end_time || "00:00", pause_min: 0, surcharge_pct: 0 };
}

function resolvedShiftType(shift, shiftType) {
  if (!shiftType) return null;
  if (!shift?.custom_start_time || !shift?.custom_end_time) return shiftType;
  return {
    ...shiftType,
    start_time: shift.custom_start_time,
    end_time: shift.custom_end_time,
    pause_min: shift.pause_override_min ?? shiftType.pause_min ?? 0,
    surcharge_pct: shift.custom_surcharge_pct ?? 0,
  };
}

function shiftTitle(shift, shiftType) {
  if (shift?.custom_start_time && shift?.custom_end_time) return "Vlastní";
  return shiftType?.name || "Směna";
}


// Hranice pro odvody pojistného (zákon č. 187/2006 Sb.): DPP 25 % a DPČ 10 % průměrné mzdy, zaokrouhleno dolů na 500 Kč.
const ODVODY_HRANICE = { 2025: { DPP: 11500, DPC: 4500 }, 2026: { DPP: 12000, DPC: 4500 }, 2027: { DPP: 12500, DPC: 5000 } };
function odvodyHranice(year, type) {
  const y = ODVODY_HRANICE[year] ? year : year < 2025 ? 2025 : 2027;
  return ODVODY_HRANICE[y][type === "DPC" ? "DPC" : "DPP"];
}
// Dřívější verze ukládaly zákonnou hranici (−1 Kč) jako „vlastní“ limit – takové hodnoty nebereme jako uživatelský limit.
function isLegacyLegalLimit(v) {
  const n = Number(v);
  return Object.values(ODVODY_HRANICE).some((h) => n === h.DPP - 1);
}
const DPP_MAX_HODIN_ROCNE = 300; // zákoník práce § 75
const DPC_MAX_HODIN_TYDNE = 20; // polovina stanovené týdenní pracovní doby (§ 76), průměr za max. 52 týdnů

function consumptionDeduction(shift, employer) {
  const amount = Number(shift?.consumption_amount) || 0;
  const discount = Math.min(100, Math.max(0, Number(employer?.employee_discount_pct) || 0));
  return amount * (1 - discount / 100);
}


const inputStyle = { width: "100%", boxSizing: "border-box", border: `1.5px solid ${C.line}`, borderRadius: 14, padding: "13px 14px", fontSize: 15, fontFamily: FONT, color: C.ink, background: C.card, outline: "none" };
const selectStyle = {
  ...inputStyle,
  appearance: "none",
  WebkitAppearance: "none",
  MozAppearance: "none",
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%238A8D98' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round' fill='none'/%3E%3C/svg%3E")`,
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 12px center",
  backgroundSize: "12px 8px",
  paddingRight: 36,
};
const monthSelectStyle = {
  appearance: "none",
  WebkitAppearance: "none",
  MozAppearance: "none",
  background: "var(--sp-control)",
  border: "none",
  borderRadius: 18,
  padding: "8px 34px 8px 12px",
  fontSize: 12,
  fontWeight: 600,
  color: C.ink,
  textTransform: "capitalize",
  whiteSpace: "nowrap",
  outline: "none",
  fontFamily: FONT,
  maxWidth: 145,
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%238A8D98' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round' fill='none'/%3E%3C/svg%3E")`,
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 12px center",
  backgroundSize: "12px 8px",
};

function Field({ label, children }) {
  // Propojí popisek s polem (čtečky obrazovky, klik na popisek)
  const id = React.useId();
  const kids = React.Children.toArray(children);
  const first = kids[0];
  const isControl = React.isValidElement(first) && ["input", "select", "textarea"].includes(first.type);
  const fieldId = isControl ? (first.props.id || id) : null;
  if (isControl && !first.props.id) kids[0] = React.cloneElement(first, { id: fieldId });
  return (
    <div role={isControl ? undefined : "group"} aria-labelledby={isControl ? undefined : `${id}-l`} style={{ marginBottom: 16 }}>
      <label id={`${id}-l`} htmlFor={fieldId || undefined} style={{ display: "block", fontSize: 13, fontWeight: 600, color: C.ink, marginBottom: 7 }}>{label}</label>
      {kids}
    </div>
  );
}
// Srozumitelné chybové hlášky místo technických textů ze serveru
function friendlyError(err) {
  const m = String(err?.message || err || "");
  if (/fetch|network|Failed to fetch|NetworkError|timeout/i.test(m)) return "Nepodařilo se spojit se serverem. Zkontroluj připojení a\u00a0zkus to znovu.";
  if (/JWT|session|not authenticated|401/i.test(m)) return "Přihlášení vypršelo. Obnov stránku a\u00a0přihlas se znovu.";
  if (/duplicate|unique/i.test(m)) return "Tohle už máš uložené.";
  return "Něco se nepovedlo. Zkus to prosím znovu.";
}
function ErrorText({ children }) {
  if (!children) return null;
  return <p role="alert" style={{ fontSize: 13, color: "var(--sp-loss-text)", background: "var(--sp-red-soft)", borderRadius: 12, padding: "9px 12px", margin: "4px 0 10px", lineHeight: 1.4 }}>{children}</p>;
}
function PrimaryButton({ children, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{ width: "100%", background: disabled ? C.line : C.blue, color: disabled ? C.sub : "#fff", border: "none", borderRadius: 15, padding: "16px 0", fontSize: 16, fontWeight: 700, fontFamily: FONT, cursor: disabled ? "default" : "pointer", marginTop: 8, boxShadow: disabled ? "none" : "0 10px 22px rgba(10,111,230,0.25)" }}>
      {children}
    </button>
  );
}
function Sheet({ title, onClose, children, footer = null }) {
  const panelRef = React.useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    document.addEventListener("keydown", onKey);
    const html = document.documentElement; const prevOverflow = html.style.overflow; html.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); html.style.overflow = prevOverflow; prev?.focus?.({ preventScroll: true }); };
  }, []);
  // Při otevřené klávesnici posuň aktivní pole do viditelné části
  const onFocusIn = (e) => {
    const t = e.target;
    if (!t.matches?.("input, textarea, select")) return;
    setTimeout(() => t.scrollIntoView?.({ block: "center", behavior: "smooth" }), 280);
  };
  return (
    <div className="spay-sheet-backdrop" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 }}>
      <div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onFocus={onFocusIn} className="spay-sheet" style={{ background: C.bg, width: "100%", maxWidth: 420, overflowY: "auto", overscrollBehavior: "contain", outline: "none", borderRadius: "28px 28px 0 0", padding: footer ? "22px 20px 0" : "22px 20px calc(28px + env(safe-area-inset-bottom))", boxShadow: "0 -10px 40px rgba(11,42,91,0.15)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <p style={{ fontFamily: FONT, fontWeight: 800, fontSize: 22, color: C.ink, margin: 0, letterSpacing: "-0.02em" }}>{title}</p>
          <button onClick={onClose} aria-label="Zavřít" style={{ background: "var(--sp-blue-soft)", border: "none", borderRadius: 12, width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} color={C.blue} strokeWidth={2.4} /></button>
        </div>
        {children}
        {footer && (
          <div className="spay-sheet-footer" style={{ position: "sticky", bottom: 0, margin: "12px -20px 0", padding: "12px 20px calc(16px + env(safe-area-inset-bottom))", background: C.bg, borderTop: `1px solid ${C.line}`, zIndex: 2 }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

function WarningList({ items }) {
  if (!items.length) return null;
  return (
    <div role="status" style={{ background: "var(--sp-orange-soft)", color: "var(--sp-warn-text)", borderRadius: 14, padding: "10px 12px", fontSize: 13, lineHeight: 1.45, margin: "0 0 14px" }}>
      {items.map((t) => <p key={t} style={{ margin: 0 }}>⚠️ {t}</p>)}
    </div>
  );
}
function StatusSegment({ value, onChange, disabled = [], hint = "" }) {
  return (
    <>
      <div style={{ display: "flex", gap: 6, background: "var(--sp-control)", padding: 4, borderRadius: 14 }}>
        {SHIFT_STATUSES.map((st) => {
          const on = value === st.id;
          const off = disabled.includes(st.id);
          return (
            <button key={st.id} type="button" disabled={off} title={off ? hint : undefined} onClick={() => onChange(st.id)} aria-pressed={on} style={{ flex: 1, border: "none", borderRadius: 10, padding: "9px 4px", fontSize: 13, fontWeight: on ? 700 : 500, fontFamily: FONT, cursor: off ? "not-allowed" : "pointer", background: on ? C.card : "transparent", color: on ? (st.text || st.color) : C.sub, opacity: off && !on ? 0.4 : 1, boxShadow: on ? "0 1px 4px rgba(11,42,91,0.12)" : "none" }}>{st.label}</button>
          );
        })}
      </div>
      {disabled.length > 0 && hint && <p style={{ fontSize: 12, color: C.sub, margin: "6px 0 0" }}>{hint}</p>}
    </>
  );
}
// Skončila už směna? (konec přes půlnoc = další den)
function shiftHasEnded(date, startTime, endTime, now = new Date()) {
  if (!date) return false;
  const toMin = (t) => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; };
  const end = new Date(`${date}T00:00:00`);
  const a = toMin(startTime), b = toMin(endTime);
  end.setMinutes(b + (b <= a ? 1440 : 0));
  return end.getTime() <= now.getTime();
}
const NOT_YET_HINT = "Odpracovaná jde zvolit až po konci směny.";
function ShiftFooter({ hours, total, surcharge, overnight, onSave, saving, label }) {
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, marginBottom: 10 }}>
        <span style={{ fontSize: 13, color: C.sub }}>{fmtH(hours)} h po odečtení pauzy{surcharge ? ` · +${surcharge} %` : ""}{overnight ? " · přes půlnoc" : ""}</span>
        <span style={{ fontSize: 20, fontWeight: 800, color: C.ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}><CountUp value={total} duration={300} /> Kč</span>
      </div>
      <button onClick={onSave} disabled={saving} style={{ width: "100%", background: saving ? C.line : C.blue, color: saving ? C.sub : "#fff", border: "none", borderRadius: 15, padding: "15px 0", fontSize: 16, fontWeight: 700, fontFamily: FONT, cursor: saving ? "default" : "pointer", boxShadow: saving ? "none" : "0 10px 22px rgba(10,111,230,0.25)" }}>{label}</button>
    </>
  );
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Plynulá změna částky (bez posunu layoutu díky tabular-nums)
function CountUp({ value, format = fmtK, duration = 450 }) {
  const [shown, setShown] = useState(value);
  const fromRef = React.useRef(value);
  useEffect(() => {
    const from = fromRef.current;
    if (from === value || prefersReducedMotion()) { fromRef.current = value; setShown(value); return; }
    let raf; const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(from + (value - from) * e);
      if (k < 1) raf = requestAnimationFrame(tick); else fromRef.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); fromRef.current = value; };
  }, [value]);
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{format(shown)}</span>;
}

// Krátké potvrzení akce s maskotem
function Toast({ toast }) {
  if (!toast) return null;
  const tone = toast.tone || "ok";
  return (
    <div key={toast.id} role="status" aria-live="polite" className="spay-toast" style={{ position: "fixed", left: "50%", bottom: "calc(env(safe-area-inset-bottom) + 92px)", transform: "translateX(-50%)", zIndex: 60, display: "flex", alignItems: "center", gap: 10, background: "var(--sp-total-soft)", color: "#fff", borderRadius: 16, padding: "8px 16px 8px 8px", boxShadow: "0 12px 30px rgba(11,42,91,0.28)", fontFamily: FONT, fontSize: 14, fontWeight: 700, maxWidth: "calc(100vw - 32px)", boxSizing: "border-box" }}>
      <span style={{ width: 38, height: 38, borderRadius: 12, background: "rgba(255,255,255,0.16)", overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
        <img src={`/maskot/${MASCOT_PREFIX}${tone === "ok" ? "palec" : "nevi"}.webp`} alt="" width="38" height="38" style={{ width: 38, height: 38, objectFit: "contain", objectPosition: "center bottom" }} />
      </span>
      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{toast.text}</span>
    </div>
  );
}

function SectionHeader({ children }) {
  return <p style={{ fontSize: 13, fontWeight: 600, color: C.sub, letterSpacing: "0.04em", textTransform: "uppercase", margin: "24px 20px 6px" }}>{children}</p>;
}
function GroupedList({ children }) {
  return <div style={{ background: C.card, borderRadius: 12, margin: "0 16px", overflow: "hidden" }}>{children}</div>;
}
function IconBadge({ Icon, color, small }) {
  const size = small ? 28 : 34;
  return (
    <div style={{ width: size, height: size, borderRadius: size * 0.3, background: color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <Icon size={size * 0.5} color="#fff" strokeWidth={2.2} />
    </div>
  );
}

const AVATAR_POSES = [
  { pose: "skace", label: "Radost" },
  { pose: "nevi", label: "Nevím" },
  { pose: "smutny", label: "Smutný" },
];
const AVATARS = [
  ...AVATAR_POSES.map((p) => ({ id: p.pose, label: p.label, group: "kluk" })),
  ...AVATAR_POSES.map((p) => ({ id: `h_${p.pose}`, label: p.pose === "smutny" ? "Smutná" : p.label, group: "holka" })),
];
// Ilustrace v appce se přizpůsobí zvolenému avatarovi (kluk / holka).
let MASCOT_PREFIX = "";
const DEFAULT_AVATAR = "skace";
// Kdo si avatara ještě nevybral, dostane postavu, kterou viděl na webu (kluk/holka).
const defaultAvatar = () => `${visitorPrefix()}skace`;
function avatarSrc(id) {
  // Starší volby (např. "mava") mají obrázek pořád k dispozici.
  return `/avatar/${/^[a-z_]{2,20}$/.test(id || "") ? id : DEFAULT_AVATAR}.webp`;
}
function AvatarImg({ id, size = 36, ring = false }) {
  return (
    <img src={avatarSrc(id)} alt="" style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", display: "block", flexShrink: 0, background: "var(--sp-blue-soft, #EAF2FF)", boxShadow: ring ? `0 0 0 2px ${C.blue}` : "none" }} />
  );
}
function AvatarButton({ id, onClick }) {
  return (
    <button className="spay-avatar-btn" onClick={onClick} aria-label="Otevřít profil" style={{ border: "none", padding: 0, background: "none", cursor: "pointer", borderRadius: "50%", flexShrink: 0 }}>
      <AvatarImg id={id} size={40} />
    </button>
  );
}
function MascotCard({ pose, title, text, children, tone = "soft", className = "", cut = false, src = null }) {
  const blue = tone === "blue";
  return (
    <div className={`spay-mascot-card ${className}`} style={{ margin: "14px 16px 0", background: blue ? C.blue : C.card, color: blue ? "#fff" : C.ink, borderRadius: 22, padding: 14, display: "flex", alignItems: "center", gap: 14, boxShadow: blue ? "0 12px 28px rgba(10,111,230,0.22)" : "0 4px 18px rgba(11,42,91,0.05)" }}>
      <div className="spay-mascot-img" style={{ width: 92, height: 104, borderRadius: 18, background: "var(--sp-mascot-bg, #E9F2FD)", overflow: "hidden", flexShrink: 0 }}>
        <img decoding="async" src={src || `/maskot/${cut ? "cut/" : ""}${MASCOT_PREFIX}${pose}.webp`} alt="" style={cut ? { width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom", padding: "8px 6px 4px", boxSizing: "border-box", display: "block" } : { width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom", padding: "6px 4px 2px", boxSizing: "border-box" }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 16, fontWeight: 800, margin: 0, letterSpacing: "-0.01em" }}>{title}</p>
        {text && <p style={{ fontSize: 13, margin: "4px 0 0", lineHeight: 1.4, color: blue ? "rgba(255,255,255,0.85)" : C.sub }}>{text}</p>}
        {children}
      </div>
    </div>
  );
}

function ProfileButton({ onClick }) {
  return (
    <button
      onClick={onClick}
      aria-label="Otevřít nastavení účtu"
      style={{
        width: 36,
        height: 36,
        borderRadius: "50%",
        border: "none",
        background: "var(--sp-control)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        flexShrink: 0,
      }}
    >
      <CircleUserRound size={20} color={C.ink} strokeWidth={1.9} />
    </button>
  );
}

function SpayBadge() {
  return (
    <div style={{ background: C.black, borderRadius: 8, padding: "5px 11px", display: "inline-flex", alignItems: "center" }}>
      <span style={{ fontSize: 13, fontWeight: 700, color: "#fff", fontFamily: FONT, letterSpacing: "-0.01em" }}>Spay</span>
    </div>
  );
}

function TopBrandBar() {
  return null;
  // eslint-disable-next-line no-unreachable
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 5, background: "var(--sp-bar)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", borderBottom: `0.5px solid ${C.line}`, padding: "8px 0", display: "flex", justifyContent: "center" }}>
      <SpayBadge />
    </div>
  );
}

function displayName(session) {
  const meta = session?.user?.user_metadata;
  if (meta?.full_name) return meta.full_name.trim().split(" ")[0];
  const email = session?.user?.email || "";
  const local = email.split("@")[0] || "";
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : "";
}

function useShiftPayData(userId) {
  const [employers, setEmployers] = useState([]);
  const [shiftTypes, setShiftTypes] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    const load = () => Promise.all([
      supabase.from("employers").select("*").order("created_at"),
      supabase.from("shift_types").select("*").order("created_at"),
      supabase.from("shifts").select("*").order("shift_date", { ascending: false }),
    ]);
    let [emp, st, sh] = await load();
    // Když některý dotaz selže (výpadek sítě, probouzení databáze), zkusíme to ještě jednou.
    if (emp.error || st.error || sh.error) {
      await new Promise((r) => setTimeout(r, 1200));
      [emp, st, sh] = await load();
    }
    if (emp.data) setEmployers(emp.data);
    if (sh.data) setShifts(sh.data);
    if (st.data) {
      // Výchozí typy směn jen pro úplně nového uživatele (žádné směny), ať nevznikají duplicity.
      if (st.data.length === 0 && !sh.error && (sh.data || []).length === 0) {
        const inserts = DEFAULT_SHIFT_TYPES.map((t) => ({ ...t, user_id: userId }));
        const created = await supabase.from("shift_types").insert(inserts).select();
        setShiftTypes(created.data || []);
      } else {
        setShiftTypes(st.data);
      }
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => { refresh(); }, [refresh]);

  return { employers, shiftTypes, shifts, loading, refresh };
}

function AddShiftSheet({ userId, employers, shiftTypes, shifts = [], onClose, onSaved, initialDate }) {
  const today = localKey();
  const defaultType = shiftTypes[0];
  const [date, setDate] = useState(initialDate || today);
  const [employerId, setEmployerId] = useState(employers[0]?.id || "");
  const [typeId, setTypeId] = useState(null); // vybraný přednastavený typ (nebo null = vlastní čas)
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("16:00");
  const [tip, setTip] = useState("");
  const [bonus, setBonus] = useState("");
  const [consumptionAmount, setConsumptionAmount] = useState("");
  const [pauseMin, setPauseMin] = useState(30);
  const [surcharge, setSurcharge] = useState(0);
  const [status, setStatus] = useState(() => shiftHasEnded(initialDate || today, "08:00", "16:00") ? "worked" : "planned");
  const [statusTouched, setStatusTouched] = useState(false);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // Opakované směny
  const weekdayOf = (key) => { const d = new Date(`${key}T00:00:00`); return (d.getDay() + 6) % 7; }; // 0 = Po
  const [repeat, setRepeat] = useState(false);
  const [repeatDays, setRepeatDays] = useState(() => [weekdayOf(initialDate || today)]);
  const [repeatUntil, setRepeatUntil] = useState(() => { const d = new Date(`${initialDate || today}T00:00:00`); d.setDate(d.getDate() + 27); return localKey(d); });
  const employer = employers.find((e) => e.id === employerId);
  const repeatDates = React.useMemo(() => {
    if (!repeat || !date || !repeatUntil || repeatUntil < date) return [];
    const out = []; const d = new Date(`${date}T00:00:00`); const end = new Date(`${repeatUntil}T00:00:00`);
    while (d <= end && out.length < 120) { if (repeatDays.includes((d.getDay() + 6) % 7)) out.push(localKey(d)); d.setDate(d.getDate() + 1); }
    return out;
  }, [repeat, date, repeatUntil, repeatDays]);
  const takenDates = React.useMemo(() => new Set(shifts.filter((x) => x.employer_id === employerId && x.status !== "cancelled").map((x) => x.shift_date)), [shifts, employerId]);
  const newRepeatDates = repeatDates.filter((d) => !takenDates.has(d));

  // Poslední zapsaná směna (podle data) pro „Zopakovat poslední směnu“
  const lastShift = React.useMemo(() => {
    let best = null;
    for (const x of shifts) {
      if (isLiveShift(x) || !x.shift_date) continue;
      if (!best || (x.shift_date + (x.created_at || "")) > (best.shift_date + (best.created_at || ""))) best = x;
    }
    return best;
  }, [shifts]);

  const changeDate = (v) => {
    setDate(v);
    if (!statusTouched && v) setStatus(shiftHasEnded(v, startTime, endTime) ? "worked" : "planned");
  };
  const pickType = (t) => {
    setTypeId(t.id);
    setStartTime(fmtT(t.start_time));
    setEndTime(fmtT(t.end_time));
    setPauseMin(Number(t.pause_min) || 0);
    setSurcharge(Number(t.surcharge_pct) || 0);
  };
  const repeatLast = () => {
    const x = lastShift;
    if (!x) return;
    const st = shiftTypes.find((t) => t.id === x.shift_type_id);
    const eff = st ? resolvedShiftType(x, st) : fallbackShiftType(x);
    if (employers.some((e) => e.id === x.employer_id)) setEmployerId(x.employer_id);
    setTypeId(x.custom_start_time ? null : st?.id || null);
    setStartTime(fmtT(eff.start_time));
    setEndTime(fmtT(eff.end_time));
    setPauseMin(effectivePauseMin(x, eff));
    setSurcharge(Number(eff.surcharge_pct) || 0);
    setTip(Number(x.tip) ? String(x.tip) : "");
    setBonus(Number(x.bonus) ? String(x.bonus) : "");
    setConsumptionAmount(Number(x.consumption_amount) ? String(x.consumption_amount) : "");
    if (x.note) { setNote(x.note); setShowNote(true); }
  };
  const editTime = (setter) => (e) => { setter(e.target.value); setTypeId(null); };

  const baseType = shiftTypes.find((t) => t.id === typeId) || defaultType;
  const previewType = baseType ? { ...baseType, start_time: startTime, end_time: endTime, pause_min: Number(pauseMin) || 0, surcharge_pct: Number(surcharge) || 0 } : null;
  const previewShift = { pause_override_min: Number(pauseMin) || 0 };
  const previewHours = previewType ? hoursForShift(previewShift, previewType) : 0;
  const previewPay = employer && previewType ? payForShift(previewShift, employer, previewType) : 0;
  const extras = (employer?.track_tips !== false ? Number(tip) || 0 : 0) + (employer?.track_bonus !== false ? Number(bonus) || 0 : 0)
    - (employer?.track_consumption === true ? consumptionDeduction({ consumption_amount: consumptionAmount }, employer) : 0);
  const previewTotal = status === "cancelled" ? 0 : previewPay + extras;
  const warnings = shiftWarnings({ date, status, startTime, endTime, pauseMin });
  const ended = shiftHasEnded(date, startTime, endTime);
  // Neproběhlá směna nemůže být odpracovaná – přepni na plánovanou
  useEffect(() => { if (!repeat && !ended && status === "worked") setStatus("planned"); }, [ended, repeat]);

  const submit = async () => {
    if (!date || !employerId || !startTime || !endTime) {
      setError("Vyplň datum, zaměstnavatele a čas směny.");
      return;
    }
    if (!baseType?.id) {
      setError("Nejdřív je potřeba mít v Nastavení alespoň jeden typ směny.");
      return;
    }
    if (!repeat && status === "worked" && !ended) {
      setError("Směna ještě neproběhla – ulož ji jako plánovanou.");
      return;
    }
    if (repeat && newRepeatDates.length === 0) {
      setError("Ve vybraném období nevychází žádný nový den. Zkontroluj dny v týdnu a datum „do“.");
      return;
    }
    setSaving(true);
    const row = (d) => ({
      user_id: userId,
      employer_id: employerId,
      shift_type_id: baseType.id,
      shift_date: d,
      tip: employer?.track_tips !== false ? Number(tip) || 0 : 0,
      bonus: employer?.track_bonus !== false ? Number(bonus) || 0 : 0,
      consumption_amount: employer?.track_consumption === true ? Number(consumptionAmount) || 0 : 0,
      pause_override_min: Number(pauseMin) || 0,
      status: repeat ? (status === "worked" && !shiftHasEnded(d, startTime, endTime) ? "planned" : status) : status,
      note: note.trim() || null,
      custom_start_time: startTime,
      custom_end_time: endTime,
      custom_surcharge_pct: Number(surcharge) || 0,
    });
    const { error: err } = await supabase.from("shifts").insert(repeat ? newRepeatDates.map(row) : row(date));
    setSaving(false);
    if (err) {
      setError(friendlyError(err));
      return;
    }
    onSaved(repeat ? "added_many" : "added", repeat ? newRepeatDates.length : 1);
    onClose();
  };
  if (employers.length === 0) {
    return (
      <Sheet title="Přidat směnu" onClose={onClose}>
        <p style={{ fontSize: 15, color: C.sub }}>
          Nejdřív přidej alespoň jednoho zaměstnavatele v Nastavení.
        </p>
      </Sheet>
    );
  }

  const chip = (on) => ({ border: `1.5px solid ${on ? C.blue : C.line}`, background: on ? "var(--sp-blue-soft)" : C.card, color: on ? "var(--sp-chip-text)" : C.ink, borderRadius: 12, padding: "8px 10px", fontSize: 13, fontWeight: on ? 700 : 500, fontFamily: FONT, cursor: "pointer", textAlign: "left", lineHeight: 1.25 });
  const lastEmp = lastShift && employers.find((e) => e.id === lastShift.employer_id);
  const lastEff = lastShift && (() => { const st = shiftTypes.find((t) => t.id === lastShift.shift_type_id); return st ? resolvedShiftType(lastShift, st) : fallbackShiftType(lastShift); })();
  const showExtras = employer?.track_tips !== false || employer?.track_bonus !== false || employer?.track_consumption === true;

  return (
    <Sheet
      title="Přidat směnu"
      onClose={onClose}
      footer={<ShiftFooter hours={status === "cancelled" ? 0 : previewHours} total={previewTotal} surcharge={Number(surcharge) || 0} overnight={isOvernight(startTime, endTime)} onSave={submit} saving={saving} label={saving ? "Ukládám…" : repeat && newRepeatDates.length > 1 ? `Uložit ${newRepeatDates.length} ${newRepeatDates.length < 5 ? "směny" : "směn"}` : "Uložit směnu"} />}
    >
      {lastShift && (
        <button type="button" onClick={repeatLast} className="spay-repeat-btn" style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, border: `1.5px dashed ${C.line}`, background: C.card, borderRadius: 14, padding: "10px 12px", margin: "0 0 14px", cursor: "pointer", fontFamily: FONT, textAlign: "left" }}>
          <Copy size={16} color={C.blue} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: C.ink }}>Zopakovat poslední směnu</span>
            <span style={{ display: "block", fontSize: 12, color: C.sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{lastEmp?.name || "Směna"} · {fmtT(lastEff?.start_time)}–{fmtT(lastEff?.end_time)} · před uložením můžeš upravit</span>
          </span>
        </button>
      )}

      <Field label="Zaměstnavatel">
        <select style={selectStyle} value={employerId} onChange={(e) => setEmployerId(e.target.value)}>
          {employers.map((e) => (
            <option key={e.id} value={e.id}>{e.name} ({typeLabel(e.type)})</option>
          ))}
        </select>
      </Field>

      <Field label="Datum">
        <input type="date" style={inputStyle} value={date} onChange={(e) => changeDate(e.target.value)} />
      </Field>

      <Field label="Stav směny">
        <StatusSegment value={status} onChange={(v) => { setStatus(v); setStatusTouched(true); }} disabled={!repeat && !ended ? ["worked"] : []} hint={NOT_YET_HINT} />
      </Field>

      {shiftTypes.length > 0 && (
        <Field label="Typ směny">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))", gap: 6 }}>
            {shiftTypes.map((t) => (
              <button key={t.id} type="button" aria-pressed={typeId === t.id} onClick={() => pickType(t)} style={chip(typeId === t.id)}>
                <span style={{ display: "block" }}>{t.name}</span>
                <span style={{ display: "block", fontSize: 11, color: C.sub, fontWeight: 500 }}>{fmtT(t.start_time)}–{fmtT(t.end_time)}</span>
              </button>
            ))}
            <div aria-hidden="true" style={{ ...chip(typeId === null), cursor: "default", opacity: typeId === null ? 1 : 0.6 }}>
              <span style={{ display: "block" }}>Vlastní</span>
              <span style={{ display: "block", fontSize: 11, color: C.sub, fontWeight: 500 }}>podle časů níže</span>
            </div>
          </div>
        </Field>
      )}

      <div className="spay-time-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) minmax(0,0.8fr)", gap: 8 }}>
        <Field label="Začátek">
          <input type="time" style={inputStyle} value={startTime} onChange={editTime(setStartTime)} />
        </Field>
        <Field label="Konec">
          <input type="time" style={inputStyle} value={endTime} onChange={editTime(setEndTime)} />
        </Field>
        <Field label="Pauza (min)">
          <input type="number" min="0" inputMode="numeric" style={inputStyle} value={pauseMin} onChange={(e) => setPauseMin(e.target.value)} />
        </Field>
      </div>

      <WarningList items={repeat ? warnings.filter((w) => !w.includes("budoucnu")) : warnings} />

      <div style={{ background: C.card, border: `1.5px solid ${repeat ? C.blue : C.line}`, borderRadius: 14, padding: "12px", margin: "0 0 16px" }}>
        <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, cursor: "pointer" }}>
          <span>
            <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: C.ink }}>Opakovat směnu</span>
            <span style={{ display: "block", fontSize: 12, color: C.sub }}>Třeba každé úterý a{"\u00a0"}čtvrtek až do konce měsíce</span>
          </span>
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} style={{ width: 20, height: 20, accentColor: C.blue, flexShrink: 0 }} />
        </label>
        {repeat && (
          <div style={{ marginTop: 12 }}>
            <div role="group" aria-label="Dny v týdnu" style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
              {["Po", "Út", "St", "Čt", "Pá", "So", "Ne"].map((d, idx) => {
                const on = repeatDays.includes(idx);
                return <button key={d} type="button" aria-pressed={on} onClick={() => setRepeatDays((v) => on ? v.filter((x) => x !== idx) : [...v, idx])} style={{ height: 36, borderRadius: 10, border: `1.5px solid ${on ? C.blue : C.line}`, background: on ? C.blue : "transparent", color: on ? "#fff" : C.ink, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{d}</button>;
              })}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
              <label htmlFor="repeat-until" style={{ fontSize: 13, fontWeight: 600, color: C.ink, whiteSpace: "nowrap" }}>Opakovat do</label>
              <input id="repeat-until" type="date" min={date} value={repeatUntil} onChange={(e) => setRepeatUntil(e.target.value)} style={{ ...inputStyle, padding: "9px 12px", fontSize: 14 }} />
            </div>
            <p style={{ fontSize: 12, color: newRepeatDates.length ? C.sub : "var(--sp-warn-text)", margin: "8px 0 0", lineHeight: 1.4 }}>
              {newRepeatDates.length
                ? `Vytvoří se ${newRepeatDates.length} ${newRepeatDates.length === 1 ? "směna" : newRepeatDates.length < 5 ? "směny" : "směn"}${repeatDates.length > newRepeatDates.length ? ` (${repeatDates.length - newRepeatDates.length} ${repeatDates.length - newRepeatDates.length === 1 ? "den přeskočím, už tam směnu máš" : "dny přeskočím, už tam směny máš"})` : ""}. Budoucí budou plánované.`
                : "Ve vybraném období nevychází žádný nový den."}
            </p>
          </div>
        )}
      </div>

      {showExtras && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {employer?.track_tips !== false && (
            <Field label="Dýška (Kč)">
              <input type="number" min="0" inputMode="numeric" style={inputStyle} value={tip} placeholder="0" onChange={(e) => setTip(e.target.value)} />
            </Field>
          )}
          {employer?.track_bonus !== false && (
            <Field label="Bonus (Kč)">
              <input type="number" min="0" inputMode="numeric" style={inputStyle} value={bonus} placeholder="0" onChange={(e) => setBonus(e.target.value)} />
            </Field>
          )}
          {employer?.track_consumption === true && (
            <div style={{ gridColumn: "1 / -1" }}>
              <Field label="Jídlo / pití (Kč, před slevou)">
                <input type="number" min="0" inputMode="numeric" style={inputStyle} value={consumptionAmount} onChange={(e) => setConsumptionAmount(e.target.value)} placeholder="0" />
                {Number(consumptionAmount) > 0 && (
                  <p style={{ fontSize: 12, color: C.sub, margin: "5px 0 0" }}>
                    Sleva {Number(employer?.employee_discount_pct) || 0} % · z výplaty se odečte {fmtK(consumptionDeduction({ consumption_amount: consumptionAmount }, employer))} Kč
                  </p>
                )}
              </Field>
            </div>
          )}
        </div>
      )}

      {showNote ? (
        <Field label="Poznámka (nepovinné)">
          <textarea
            style={{ ...inputStyle, minHeight: 72, resize: "vertical" }}
            placeholder="Např. záskok za Kiku"
            value={note}
            autoFocus={!note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      ) : (
        <button type="button" onClick={() => setShowNote(true)} style={{ border: "none", background: "none", color: "var(--sp-chip-text)", fontSize: 14, fontWeight: 600, fontFamily: FONT, cursor: "pointer", padding: "2px 0 6px" }}>+ Přidat poznámku</button>
      )}

      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

function StartShiftSheet({ userId, employers, shiftTypes, onClose, onSaved }) {
  const [employerId, setEmployerId] = useState(employers[0]?.id || "");
  const [shiftTypeId, setShiftTypeId] = useState(shiftTypes[0]?.id || "");
  const [pauseMin, setPauseMin] = useState(null);
  const [status, setStatus] = useState("worked");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const shiftType = shiftTypes.find((s) => s.id === shiftTypeId);
  const effectivePause = pauseMin !== null ? pauseMin : (shiftType?.pause_min || 0);

  const submit = async () => {
    if (!employerId || !shiftTypeId) { setError("Vyber zaměstnavatele a typ směny."); return; }
    const now = new Date();
    const { error: err } = await supabase.from("shifts").insert({
      user_id: userId, employer_id: employerId, shift_type_id: shiftTypeId,
      shift_date: localKey(now), tip: 0, bonus: 0, consumption_amount: 0,
      started_at: now.toISOString(), ended_at: null, pause_override_min: effectivePause,
    });
    if (err) { setError(friendlyError(err)); return; }
    onSaved();
    onClose();
  };

  if (employers.length === 0) {
    return <Sheet title="Spustit směnu" onClose={onClose}><p style={{ fontSize: 15, color: C.sub }}>Nejdřív přidej alespoň jednoho zaměstnavatele v Nastavení.</p></Sheet>;
  }

  return (
    <Sheet title="Spustit směnu" onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, background: "var(--sp-blue-soft)", borderRadius: 18, padding: 10, marginBottom: 16 }}>
        <div style={{ width: 56, height: 56, borderRadius: 14, overflow: "hidden", background: "var(--sp-mascot-bg, #E9F2FD)", flexShrink: 0 }}>
          <img src={`/maskot/${MASCOT_PREFIX}jde.webp`} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom", padding: "6px 4px 2px", boxSizing: "border-box" }} />
        </div>
        <p style={{ fontSize: 14, fontWeight: 600, color: C.ink, margin: 0, lineHeight: 1.4 }}>Hodně štěstí na směně! Až skončíš, stačí kliknout na Ukončit.</p>
      </div>
      <Field label="Zaměstnavatel">
        <select style={selectStyle} value={employerId} onChange={(e) => setEmployerId(e.target.value)}>
          {employers.map((e) => <option key={e.id} value={e.id}>{e.name} ({typeLabel(e.type)})</option>)}
        </select>
      </Field>
      <Field label="Typ směny">
        <select style={selectStyle} value={shiftTypeId} onChange={(e) => { setShiftTypeId(e.target.value); setPauseMin(null); }}>
          {shiftTypes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      <Field label="Pauza dnes (min)">
        <input type="number" min="0" style={inputStyle} value={effectivePause} onChange={(e) => setPauseMin(Number(e.target.value) || 0)} />
      </Field>
      <div style={{ display: "flex", gap: 8, marginTop: -6, marginBottom: 16 }}>
        {[["Bez pauzy", 0], ...(shiftType ? [[`Výchozí ${shiftType.pause_min || 0} min`, shiftType.pause_min || 0]] : [])].map(([label, val]) => {
          const on = effectivePause === val;
          return (
            <button key={label} type="button" onClick={() => setPauseMin(val)} style={{ fontSize: 13, fontWeight: 600, fontFamily: FONT, color: on ? "#fff" : C.blue, background: on ? C.blue : "var(--sp-blue-soft)", border: "none", borderRadius: 999, padding: "8px 14px", cursor: "pointer" }}>{label}</button>
          );
        })}
      </div>
      <p style={{ fontSize: 13, color: C.sub, margin: "0 0 6px", lineHeight: 1.45 }}>Stopky měří skutečný čas. Odpracované hodiny se spočítají po ukončení, mínus pauza.</p>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton onClick={submit}><span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Play size={15} fill="#fff" /> Spustit stopky</span></PrimaryButton>
    </Sheet>
  );
}

function LiveShiftBanner({ shift, employer, shiftType, onStop }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  if (!shift) return null;
  const elapsedH = Math.max(0, (Date.now() - new Date(shift.started_at).getTime()) / 3600000);
  const soFar = Math.round(elapsedH * (Number(employer?.rate) || 0) * (1 + (Number(shiftType?.surcharge_pct) || 0) / 100));
  return (
    <div className="spay-live-banner" style={{ background: C.blue, color: "#fff", borderRadius: 22, padding: 14, margin: "12px 16px 0", display: "flex", alignItems: "center", gap: 12, maxWidth: 520, marginLeft: "auto", marginRight: "auto", boxShadow: "0 12px 28px rgba(10,111,230,0.28)" }}>
      <style>{`@keyframes spayPulse{0%{box-shadow:0 0 0 0 rgba(74,222,128,.7)}70%{box-shadow:0 0 0 8px rgba(74,222,128,0)}100%{box-shadow:0 0 0 0 rgba(74,222,128,0)}}`}</style>
      <div style={{ width: 52, height: 52, borderRadius: 16, overflow: "hidden", background: "var(--sp-mascot-bg, #E9F2FD)", flexShrink: 0 }}>
        <img src={`/maskot/${MASCOT_PREFIX}jde.webp`} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom", padding: "6px 4px 2px", boxSizing: "border-box" }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 12, margin: "0 0 2px", display: "flex", alignItems: "center", gap: 6, opacity: 0.92, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#4ADE80", flexShrink: 0, animation: "spayPulse 1.6s infinite" }} />
          Směna běží · {employer?.name}
        </p>
        <p style={{ fontFamily: FONT, fontSize: 24, fontWeight: 800, margin: 0, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>{liveElapsedLabel(shift.started_at)}</p>
        {soFar > 0 && <p style={{ fontSize: 12, margin: "1px 0 0", opacity: 0.85 }}>zatím ≈ {fmtK(soFar)} Kč</p>}
      </div>
      <button onClick={onStop} style={{ display: "flex", alignItems: "center", gap: 6, background: "#fff", color: C.blue, border: "none", borderRadius: 12, padding: "10px 14px", fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer", flexShrink: 0 }}>
        <Square size={12} fill={C.blue} color={C.blue} /> Ukončit
      </button>
    </div>
  );
}

function AddEmployerSheet({ userId, onClose, onSaved, employer = null }) {
  const editing = Boolean(employer);

  const [name, setName] = useState(employer?.name || "");
  const [type, setType] = useState(employer?.type || "DPP");
  const [rate, setRate] = useState(String(employer?.rate ?? ""));
  const [trackTips, setTrackTips] = useState(employer?.track_tips !== false);
  const [trackBonus, setTrackBonus] = useState(employer?.track_bonus !== false);
  const [trackConsumption, setTrackConsumption] = useState(employer?.track_consumption === true);
  const [employeeDiscountPct, setEmployeeDiscountPct] = useState(String(employer?.employee_discount_pct ?? 0));
  const [icon, setIcon] = useState(employer?.icon || "Briefcase");
  const [iconColor, setIconColor] = useState(employer?.icon_color || EMPLOYER_COLORS[0]);
  const [monthlyLimit, setMonthlyLimit] = useState(
    employer?.monthly_limit != null && !isLegacyLegalLimit(employer.monthly_limit)
      ? String(employer.monthly_limit)
      : ""
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim() || !rate || Number(rate) <= 0) {
      setError("Vyplň název a hodinovou sazbu.");
      return;
    }

    setSaving(true);
    setError("");

    const payload = {
      name: name.trim(),
      type,
      rate: Number(rate),
      track_tips: trackTips,
      track_bonus: trackBonus,
      track_consumption: trackConsumption,
      employee_discount_pct: Math.min(100, Math.max(0, Number(employeeDiscountPct) || 0)),
      icon,
      icon_color: iconColor,
      monthly_limit: monthlyLimit === "" ? null : Number(monthlyLimit),
    };

    let result;

    if (editing) {
      result = await supabase
        .from("employers")
        .update(payload)
        .eq("id", employer.id);
    } else {
      result = await supabase
        .from("employers")
        .insert({
          user_id: userId,
          ...payload,
        });
    }

    setSaving(false);

    if (result.error) {
      setError(friendlyError(result.error));
      return;
    }

    await onSaved();
    onClose();
  };

  return (
    <Sheet title={editing ? "Upravit zaměstnavatele" : "Nový zaměstnavatel"} onClose={onClose}>
      <Field label="Název">
        <input
          style={inputStyle}
          placeholder="např. Kavárna Nuance"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>

      <Field label="Typ práce">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 8 }}>
          {Object.keys(EMPLOYER_ICONS).map((name2) => {
            const Ic = EMPLOYER_ICONS[name2];
            const isSel = icon === name2;
            return (
              <button
                key={name2}
                onClick={() => setIcon(name2)}
                type="button"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                  padding: "10px 2px 8px",
                  borderRadius: 16,
                  cursor: "pointer",
                  fontFamily: FONT,
                  border: isSel ? "1.5px solid transparent" : `1.5px solid ${C.line}`,
                  background: isSel ? iconColor : C.card,
                  boxShadow: isSel ? "0 8px 18px rgba(11,42,91,0.18)" : "none",
                }}
              >
                <span style={{ width: 34, height: 34, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", background: isSel ? "rgba(255,255,255,0.2)" : "var(--sp-blue-soft)" }}>
                  <Ic size={18} color={isSel ? "#fff" : C.blue} strokeWidth={2.1} />
                </span>
                <span style={{ fontSize: 11, fontWeight: 600, color: isSel ? "#fff" : C.ink }}>{EMPLOYER_ICON_LABELS[name2]}</span>
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Barva">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 9 }}>
          {EMPLOYER_COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setIconColor(c)}
              type="button"
              aria-label={c}
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                background: c,
                border: "none",
                boxShadow: iconColor === c ? `0 0 0 3px ${"var(--sp-bg)"}, 0 0 0 5px ${c}` : "none",
                cursor: "pointer",
                padding: 0,
              }}
            />
          ))}
        </div>
      </Field>

      <Field label="Typ smlouvy">
        <select
          style={selectStyle}
          value={type}
          onChange={(e) => {
            const nextType = e.target.value;
            setType(nextType);
          }}
        >
          <option value="DPP">DPP</option>
          <option value="DPC">DPČ</option>
        </select>
      </Field>

      <Field label="Hodinová sazba (Kč)">
        <input
          type="number"
          min="0"
          style={inputStyle}
          placeholder="150"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
        />
      </Field>

      <Field label="Tvůj měsíční limit (Kč, nepovinné)">
        <input
          type="number"
          min="0"
          style={inputStyle}
          placeholder="Nech prázdné"
          value={monthlyLimit}
          onChange={(e) => setMonthlyLimit(e.target.value)}
        />
        <p style={{ fontSize: 12, color: C.sub, margin: "5px 0 0", lineHeight: 1.4 }}>
          {type === "DPP" ? `Zákonnou hranici pro odvody (${fmtK(odvodyHranice(new Date().getFullYear(), "DPP"))} Kč měsíčně) hlídá Spay sám. Sem zadej jen vlastní cíl, pokud chceš vydělat méně.` : "Nepovinný vlastní cíl. Zákonné limity pro DPČ hlídá Spay sám."}
        </p>
      </Field>

      <Field label="Dýška">
        <button
          onClick={() => setTrackTips((v) => !v)}
          type="button"
          style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: 0, cursor: "pointer" }}
        >
          <div style={{ width: 44, height: 26, borderRadius: 13, background: trackTips ? C.blue : C.line, position: "relative", transition: "background 0.15s" }}>
            <div style={{ width: 22, height: 22, borderRadius: "50%", background: "#fff", position: "absolute", top: 2, left: trackTips ? 20 : 2, transition: "left 0.15s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
          </div>
          <span style={{ fontSize: 13, color: C.sub }}>{trackTips ? "evidovat u směn" : "neevidovat"}</span>
        </button>
      </Field>

      <Field label="Bonus">
        <button
          onClick={() => setTrackBonus((v) => !v)}
          type="button"
          style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: 0, cursor: "pointer" }}
        >
          <div style={{ width: 44, height: 26, borderRadius: 13, background: trackBonus ? C.blue : C.line, position: "relative", transition: "background 0.15s" }}>
            <div style={{ width: 22, height: 22, borderRadius: "50%", background: "#fff", position: "absolute", top: 2, left: trackBonus ? 20 : 2, transition: "left 0.15s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
          </div>
          <span style={{ fontSize: 13, color: C.sub }}>{trackBonus ? "evidovat u směn" : "neevidovat"}</span>
        </button>
      </Field>

      <Field label="Jídlo / pití strhávané z výplaty">
        <button
          onClick={() => setTrackConsumption((v) => !v)}
          type="button"
          style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: 0, cursor: "pointer" }}
        >
          <div style={{ width: 44, height: 26, borderRadius: 13, background: trackConsumption ? C.blue : C.line, position: "relative", transition: "background 0.15s" }}>
            <div style={{ width: 22, height: 22, borderRadius: "50%", background: "#fff", position: "absolute", top: 2, left: trackConsumption ? 20 : 2, transition: "left 0.15s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
          </div>
          <span style={{ fontSize: 13, color: C.sub }}>{trackConsumption ? "evidovat u směn" : "neevidovat"}</span>
        </button>
      </Field>

      {trackConsumption && (
        <Field label="Zaměstnanecká sleva (%)">
          <input
            type="number"
            min="0"
            max="100"
            style={inputStyle}
            value={employeeDiscountPct}
            onChange={(e) => setEmployeeDiscountPct(e.target.value)}
            placeholder="např. 50"
          />
          <p style={{ fontSize: 11, color: C.sub, margin: "5px 0 0" }}>
            Např. při slevě 50 % a útratě 200 Kč se z výplaty odečte 100 Kč.
          </p>
        </Field>
      )}

      <ErrorText>{error}</ErrorText>
      <PrimaryButton onClick={submit} disabled={saving}>
        {saving ? "Ukládám…" : editing ? "Uložit změny" : "Uložit zaměstnavatele"}
      </PrimaryButton>
    </Sheet>
  );
}

function AddShiftTypeSheet({ userId, onClose, onSaved, shiftType = null }) {
  const editing = Boolean(shiftType);
  const [name, setName] = useState(shiftType?.name || "");
  const [start, setStart] = useState(shiftType?.start_time || "08:00");
  const [end, setEnd] = useState(shiftType?.end_time || "16:00");
  const [pauseMin, setPauseMin] = useState(String(shiftType?.pause_min ?? 30));
  const [surchargePct, setSurchargePct] = useState(String(shiftType?.surcharge_pct ?? 0));
  const [icon, setIcon] = useState(shiftType?.icon || "Sun");
  const [color, setColor] = useState(shiftType?.color || ICON_COLORS[shiftType?.icon] || EMPLOYER_COLORS[0]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      setError("Zadej název typu směny.");
      return;
    }

    setSaving(true);
    setError("");

    const payload = {
      name: name.trim(),
      start_time: start,
      end_time: end,
      pause_min: Number(pauseMin) || 0,
      surcharge_pct: Number(surchargePct) || 0,
      icon,
      color,
    };

    let result;
    if (editing) {
      result = await supabase
        .from("shift_types")
        .update(payload)
        .eq("id", shiftType.id);
    } else {
      result = await supabase
        .from("shift_types")
        .insert({
          user_id: userId,
          ...payload,
        });
    }

    setSaving(false);

    if (result.error) {
      setError(friendlyError(result.error));
      return;
    }

    await onSaved();
    onClose();
  };

  return (
    <Sheet title={editing ? "Upravit typ směny" : "Nový typ směny"} onClose={onClose}>
      <Field label="Název">
        <input
          style={inputStyle}
          placeholder="např. Víkendová"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>

      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <Field label="Začátek">
            <input type="time" style={inputStyle} value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Konec">
            <input type="time" style={inputStyle} value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <Field label="Pauza (min)">
            <input type="number" min="0" style={inputStyle} value={pauseMin} onChange={(e) => setPauseMin(e.target.value)} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Příplatek (%)">
            <input type="number" min="0" style={inputStyle} value={surchargePct} onChange={(e) => setSurchargePct(e.target.value)} />
          </Field>
        </div>
      </div>

      <Field label="Barva typu směny">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 9 }}>
          {EMPLOYER_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={c}
              style={{
                width: 31,
                height: 31,
                borderRadius: "50%",
                background: c,
                border: color === c ? `2px solid ${C.ink}` : "2px solid transparent",
                cursor: "pointer",
                padding: 0,
              }}
            />
          ))}
        </div>
      </Field>

      <ErrorText>{error}</ErrorText>
      <PrimaryButton onClick={submit} disabled={saving}>
        {saving ? "Ukládám…" : editing ? "Uložit změny" : "Uložit typ směny"}
      </PrimaryButton>
    </Sheet>
  );
}

function EditShiftSheet({ shift, userId, employers, shiftTypes, onClose, onSaved }) {
  const [date, setDate] = useState(shift.shift_date || "");
  const [employerId, setEmployerId] = useState(shift.employer_id || employers[0]?.id || "");
  const [shiftTypeId, setShiftTypeId] = useState(shift.shift_type_id || shiftTypes[0]?.id || "");
  const initialShiftType = shiftTypes.find((s) => s.id === (shift.shift_type_id || shiftTypes[0]?.id));
  const [startTime, setStartTime] = useState(shift.custom_start_time || initialShiftType?.start_time || "08:00");
  const [endTime, setEndTime] = useState(shift.custom_end_time || initialShiftType?.end_time || "16:00");
  const [tip, setTip] = useState(String(shift.tip ?? 0));
  const [bonus, setBonus] = useState(String(shift.bonus ?? 0));
  const [consumptionAmount, setConsumptionAmount] = useState(String(shift.consumption_amount ?? 0));
  const [pauseMin, setPauseMin] = useState(shift.pause_override_min ?? "");
  const [status, setStatus] = useState(shift.status || "worked");
  const [note, setNote] = useState(shift.note || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const employer = employers.find((e) => e.id === employerId);
  const shiftType = shiftTypes.find((s) => s.id === shiftTypeId);
  const effectivePause = pauseMin === "" ? (shiftType?.pause_min || 0) : Number(pauseMin);
  const surchargePct = shift.custom_surcharge_pct ?? initialShiftType?.surcharge_pct ?? 0;
  const previewType = shiftType ? { ...shiftType, start_time: startTime, end_time: endTime, pause_min: effectivePause, surcharge_pct: Number(surchargePct) || 0 } : null;
  const previewHours = previewType ? hoursForShift({ pause_override_min: effectivePause }, previewType) : 0;
  const previewPay = employer && previewType ? payForShift({ pause_override_min: effectivePause }, employer, previewType) : 0;
  const previewTotal = status === "cancelled" ? 0 : previewPay + (Number(tip) || 0) + (Number(bonus) || 0) - (employer?.track_consumption === true ? consumptionDeduction({ consumption_amount: consumptionAmount }, employer) : 0);
  const warnings = shiftWarnings({ date, status, startTime, endTime, pauseMin: effectivePause });
  const ended = shiftHasEnded(date, startTime, endTime);

  const save = async () => {
    if (!date || !employerId || !shiftTypeId) {
      setError("Vyplň datum, zaměstnavatele a typ směny.");
      return;
    }
    if (status === "worked" && !ended) {
      setError("Směna ještě neproběhla – přepni ji na plánovanou.");
      return;
    }
    setSaving(true);
    setError("");
    const { error: err } = await supabase
      .from("shifts")
      .update({
        employer_id: employerId,
        shift_type_id: shiftTypeId,
        shift_date: date,
        tip: Number(tip) || 0,
        bonus: Number(bonus) || 0,
        consumption_amount: Number(consumptionAmount) || 0,
        pause_override_min: effectivePause,
        status,
        note: note.trim() || null,
        custom_start_time: startTime,
        custom_end_time: endTime,
        custom_surcharge_pct: shift.custom_surcharge_pct ?? initialShiftType?.surcharge_pct ?? 0,
      })
      .eq("id", shift.id);

    setSaving(false);
    if (err) {
      setError(friendlyError(err));
      return;
    }
    await onSaved("saved");
    onClose();
  };

  const duplicate = async () => {
    setSaving(true);
    setError("");

    const d = new Date((shift.shift_date || date) + "T00:00:00");
    d.setDate(d.getDate() + 1);
    const nextDate = localKey(d);

    const { error: err } = await supabase.from("shifts").insert({
      user_id: userId,
      employer_id: employerId,
      shift_type_id: shiftTypeId,
      shift_date: nextDate,
      tip: Number(tip) || 0,
      bonus: Number(bonus) || 0,
      consumption_amount: Number(consumptionAmount) || 0,
      pause_override_min: effectivePause,
      status: "planned",
      note: note.trim() || null,
      custom_start_time: startTime,
      custom_end_time: endTime,
      custom_surcharge_pct: shift.custom_surcharge_pct ?? initialShiftType?.surcharge_pct ?? 0,
    });

    setSaving(false);
    if (err) {
      setError(friendlyError(err));
      return;
    }
    await onSaved("duplicated");
    onClose();
  };

  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { if (!confirmDelete) return; const t = setTimeout(() => setConfirmDelete(false), 4000); return () => clearTimeout(t); }, [confirmDelete]);
  const remove = async () => {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setSaving(true);
    const { error: err } = await supabase.from("shifts").delete().eq("id", shift.id);
    setSaving(false);
    if (err) {
      setError(friendlyError(err));
      return;
    }
    await onSaved("deleted");
    onClose();
  };

  return (
    <Sheet title="Upravit směnu" onClose={onClose} footer={<ShiftFooter hours={status === "cancelled" ? 0 : previewHours} total={previewTotal} surcharge={Number(surchargePct) || 0} overnight={isOvernight(startTime, endTime)} onSave={save} saving={saving} label={saving ? "Ukládám…" : "Uložit změny"} />}>
      <Field label="Datum">
        <input type="date" style={inputStyle} value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>

      <Field label="Zaměstnavatel">
        <select style={selectStyle} value={employerId} onChange={(e) => setEmployerId(e.target.value)}>
          {employers.map((e) => <option key={e.id} value={e.id}>{e.name} ({typeLabel(e.type)})</option>)}
        </select>
      </Field>

      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <Field label="Začátek">
            <input type="time" style={inputStyle} value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Konec">
            <input type="time" style={inputStyle} value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </Field>
        </div>
      </div>

      <Field label="Pauza (min)">
        <input type="number" min="0" style={inputStyle} value={effectivePause} onChange={(e) => setPauseMin(e.target.value)} />
      </Field>

      <WarningList items={warnings} />

      {employer?.track_tips !== false && (
        <Field label="Dýška (Kč)">
          <input type="number" min="0" style={inputStyle} value={tip} onChange={(e) => setTip(e.target.value)} />
        </Field>
      )}

      {employer?.track_bonus !== false && (
        <Field label="Bonus (Kč)">
          <input type="number" min="0" style={inputStyle} value={bonus} onChange={(e) => setBonus(e.target.value)} />
        </Field>
      )}

      {employer?.track_consumption === true && (
        <Field label="Jídlo / pití (Kč, před slevou)">
          <input
            type="number"
            min="0"
            style={inputStyle}
            value={consumptionAmount}
            onChange={(e) => setConsumptionAmount(e.target.value)}
          />
          {Number(consumptionAmount) > 0 && (
            <p style={{ fontSize: 11, color: C.sub, margin: "5px 0 0" }}>
              Sleva {Number(employer?.employee_discount_pct) || 0} % · z výplaty se odečte {fmtK(consumptionDeduction({ consumption_amount: consumptionAmount }, employer))} Kč
            </p>
          )}
        </Field>
      )}

      <Field label="Stav směny">
        <StatusSegment value={status} onChange={setStatus} disabled={!ended ? ["worked"] : []} hint={NOT_YET_HINT} />
      </Field>

      <Field label="Poznámka (nepovinné)">
        <textarea
          style={{ ...inputStyle, minHeight: 88, resize: "vertical" }}
          placeholder="Např. záskok za Kiku"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>

      <ErrorText>{error}</ErrorText>

      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button
          onClick={duplicate}
          disabled={saving}
          style={{ flex: 1, border: "none", borderRadius: 12, padding: "12px 0", background: "var(--sp-blue-soft)", color: C.blue, fontSize: 14, fontWeight: 600, cursor: "pointer", display: "flex", justifyContent: "center", alignItems: "center", gap: 6 }}
        >
          <Copy size={15} /> Duplikovat
        </button>
        <button
          onClick={remove}
          disabled={saving}
          style={{ flex: 1, border: "none", borderRadius: 12, padding: "12px 0", background: confirmDelete ? C.red : "var(--sp-loss-soft)", color: confirmDelete ? "#fff" : C.red, fontSize: 14, fontWeight: 600, fontFamily: FONT, cursor: "pointer", display: "flex", justifyContent: "center", alignItems: "center", gap: 6 }}
        >
          <Trash2 size={15} /> {confirmDelete ? "Opravdu smazat?" : "Smazat"}
        </button>
      </div>

    </Sheet>
  );
}

// Plánované směny, které už skončily – nabídne potvrzení jedním kliknutím (nic nepřepisuje samo)
function shiftEndDate(s, st) {
  const eff = st ? resolvedShiftType(s, st) : fallbackShiftType(s);
  const [sh, sm] = fmtT(eff.start_time).split(":").map(Number);
  const [eh, em] = fmtT(eff.end_time).split(":").map(Number);
  const end = new Date(`${s.shift_date}T00:00:00`); end.setHours(eh || 0, em || 0);
  if ((eh * 60 + em) <= (sh * 60 + sm)) end.setDate(end.getDate() + 1);
  return end;
}
function PendingShiftsCard({ items, employers, shiftTypes, onSetStatus, onEdit }) {
  const [busy, setBusy] = useState(null);
  if (!items.length) return null;
  const shown = items.slice(0, 3);
  const act = async (ids, status, key) => { setBusy(key); await onSetStatus(ids, status); setBusy(null); };
  return (
    <div className="spay-overview-pending" role="region" aria-label="Směny k potvrzení" style={{ margin: "14px 16px 0", background: C.card, borderRadius: 20, padding: 16, boxShadow: "var(--sp-shadow)", border: "1.5px solid var(--sp-orange-soft)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div className="spay-mascot-img" style={{ width: 52, height: 60, borderRadius: 14, background: "var(--sp-mascot-bg)", overflow: "hidden", flexShrink: 0 }}>
          <img src={`/maskot/${MASCOT_PREFIX}nevi.webp`} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom", padding: "4px 2px 0", boxSizing: "border-box" }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="spay-card-title" style={{ fontSize: 16, fontWeight: 700, color: C.ink, margin: 0 }}>{items.length === 1 ? "Proběhla tahle směna?" : `Proběhly tyhle směny? (${items.length})`}</p>
          <p style={{ fontSize: 13, color: C.sub, margin: "3px 0 0" }}>Potvrď je a započítají se do výdělku.</p>
        </div>
        {items.length > 1 && (
          <button type="button" disabled={!!busy} onClick={() => act(items.map((x) => x.id), "worked", "all")} style={{ border: "none", background: C.blue, color: "#fff", borderRadius: 12, padding: "9px 12px", fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>{busy === "all" ? "Ukládám…" : "Potvrdit vše"}</button>
        )}
      </div>
      <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
        {shown.map((x) => {
          const emp = employers.find((e) => e.id === x.employer_id);
          const st = shiftTypes.find((t) => t.id === x.shift_type_id);
          const eff = st ? resolvedShiftType(x, st) : fallbackShiftType(x);
          const d = new Date(`${x.shift_date}T00:00:00`);
          return (
            <div key={x.id} className="spay-pending-row" style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--sp-muted-card)", borderRadius: 14, padding: "10px 12px", flexWrap: "wrap" }}>
              <div style={{ width: 4, alignSelf: "stretch", borderRadius: 4, background: emp?.icon_color || C.blue }} />
              <button type="button" onClick={() => onEdit(x)} style={{ flex: "1 1 140px", minWidth: 0, border: "none", background: "none", padding: 0, textAlign: "left", cursor: "pointer", fontFamily: FONT }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{emp?.name || "Směna"}</span>
                <span style={{ display: "block", fontSize: 12, color: C.sub }}>{d.toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "numeric" })} · {fmtT(eff.start_time)}–{fmtT(eff.end_time)}</span>
              </button>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" disabled={!!busy} onClick={() => act([x.id], "worked", x.id)} style={{ border: "none", background: "var(--sp-green-soft)", color: "var(--sp-pos-text)", borderRadius: 10, padding: "8px 10px", fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>{busy === x.id ? "…" : "✓ Odpracováno"}</button>
                <button type="button" disabled={!!busy} onClick={() => act([x.id], "cancelled", x.id + "c")} style={{ border: "none", background: "transparent", color: C.sub, borderRadius: 10, padding: "8px 8px", fontSize: 13, fontWeight: 600, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>{busy === x.id + "c" ? "…" : "Nekonala se"}</button>
              </div>
            </div>
          );
        })}
        {items.length > shown.length && <p style={{ fontSize: 12, color: C.sub, margin: "2px 0 0" }}>a další {items.length - shown.length} ve Směnách (štítek „Zkontroluj stav“)</p>}
      </div>
    </div>
  );
}

function OverviewScreen({ employers, shiftTypes, shifts, userName, avatar, onOpenSettings, goalSlot, onSetStatus, onEditShift }) {
  const now = new Date();
  const currentMonthKey = localKey(now).slice(0, 7);

  const availableMonths = Array.from(new Set([
    currentMonthKey,
    ...shifts.map((s) => (s.shift_date || "").slice(0, 7)).filter(Boolean),
  ])).sort((a, b) => b.localeCompare(a));

  const [monthKey, setMonthKey] = useState(currentMonthKey);
  const [trendYear, setTrendYear] = useState(new Date().getFullYear());
  const [showAllLimits, setShowAllLimits] = useState(false);

  const monthDate = new Date(`${monthKey}-01T00:00:00`);
  const monthLabel = monthDate.toLocaleDateString(LOCALE, { month: "long", year: "numeric" });

  useEffect(() => {
    setTrendYear(monthDate.getFullYear());
  }, [monthKey]);
  const monthShifts = shifts.filter((s) => s.shift_date.startsWith(monthKey) && !isLiveShift(s));
  const workedShifts = monthShifts.filter((s) => (s.status || "worked") === "worked");
  const plannedShifts = monthShifts.filter((s) => s.status === "planned");
  const cancelledShifts = monthShifts.filter((s) => s.status === "cancelled");

  const totalsForShifts = (items) => {
    let wage = 0, tips = 0, bonuses = 0, deductions = 0, hours = 0;
    items.forEach((s) => {
      const emp = employers.find((e) => e.id === s.employer_id);
      const st = shiftTypes.find((t) => t.id === s.shift_type_id);
      if (!emp || !st) return;
      const effectiveType = resolvedShiftType(s, st);
      wage += payForShift(s, emp, effectiveType);
      tips += Number(s.tip) || 0;
      bonuses += Number(s.bonus) || 0;
      deductions += consumptionDeduction(s, emp);
      hours += hoursForShift(s, effectiveType);
    });
    return { wage, tips, bonuses, deductions, hours, total: wage + tips + bonuses - deductions };
  };

  const workedTotals = totalsForShifts(workedShifts);
  const plannedTotals = totalsForShifts(plannedShifts);
  const estimatedTotal = workedTotals.total + plannedTotals.total;

  const cancelledLoss = cancelledShifts.reduce((sum, s) => {
    const emp = employers.find((e) => e.id === s.employer_id);
    const st = shiftTypes.find((t) => t.id === s.shift_type_id);
    if (!emp || !st) return sum;

    const effectiveType = resolvedShiftType(s, st);

    // U zrušené směny počítáme peníze, které by člověk za směnu získal.
    // Neodečítáme jídlo/pití, protože při zrušené směně k této útratě nedošlo.
    return (
      sum +
      payForShift(s, emp, effectiveType) +
      (Number(s.tip) || 0) +
      (Number(s.bonus) || 0)
    );
  }, 0);


  const wageTotal = workedTotals.wage;
  const tipsTotal = workedTotals.tips;
  const bonusesTotal = workedTotals.bonuses;
  const deductionsTotal = workedTotals.deductions;
  const monthTotal = workedTotals.total;
  const monthHours = workedTotals.hours;

  const monthTotalsForKey = (key) => {
    const items = shifts.filter((s) =>
      s.shift_date?.startsWith(key) &&
      !isLiveShift(s) &&
      (s.status || "worked") === "worked"
    );
    return totalsForShifts(items);
  };

  const previousMonthDate = new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1);
  const previousMonthKey = `${previousMonthDate.getFullYear()}-${String(previousMonthDate.getMonth() + 1).padStart(2, "0")}`;
  const previousTotals = monthTotalsForKey(previousMonthKey);

  const earningsChange = previousTotals.total > 0
    ? ((workedTotals.total - previousTotals.total) / previousTotals.total) * 100
    : null;
  const hoursChange = previousTotals.hours > 0
    ? ((workedTotals.hours - previousTotals.hours) / previousTotals.hours) * 100
    : null;

  // Trendy zobrazují celý vybraný rok, takže jde porovnávat i mezi různými roky.
  const trendMonths = Array.from({ length: 12 }, (_, index) => {
    const d = new Date(trendYear, index, 1);
    const key = `${trendYear}-${String(index + 1).padStart(2, "0")}`;
    const totals = monthTotalsForKey(key);
    return {
      key,
      label: d.toLocaleDateString(LOCALE, { month: "short" }).replace(".", ""),
      total: totals.total,
      hours: totals.hours,
    };
  });

  const trendMax = Math.max(1, ...trendMonths.map((m) => m.total));

  const lastYearKey = `${monthDate.getFullYear() - 1}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`;
  const lastYearTotals = monthTotalsForKey(lastYearKey);
  const yearEarningsChange = lastYearTotals.total > 0
    ? ((workedTotals.total - lastYearTotals.total) / lastYearTotals.total) * 100
    : null;
  const yearHoursChange = lastYearTotals.hours > 0
    ? ((workedTotals.hours - lastYearTotals.hours) / lastYearTotals.hours) * 100
    : null;

  const todayStr = localKey();
  const nowTs = Date.now();
  const pendingShifts = shifts
    .filter((s) => s.status === "planned" && !isLiveShift(s) && s.shift_date <= todayStr && shiftEndDate(s, shiftTypes.find((t) => t.id === s.shift_type_id)).getTime() <= nowTs)
    .sort((a, b) => a.shift_date.localeCompare(b.shift_date));
  const futureWorked = shifts
    .filter((s) => (s.status || "worked") === "worked" && !isLiveShift(s) && !s.started_at && s.shift_date >= todayStr && !shiftHasEnded(s.shift_date, ...(() => { const st = shiftTypes.find((t) => t.id === s.shift_type_id); const eff = st ? resolvedShiftType(s, st) : fallbackShiftType(s); return [eff.start_time, eff.end_time]; })()))
    .sort((a, b) => a.shift_date.localeCompare(b.shift_date));
  const nextShifts = shifts
    .filter((s) => s.status === "planned" && s.shift_date >= todayStr && !isLiveShift(s))
    .sort((a, b) => (a.shift_date + (a.start_time || "")).localeCompare(b.shift_date + (b.start_time || "")))
    .slice(0, 4);

  const upcoming = [...plannedShifts]
    .sort((a, b) => a.shift_date.localeCompare(b.shift_date))
    .slice(0, 3);

  const limitYear = monthDate.getFullYear();
  const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
  const monthEndKey = `${monthEnd.getFullYear()}-${String(monthEnd.getMonth() + 1).padStart(2, "0")}-${String(monthEnd.getDate()).padStart(2, "0")}`;
  const workedAll = shifts.filter((s) => (s.status || "worked") === "worked" && !isLiveShift(s));
  const shiftHours = (s) => {
    const st = shiftTypes.find((t) => t.id === s.shift_type_id);
    return st ? hoursForShift(s, resolvedShiftType(s, st)) : 0;
  };
  const shiftWage = (s, e) => {
    const st = shiftTypes.find((t) => t.id === s.shift_type_id);
    return (st ? payForShift(s, e, resolvedShiftType(s, st)) : 0) + (Number(s.bonus) || 0);
  };
  const dppLimits = employers
    .filter((e) => (e.type || "DPP") === "DPP")
    .map((e) => {
      const used = workedShifts.filter((s) => s.employer_id === e.id).reduce((sum, s) => sum + shiftWage(s, e), 0);
      // Zákonná hranice (nejvyšší odměna bez odvodů) a vlastní limit uživatele držíme zvlášť.
      const legal = odvodyHranice(limitYear, "DPP") - 1;
      const rawCustom = Number(e.monthly_limit) || 0;
      const custom = rawCustom > 0 && rawCustom < legal && !isLegacyLegalLimit(rawCustom) ? rawCustom : 0;
      const limit = legal;
      const yearHours = workedAll
        .filter((s) => s.employer_id === e.id && s.shift_date.startsWith(String(limitYear)) && s.shift_date <= monthEndKey)
        .reduce((sum, s) => sum + shiftHours(s), 0);
      return { id: e.id, kind: "DPP", name: e.name || "Brigáda", limit, custom: custom > 0 ? custom : null, used, yearHours };
    });
  const dpcLimits = employers
    .filter((e) => e.type === "DPC")
    .map((e) => {
      const used = workedShifts.filter((s) => s.employer_id === e.id).reduce((sum, s) => sum + shiftWage(s, e), 0);
      const from = new Date(monthEnd); from.setDate(from.getDate() - 7 * 52 + 1);
      const fromKey = localKey(from);
      const items = workedAll.filter((s) => s.employer_id === e.id && s.shift_date >= fromKey && s.shift_date <= monthEndKey);
      const first = items.reduce((m, s) => (s.shift_date < m ? s.shift_date : m), monthEndKey);
      const weeks = Math.max(1, Math.min(52, Math.ceil((monthEnd - new Date(`${first}T00:00:00`)) / (7 * 86400000))));
      const avgWeek = items.reduce((sum, s) => sum + shiftHours(s), 0) / weeks;
      return { id: e.id, kind: "DPC", name: e.name || "Brigáda", used, threshold: odvodyHranice(limitYear, "DPC"), avgWeek };
    });

  // Při více zaměstnavatelích ukážeme nejdřív ty, u kterých se letos něco děje.
  const limitActive = (l) => l.used > 0 || (l.yearHours || 0) > 0 || (l.avgWeek || 0) > 0;
  const limitScore = (l) => l.kind === "DPP" ? Math.max(l.used / (l.custom || l.limit), (l.yearHours || 0) / DPP_MAX_HODIN_ROCNE) : (l.avgWeek || 0) / DPC_MAX_HODIN_TYDNE;
  const allLimits = [...dppLimits, ...dpcLimits].sort((a, b) => limitScore(b) - limitScore(a));
  const activeLimits = allLimits.filter(limitActive);
  const idleLimits = allLimits.filter((l) => !limitActive(l));
  const baseLimits = activeLimits.length ? activeLimits : allLimits.slice(0, 2);
  const shownLimits = showAllLimits ? allLimits : baseLimits;
  const hiddenLimits = allLimits.filter((l) => !shownLimits.includes(l));
  const shownDpp = shownLimits.filter((l) => l.kind === "DPP");
  const shownDpc = shownLimits.filter((l) => l.kind === "DPC");

  const tile = (label, value, bg, color = C.ink) => (
    <div style={{
      background: bg,
      borderRadius: 14,
      padding: "13px 12px",
      minHeight: 78,
      boxSizing: "border-box",
    }}>
      <p style={{ fontSize: 12, fontWeight: 500, color: C.sub, margin: "0 0 5px" }}>{label}</p>
      <p style={{ fontSize: 18, fontWeight: 700, color, margin: 0, letterSpacing: "-0.01em", fontVariantNumeric: "tabular-nums" }}>{value}</p>
    </div>
  );

  return (
    <div className={`spay-overview${(pendingShifts.length || futureWorked.length) && onSetStatus ? " has-pending" : ""}`} style={{ maxWidth: 560, margin: "0 auto", paddingBottom: 40 }}>
      <div className="spay-overview-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, margin: "14px 18px 0" }}>
        <div>
          <p style={{ fontSize: 36, fontWeight: 700, color: C.ink, margin: 0, letterSpacing: "-0.035em", lineHeight: 1.05 }}>Přehled</p>
          {userName && (
            <p style={{ fontSize: 14, color: C.ink, fontWeight: 600, margin: "7px 0 0" }}>
              Užij si další směnu, <span style={{ color: C.blue }}>{userName}</span> 👋
            </p>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <select
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            style={monthSelectStyle}
            aria-label="Vybrat měsíc"
          >
            {availableMonths.map((key) => {
              const d = new Date(`${key}-01T00:00:00`);
              const label = d.toLocaleDateString(LOCALE, { month: "long", year: "numeric" });
              return <option key={key} value={key}>{label}</option>;
            })}
          </select>
          {/* profil jen v dolní liště / menu */}

        </div>
      </div>

      {onSetStatus && <PendingShiftsCard items={pendingShifts} employers={employers} shiftTypes={shiftTypes} onSetStatus={onSetStatus} onEdit={onEditShift} />}
      {onSetStatus && futureWorked.length > 0 && (
        <div className="spay-overview-fixfuture" role="status" style={{ margin: "14px 16px 0", background: "var(--sp-orange-soft)", borderRadius: 18, padding: "12px 14px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <p style={{ flex: "1 1 220px", margin: 0, fontSize: 13, color: "var(--sp-warn-text)", lineHeight: 1.45 }}>
            ⚠️ {futureWorked.length === 1 ? "1 směna v\u00a0budoucnu je" : `${futureWorked.length} ${futureWorked.length < 5 ? "směny" : "směn"} v\u00a0budoucnu ${futureWorked.length < 5 ? "jsou" : "je"}`} označen{futureWorked.length === 1 ? "á" : futureWorked.length < 5 ? "é" : "o"} jako odpracovan{futureWorked.length === 1 ? "á" : futureWorked.length < 5 ? "é" : "ých"} a{"\u00a0"}počítá se do výdělku.
          </p>
          <button type="button" onClick={() => onSetStatus(futureWorked.map((x) => x.id), "planned")} style={{ border: "none", background: C.card, color: C.ink, borderRadius: 12, padding: "9px 12px", fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>Přepnout na plánované</button>
        </div>
      )}

      <div className="spay-overview-forecast" style={{
        margin: "22px 16px 0",
        background: C.blue,
        borderRadius: 22,
        padding: "18px 18px 16px",
        color: "#fff",
        boxShadow: "0 12px 28px rgba(10,111,230,0.22)",
      }}>
        <p style={{ fontSize: 13, fontWeight: 600, opacity: 0.92, margin: "0 0 6px" }}>Odhad výplaty do konce měsíce</p>
        <p className="spay-forecast-value" style={{ fontSize: 34, fontWeight: 800, margin: 0, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}><CountUp value={estimatedTotal} /> Kč</p>
        <p style={{ fontSize: 12, opacity: 0.85, margin: "4px 0 0" }}>Z odpracovaných a naplánovaných směn</p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 14 }}>
          <div style={{ background: "rgba(255,255,255,0.14)", borderRadius: 12, padding: "9px 11px" }}>
            <p style={{ fontSize: 12, opacity: 0.9, margin: 0 }}>Vyděláno</p>
            <p style={{ fontSize: 18, fontWeight: 700, margin: "2px 0 0", fontVariantNumeric: "tabular-nums" }}><CountUp value={workedTotals.total} /> Kč</p>
          </div>
          <div style={{ background: "rgba(255,255,255,0.14)", borderRadius: 12, padding: "9px 11px" }}>
            <p style={{ fontSize: 12, opacity: 0.9, margin: 0 }}>Naplánováno</p>
            <p style={{ fontSize: 18, fontWeight: 700, margin: "2px 0 0", fontVariantNumeric: "tabular-nums" }}><CountUp value={plannedTotals.total} /> Kč</p>
          </div>
        </div>
      </div>

      {(() => {
        const n = workedShifts.length;
        const p = plannedShifts.length;
        const pl = (k, a, b, c) => (k === 1 ? a : k < 5 && k > 0 ? b : c);
        let m;
        if (n === 0 && p === 0) m = ["nevi", "Tenhle měsíc je zatím prázdný", "Přidej první směnu přes modré + a hned uvidíš, kolik vyděláš."];
        else if (p > 0 && n === 0) m = ["palec", "Máš to naplánované!", `Čeká tě ${p}\u00a0${pl(p, "směna", "směny", "směn")}. Hodně štěstí!`];
        else if (p > 0) m = ["palec", "Jen tak dál!", `Máš ${n}\u00a0${pl(n, "odpracovanou směnu", "odpracované směny", "odpracovaných směn")} a ${p}\u00a0${pl(p, "naplánovanou", "naplánované", "naplánovaných")}.`];
        else if (monthKey === currentMonthKey) m = ["skace", "Paráda, makáš!", `Tento měsíc už máš ${n}\u00a0${pl(n, "směnu", "směny", "směn")}. Naplánuj si další.`];
        else m = ["skace", "Hezký měsíc!", `Odpracováno ${n}\u00a0${pl(n, "směna", "směny", "směn")} za ${fmtK(workedTotals.total)} Kč.`];
        return <div className="spay-overview-mascot"><MascotCard pose={m[0]} title={m[1]} text={m[2]} /></div>;
      })()}
      {goalSlot && <div className="spay-goal-mobile" style={{ margin: "14px 16px 0" }}>{goalSlot}</div>}
      {(() => {
        return null;
      })()}

      <div className="spay-overview-summary" style={{ margin: "14px 16px 0", background: C.card, borderRadius: 20, padding: "16px", boxShadow: "var(--sp-shadow)" }}>
        <p className="spay-card-title" style={{ fontSize: 16, fontWeight: 700, color: C.ink, margin: "0 0 12px" }}>Souhrn měsíce</p>
        <div className="spay-summary-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
          {tile("Směny", String(workedShifts.length), "var(--sp-muted-card)")}
          {tile("Odpracováno", `${fmtH(monthHours)} h`, "var(--sp-muted-card)")}
          {tile("Mzda", `${fmtK(wageTotal)} Kč`, "var(--sp-wage-soft)", "var(--sp-wage-text)")}
          {tile("Dýška", `${fmtK(tipsTotal)} Kč`, "var(--sp-muted-card)")}
          {tile("Bonusy", `${fmtK(bonusesTotal)} Kč`, "var(--sp-muted-card)")}
          {tile("Jídlo / pití", Math.round(deductionsTotal) > 0 ? `−${fmtK(deductionsTotal)} Kč` : "0 Kč", "var(--sp-muted-card)", Math.round(deductionsTotal) > 0 ? "var(--sp-deduction-text)" : C.ink)}
        </div>
        <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--sp-total-soft)", color: "var(--sp-total-text)", borderRadius: 14, padding: "12px 14px" }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Celkem tento měsíc</span>
          <span style={{ fontSize: 18, fontWeight: 800 }}><CountUp value={monthTotal} /> Kč</span>
        </div>
      </div>

      {(dppLimits.length > 0 || dpcLimits.length > 0) && (
        <div className="spay-overview-limit" style={{ margin: "14px 16px 0", background: C.card, borderRadius: 20, padding: "16px", boxShadow: "var(--sp-shadow)" }}>
          <p className="spay-card-title" style={{ fontSize: 16, fontWeight: 700, color: C.ink, margin: 0 }}>Limity podle zákona</p>
          {shownDpp.map((l) => {
            const pct = Math.min(100, Math.round((l.used / l.limit) * 100));
            const over = l.used > l.limit;
            const overCustom = !over && l.custom != null && l.used > l.custom;
            const near = !over && !overCustom && (pct >= 85 || (l.custom != null && l.used >= l.custom * 0.85));
            const color = over ? C.red : overCustom || near ? C.orange : C.blue;
            const customPct = l.custom != null ? Math.min(100, (l.custom / l.limit) * 100) : null;
            const hPct = Math.min(100, Math.round((l.yearHours / DPP_MAX_HODIN_ROCNE) * 100));
            const hOver = l.yearHours > DPP_MAX_HODIN_ROCNE;
            return (
              <div key={l.id} className="spay-limit-row" style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.line}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14, color: C.ink, fontWeight: 600 }}>
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.name} <span style={{ color: C.sub, fontWeight: 500 }}>· DPP</span></span>
                  <span title="Vyděláno / zákonná hranice bez odvodů" style={{ color: C.sub, fontWeight: 500, fontSize: 13, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{fmtK(l.used)} / {fmtK(l.limit)} Kč</span>
                </div>
                <div style={{ position: "relative", height: 8, borderRadius: 5, background: "var(--sp-blue-soft)", overflow: "hidden", marginTop: 6 }}>
                  <div className="spay-bar-fill" style={{ width: `${Math.max(pct, 2)}%`, height: "100%", borderRadius: 5, background: color }} />
                  {customPct != null && customPct < 100 && <div title={`Tvůj limit ${fmtK(l.custom)} Kč`} style={{ position: "absolute", top: 0, bottom: 0, left: `calc(${customPct}% - 1px)`, width: 2, background: "var(--sp-ink)", opacity: 0.55 }} />}
                </div>
                <p style={{ fontSize: 13, color: over ? "var(--sp-loss-text)" : overCustom || near ? "var(--sp-warn-text)" : C.sub, margin: "6px 0 0" }}>
                  {over ? `Nad zákonnou hranicí o ${fmtK(l.used - l.limit)} Kč – z celé odměny se platí odvody` : `Do odvodů zbývá ${fmtK(l.limit - l.used)} Kč${near && !l.custom ? " – blížíš se k hranici" : !overCustom && !near ? " · v pořádku ✓" : ""}`}
                </p>
                {l.custom != null && (
                  <p style={{ fontSize: 13, color: overCustom || near ? "var(--sp-warn-text)" : C.sub, margin: "3px 0 0" }}>
                    {overCustom ? `Nad tvým limitem ${fmtK(l.custom)} Kč o ${fmtK(l.used - l.custom)} Kč` : `Tvůj limit ${fmtK(l.custom)} Kč · zbývá ${fmtK(Math.max(0, l.custom - l.used))} Kč`}
                  </p>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: hOver ? "var(--sp-loss-text)" : C.sub, marginTop: 8, fontVariantNumeric: "tabular-nums" }}>
                  <span>Hodiny za rok {limitYear}</span>
                  <span>{fmtH(l.yearHours)} / {DPP_MAX_HODIN_ROCNE} h</span>
                </div>
                <div style={{ height: 5, borderRadius: 4, background: "var(--sp-blue-soft)", overflow: "hidden", marginTop: 4 }}>
                  <div className="spay-bar-fill" style={{ width: `${Math.max(hPct, 2)}%`, height: "100%", borderRadius: 4, background: hOver ? C.red : hPct >= 85 ? C.orange : C.navy }} />
                </div>
              </div>
            );
          })}
          {shownDpc.map((l) => {
            const pct = Math.min(100, Math.round((l.avgWeek / DPC_MAX_HODIN_TYDNE) * 100));
            const over = l.avgWeek > DPC_MAX_HODIN_TYDNE;
            return (
              <div key={l.id} className="spay-limit-row" style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.line}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14, color: C.ink, fontWeight: 600 }}>
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.name} <span style={{ color: C.sub, fontWeight: 500 }}>· DPČ</span></span>
                  <span style={{ color: C.sub, fontWeight: 500, fontSize: 13, whiteSpace: "nowrap" }}>Ø {fmtH(l.avgWeek)} / {DPC_MAX_HODIN_TYDNE} h týdně</span>
                </div>
                <div style={{ height: 8, borderRadius: 5, background: "var(--sp-blue-soft)", overflow: "hidden", marginTop: 6 }}>
                  <div className="spay-bar-fill" style={{ width: `${Math.max(pct, 2)}%`, height: "100%", borderRadius: 5, background: over ? C.red : pct >= 85 ? C.orange : C.blue }} />
                </div>
                <p style={{ fontSize: 13, color: over ? "var(--sp-loss-text)" : C.sub, margin: "6px 0 0" }}>
                  {over ? "Průměr za posledních 52 týdnů je nad polovinou úvazku" : "Průměr za posledních 52 týdnů · v pořádku ✓"}
                  {" · "}{l.used >= l.threshold ? `odvody se platí (od ${fmtK(l.threshold)} Kč)` : `bez odvodů (do ${fmtK(l.threshold - 1)} Kč)`}
                </p>
              </div>
            );
          })}
          {(hiddenLimits.length > 0 || showAllLimits) && allLimits.length > baseLimits.length && (
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <span style={{ fontSize: 13, color: C.sub, minWidth: 0 }}>
                {showAllLimits ? "Zobrazeny všechny brigády" : `${hiddenLimits.length} ${hiddenLimits.length === 1 ? "další brigáda" : hiddenLimits.length < 5 ? "další brigády" : "dalších brigád"} bez výdělku`}
              </span>
              <button type="button" className="spay-link-btn" onClick={() => setShowAllLimits((v) => !v)} style={{ border: "none", background: "var(--sp-blue-soft)", color: "var(--sp-chip-text)", borderRadius: 999, padding: "6px 12px", fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}>
                {showAllLimits ? "Skrýt" : "Zobrazit"}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="spay-overview-trends" style={{ margin: "14px 16px 0", background: C.card, borderRadius: 20, padding: "16px", boxShadow: "var(--sp-shadow)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div>
            <p className="spay-card-title" style={{ fontSize: 16, fontWeight: 700, color: C.ink, margin: 0 }}>Trendy</p>
            <p style={{ fontSize: 12, color: C.sub, margin: "4px 0 0" }}>Porovnání měsíců a roků</p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              onClick={() => setTrendYear((year) => year - 1)}
              aria-label="Předchozí rok"
              style={{ width: 28, height: 28, borderRadius: 9, border: "none", background: "var(--sp-muted-card)", color: C.ink, cursor: "pointer", fontSize: 17 }}
            >
              ‹
            </button>
            <span style={{ minWidth: 42, textAlign: "center", fontSize: 12, fontWeight: 700, color: C.ink }}>{trendYear}</span>
            <button
              type="button"
              onClick={() => setTrendYear((year) => year + 1)}
              aria-label="Další rok"
              style={{ width: 28, height: 28, borderRadius: 9, border: "none", background: "var(--sp-muted-card)", color: C.ink, cursor: "pointer", fontSize: 17 }}
            >
              ›
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 13 }}>
          <div style={{ background: "var(--sp-muted-card)", borderRadius: 14, padding: "12px" }}>
            <p style={{ fontSize: 12, color: C.sub, margin: 0 }}>Vybraný měsíc</p>
            <p style={{ fontSize: 17, fontWeight: 700, color: C.ink, margin: "4px 0 0", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{fmtK(workedTotals.total)} Kč</p>
          </div>
          <div style={{ background: "var(--sp-muted-card)", borderRadius: 14, padding: "12px" }}>
            <p style={{ fontSize: 12, color: C.sub, margin: 0 }}>Předchozí měsíc</p>
            <p style={{ fontSize: 17, fontWeight: 700, color: C.ink, margin: "4px 0 0", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{fmtK(previousTotals.total)} Kč</p>
          </div>
          <div style={{ background: "var(--sp-muted-card)", borderRadius: 14, padding: "12px" }}>
            <p style={{ fontSize: 12, color: C.sub, margin: 0 }}>Stejný měsíc loni</p>
            <p style={{ fontSize: 17, fontWeight: 700, color: C.ink, margin: "4px 0 0", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{fmtK(lastYearTotals.total)} Kč</p>
          </div>
        </div>

        <div style={{ marginTop: 15 }}>
          <div className="spay-trend-chart" style={{ display: "grid", gridTemplateColumns: "repeat(12, minmax(0, 1fr))", alignItems: "end", gap: 4, height: 132 }}>
            {trendMonths.map((m) => {
              const height = m.total <= 0 ? 4 : Math.max(10, Math.round((m.total / trendMax) * 84));
              const short = m.total >= 1000 ? `${(Math.round(m.total / 100) / 10).toLocaleString("cs-CZ")}\u00a0tis.` : fmtK(m.total);
              const active = m.key === monthKey;
              return (
                <div key={m.key} style={{ minWidth: 0, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: 5 }}>
                  {m.total > 0 && <span className={`spay-trend-val${active ? " on" : ""}`} style={{ fontSize: 11, fontWeight: 700, color: active ? C.blue : C.sub, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{short}</span>}
                  <button
                    type="button"
                    onClick={() => setMonthKey(m.key)}
                    title={`${m.label}: ${fmtK(m.total)} Kč`}
                    aria-label={`Zobrazit ${m.label}, ${fmtK(m.total)} Kč`}
                    className="spay-trend-bar"
                    style={{
                      width: "72%",
                      maxWidth: 26,
                      height,
                      border: "none",
                      padding: 0,
                      borderRadius: "7px 7px 4px 4px",
                      background: active ? C.blue : "var(--sp-trend)",
                      cursor: "pointer",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setMonthKey(m.key)}
                    style={{
                      border: "none",
                      background: "transparent",
                      padding: 0,
                      cursor: "pointer",
                      fontFamily: FONT,
                      fontSize: 11,
                      color: active ? C.blue : C.sub,
                      fontWeight: active ? 700 : 500,
                      textTransform: "capitalize",
                    }}
                  >
                    {m.label}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ height: 1, background: C.line, margin: "13px 0 11px" }} />

        <div style={{ background: "var(--sp-muted-card)", borderRadius: 13, padding: "12px" }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: C.sub, margin: "0 0 9px" }}>
            Srovnání
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: "7px 12px", alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: C.ink }}>Výdělek</span>
            <span style={{ fontSize: 12, color: C.sub, textAlign: "right" }}>vs. měsíc</span>
            <span style={{
              fontSize: 13,
              fontWeight: 700,
              color: earningsChange == null || Math.round(earningsChange) === 0 ? C.sub : earningsChange > 0 ? "var(--sp-pos-text)" : "var(--sp-loss-text)",
              textAlign: "right",
              whiteSpace: "nowrap"
            }}>
              {earningsChange == null ? "—" : `${Math.round(earningsChange) > 0 ? "+" : Math.round(earningsChange) < 0 ? "−" : ""}${Math.abs(Math.round(earningsChange))} %`}
            </span>

            <span style={{ fontSize: 13, fontWeight: 600, color: C.ink }}></span>
            <span style={{ fontSize: 12, color: C.sub, textAlign: "right" }}>vs. loni</span>
            <span style={{
              fontSize: 13,
              fontWeight: 700,
              color: yearEarningsChange == null || Math.round(yearEarningsChange) === 0 ? C.sub : yearEarningsChange > 0 ? "var(--sp-pos-text)" : "var(--sp-loss-text)",
              textAlign: "right",
              whiteSpace: "nowrap"
            }}>
              {yearEarningsChange == null ? "—" : `${Math.round(yearEarningsChange) > 0 ? "+" : Math.round(yearEarningsChange) < 0 ? "−" : ""}${Math.abs(Math.round(yearEarningsChange))} %`}
            </span>

            <div style={{ gridColumn: "1 / -1", height: 1, background: C.line, margin: "2px 0" }} />

            <span style={{ fontSize: 13, fontWeight: 600, color: C.ink }}>Hodiny</span>
            <span style={{ fontSize: 12, color: C.sub, textAlign: "right" }}>vs. měsíc</span>
            <span style={{
              fontSize: 13,
              fontWeight: 700,
              color: hoursChange == null || Math.round(hoursChange) === 0 ? C.sub : hoursChange > 0 ? "var(--sp-pos-text)" : "var(--sp-loss-text)",
              textAlign: "right",
              whiteSpace: "nowrap"
            }}>
              {hoursChange == null ? "—" : `${Math.round(hoursChange) > 0 ? "+" : Math.round(hoursChange) < 0 ? "−" : ""}${Math.abs(Math.round(hoursChange))} %`}
            </span>

            <span style={{ fontSize: 13, fontWeight: 600, color: C.ink }}></span>
            <span style={{ fontSize: 12, color: C.sub, textAlign: "right" }}>vs. loni</span>
            <span style={{
              fontSize: 13,
              fontWeight: 700,
              color: yearHoursChange == null || Math.round(yearHoursChange) === 0 ? C.sub : yearHoursChange > 0 ? "var(--sp-pos-text)" : "var(--sp-loss-text)",
              textAlign: "right",
              whiteSpace: "nowrap"
            }}>
              {yearHoursChange == null ? "—" : `${Math.round(yearHoursChange) > 0 ? "+" : Math.round(yearHoursChange) < 0 ? "−" : ""}${Math.abs(Math.round(yearHoursChange))} %`}
            </span>
          </div>
        </div>

        <div
          style={{
            marginTop: 8,
            background: cancelledLoss > 0 ? "var(--sp-red-soft)" : "var(--sp-muted-card)",
            borderRadius: 13,
            padding: "12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <p style={{ fontSize: 12, fontWeight: 700, color: C.sub, margin: 0 }}>Ztráta za zrušené směny</p>
            <p style={{ fontSize: 13, color: C.sub, margin: "4px 0 0" }}>
              {cancelledShifts.length === 0
                ? "Žádné zrušené směny"
                : `${cancelledShifts.length} ${cancelledShifts.length === 1 ? "zrušená směna" : cancelledShifts.length < 5 ? "zrušené směny" : "zrušených směn"}`}
            </p>
          </div>

          <p
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: cancelledLoss > 0 ? "var(--sp-loss-text)" : C.sub,
              margin: 0,
              whiteSpace: "nowrap",
            }}
          >
            {cancelledLoss > 0 ? `−${fmtK(cancelledLoss)} Kč` : "0 Kč"}
          </p>
        </div>
      </div>

      <div className="spay-overview-upcoming" style={{ margin: "14px 16px 0", background: C.card, borderRadius: 20, padding: "16px", boxShadow: "var(--sp-shadow)" }}>
        <p className="spay-card-title" style={{ fontSize: 16, fontWeight: 700, color: C.ink, margin: 0 }}>Nejbližší směny</p>
        {nextShifts.length === 0 ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
            <div style={{ width: 66, height: 76, borderRadius: 14, background: "var(--sp-mascot-bg, #E9F2FD)", overflow: "hidden", flexShrink: 0 }}>
              <img decoding="async" src={`/maskot/${MASCOT_PREFIX}sedi.webp`} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom", padding: "6px 4px 2px", boxSizing: "border-box" }} />
            </div>
            <p style={{ fontSize: 13, color: C.sub, margin: 0, lineHeight: 1.45 }}>Zatím nemáš nic naplánováno. Přidej si další směnu a bude tady.</p>
          </div>
        ) : nextShifts.map((sh, i) => {
          const emp = employers.find((e) => e.id === sh.employer_id);
          const st = shiftTypes.find((t) => t.id === sh.shift_type_id);
          const eff = st ? resolvedShiftType(sh, st) : null;
          const d = new Date(`${sh.shift_date}T00:00:00`);
          const diff = Math.round((d - new Date(`${todayStr}T00:00:00`)) / 86400000);
          const when = diff === 0 ? "dnes" : diff === 1 ? "zítra" : diff < 5 ? `za ${diff} dny` : `za ${diff} dní`;
          return (
            <div key={sh.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 0 0", marginTop: i ? 11 : 8, borderTop: i ? `0.5px solid ${C.line}` : "none" }}>
              <div style={{ width: 4, alignSelf: "stretch", minHeight: 34, borderRadius: 4, background: emp?.icon_color || C.blue, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: C.ink, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{emp?.name || "Směna"}</p>
                <p style={{ fontSize: 12, color: C.sub, margin: "3px 0 0" }}>{d.toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "numeric" })}{eff ? ` · ${fmtT(eff.start_time)}–${fmtT(eff.end_time)}` : ""}</p>
              </div>
              <span className="spay-chip" style={{ fontSize: 12, fontWeight: 700, color: "var(--sp-chip-text)", background: "var(--sp-blue-soft)", borderRadius: 999, padding: "4px 10px", whiteSpace: "nowrap" }}>{when}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function SwipeableShiftRow({ children, onEdit, onDelete, isLast }) {
  const [offset, setOffset] = useState(0);
  const [startX, setStartX] = useState(null);
  const [dragging, setDragging] = useState(false);
  const deleteWidth = 86;

  const onTouchStart = (e) => {
    setStartX(e.touches[0].clientX);
    setDragging(false);
  };

  const onTouchMove = (e) => {
    if (startX == null) return;
    const dx = e.touches[0].clientX - startX;
    if (Math.abs(dx) > 6) setDragging(true);
    const next = Math.max(-deleteWidth, Math.min(0, dx + (offset < 0 ? -deleteWidth : 0)));
    setOffset(next);
  };

  const onTouchEnd = () => {
    if (offset < -42) setOffset(-deleteWidth);
    else setOffset(0);
    setStartX(null);
    setTimeout(() => setDragging(false), 0);
  };

  return (
    <div style={{ position: "relative", overflow: "hidden", borderBottom: isLast ? "none" : `0.5px solid ${C.line}` }}>
      <button
        onClick={async () => {
          await onDelete();
          setOffset(0);
        }}
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          width: deleteWidth,
          border: "none",
          background: C.red,
          color: "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
        aria-label="Smazat směnu"
      >
        <Trash2 size={20} />
      </button>

      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onClick={() => {
          if (dragging) return;
          if (offset < 0) {
            setOffset(0);
            return;
          }
          onEdit();
        }}
        style={{
          transform: `translateX(${offset}px)`,
          transition: startX == null ? "transform 180ms ease" : "none",
          background: C.card,
          touchAction: "pan-y",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function ShiftsScreen({ employers, shiftTypes, shifts, onAdd, onStart, onEdit, refresh, onOpenSettings, notify }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [employerFilter, setEmployerFilter] = useState("all");
  const [period, setPeriod] = useState("all"); // all | month | year | custom
  const [periodMonth, setPeriodMonth] = useState(() => localKey().slice(0, 7));
  const [periodYear, setPeriodYear] = useState(() => new Date().getFullYear());
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const PAGE = 60;
  const [visible, setVisible] = useState(PAGE);
  useEffect(() => { setVisible(PAGE); }, [statusFilter, employerFilter, period, periodMonth, periodYear, rangeFrom, rangeTo]);

  const today = new Date();
  const todayKey = localKey(today);

  const mondayOf = (date) => {
    const d = new Date(date);
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  const thisMonday = mondayOf(today);
  const nextMonday = new Date(thisMonday);
  nextMonday.setDate(nextMonday.getDate() + 7);
  const afterNextMonday = new Date(thisMonday);
  afterNextMonday.setDate(afterNextMonday.getDate() + 14);
  const dateKey = localKey;

  // Výpočty pro každou směnu jen jednou (rychlé i při tisících směn)
  const empMap = React.useMemo(() => new Map(employers.map((e) => [e.id, e])), [employers]);
  const typeMap = React.useMemo(() => new Map(shiftTypes.map((t) => [t.id, t])), [shiftTypes]);
  const calcCache = React.useMemo(() => {
    const m = new Map();
    shifts.forEach((s) => {
      const emp = empMap.get(s.employer_id) || FALLBACK_EMPLOYER;
      const st = typeMap.get(s.shift_type_id) || fallbackShiftType(s);
      const eff = resolvedShiftType(s, st);
      const hours = hoursForShift(s, eff);
      const pay = payForShift(s, emp, eff);
      m.set(s.id, { emp, eff, hours, pay, total: pay + (Number(s.tip) || 0) + (Number(s.bonus) || 0) - consumptionDeduction(s, emp) });
    });
    return m;
  }, [shifts, empMap, typeMap]);
  const calcOf = (s) => calcCache.get(s.id);

  const allFinished = React.useMemo(() => shifts.filter((s) => !isLiveShift(s)), [shifts]);

  const periodRange = (() => {
    if (period === "month" && periodMonth) {
      const [y, m] = periodMonth.split("-").map(Number);
      return [`${periodMonth}-01`, localKey(new Date(y, m, 0))];
    }
    if (period === "year") return [`${periodYear}-01-01`, `${periodYear}-12-31`];
    if (period === "custom") return [rangeFrom || "0000-01-01", rangeTo || "9999-12-31"];
    return null;
  })();
  const rangeInvalid = period === "custom" && rangeFrom && rangeTo && rangeFrom > rangeTo;

  const filtered = React.useMemo(() => allFinished.filter((s) => {
    if (statusFilter !== "all" && (s.status || "worked") !== statusFilter) return false;
    if (employerFilter !== "all" && s.employer_id !== employerFilter) return false;
    if (periodRange && (s.shift_date < periodRange[0] || s.shift_date > periodRange[1])) return false;
    return true;
  }), [allFinished, statusFilter, employerFilter, periodRange?.[0], periodRange?.[1]]);

  const byDateAsc = (a, b) => (a.shift_date + (a.custom_start_time || "")).localeCompare(b.shift_date + (b.custom_start_time || ""));
  const byDateDesc = (a, b) => byDateAsc(b, a);

  const thisWeek = filtered.filter((s) => s.shift_date >= dateKey(thisMonday) && s.shift_date < dateKey(nextMonday)).sort(byDateAsc);
  const nextWeek = filtered.filter((s) => s.shift_date >= dateKey(nextMonday) && s.shift_date < dateKey(afterNextMonday)).sort(byDateAsc);
  const later = filtered.filter((s) => s.shift_date >= dateKey(afterNextMonday)).sort(byDateAsc);
  const older = filtered.filter((s) => s.shift_date < dateKey(thisMonday)).sort(byDateDesc);

  const future = allFinished
    .filter((s) => s.shift_date >= todayKey && (s.status || "worked") === "planned")
    .sort(byDateAsc);

  const nextShift = future[0] || null;

  const statusCounts = React.useMemo(() => {
    const c = { all: 0, planned: 0, worked: 0, cancelled: 0 };
    allFinished.forEach((s) => {
      if (employerFilter !== "all" && s.employer_id !== employerFilter) return;
      if (periodRange && (s.shift_date < periodRange[0] || s.shift_date > periodRange[1])) return;
      c.all += 1; c[s.status || "worked"] = (c[s.status || "worked"] || 0) + 1;
    });
    return c;
  }, [allFinished, employerFilter, periodRange?.[0], periodRange?.[1]]);

  // Souhrn: zrušené směny se do hodin ani výdělku nepočítají
  // Souhrn: hodiny a výdělek jen z odpracovaných směn (stejně jako Přehled), plánované zvlášť, zrušené se nepočítají
  const sectionSummary = (items) => {
    let hours = 0, total = 0, planned = 0, plannedTotal = 0, cancelled = 0;
    items.forEach((s) => {
      const st = s.status || "worked";
      if (st === "cancelled") { cancelled += 1; return; }
      const c = calcOf(s);
      if (st === "planned") { planned += 1; plannedTotal += c.total; return; }
      hours += c.hours;
      total += c.total;
    });
    const worked = items.length - planned - cancelled;
    const parts = [];
    if (worked) parts.push(`${fmtH(hours)}\u00a0h · ${fmtK(total)}\u00a0Kč`);
    if (planned) parts.push(`plán. ${planned}× · ${fmtK(plannedTotal)}\u00a0Kč`);
    if (cancelled) parts.push(`zruš. ${cancelled}×`);
    return parts.join(" · ") || "—";
  };

  const monthGroups = (items) => {
    const groups = [];
    let cur = null;
    items.forEach((s) => {
      const k = s.shift_date.slice(0, 7);
      if (!cur || cur.key !== k) { cur = { key: k, items: [] }; groups.push(cur); }
      cur.items.push(s);
    });
    return groups;
  };
  const monthTitle = (k) => {
    const t = new Date(`${k}-01T00:00:00`).toLocaleDateString(LOCALE, { month: "long", year: "numeric" });
    return t.charAt(0).toUpperCase() + t.slice(1);
  };

  const renderShift = (s, i, items) => {
    const { emp, eff: effectiveType, hours, pay } = calcOf(s);
    const pastPlanned = s.status === "planned" && s.shift_date < todayKey;
    const statusMeta = shiftStatusMeta(s.status || "worked");
    const dateObj = new Date(s.shift_date + "T00:00:00");

    return (
      <SwipeableShiftRow
        key={s.id}
        isLast={i === items.length - 1}
        onEdit={() => onEdit(s)}
        onDelete={async () => {
          const { error: delErr } = await supabase.from("shifts").delete().eq("id", s.id);
          await refresh();
          notify?.(delErr ? "Směnu se nepodařilo smazat" : "Směna smazána", delErr ? "err" : "ok");
        }}
      >
        <div
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 14px",
            background: C.card,
            cursor: "pointer",
            fontFamily: FONT,
            boxSizing: "border-box",
          }}
        >
          <div style={{ width: 42, flexShrink: 0 }}>
            <p style={{ fontSize: 11, color: C.ink, margin: 0, fontWeight: 600, textTransform: "capitalize" }}>
              {dateObj.toLocaleDateString(LOCALE, { weekday: "short" })}
            </p>
            <p style={{ fontSize: 11, color: C.sub, margin: "2px 0 0" }}>
              {dateObj.getDate()}. {dateObj.getMonth() + 1}.
            </p>
          </div>

          <div
            style={{
              width: 4,
              alignSelf: "stretch",
              minHeight: 44,
              borderRadius: 4,
              background: s.status === "cancelled" ? C.line : (emp.icon_color || C.blue),
              flexShrink: 0,
            }}
          />

          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: C.ink, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{emp.name}</p>
            <p style={{ fontSize: 12, color: C.sub, margin: "3px 0 0" }}>
              {fmtT(effectiveType.start_time)}–{fmtT(effectiveType.end_time)} · {typeLabel(emp.type)}
            </p>
            <p className="spay-row-chip-inline" style={{ margin: "5px 0 0", gap: 4, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: statusMeta.text || statusMeta.color, background: statusMeta.bg, borderRadius: 999, padding: "2px 8px" }}>{statusMeta.label}</span>
              {pastPlanned && <span style={{ fontSize: 11, fontWeight: 700, color: "var(--sp-warn-text)", background: "var(--sp-orange-soft)", borderRadius: 999, padding: "2px 8px" }}>Zkontroluj stav</span>}
            </p>
            {s.note && (
              <p style={{ fontSize: 12, color: C.sub, margin: "3px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {s.note}
              </p>
            )}
          </div>

          <span
            className="spay-row-chip"
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: statusMeta.text || statusMeta.color,
              background: statusMeta.bg,
              borderRadius: 999,
              padding: "3px 8px",
              whiteSpace: "nowrap",
            }}
          >
            {statusMeta.label}
          </span>
          {pastPlanned && <span className="spay-row-chip" title="Datum už proběhlo – zkontroluj stav směny" style={{ fontSize: 11, fontWeight: 700, color: "var(--sp-warn-text)", background: "var(--sp-orange-soft)", borderRadius: 999, padding: "3px 8px", whiteSpace: "nowrap" }}>Zkontroluj stav</span>}

          <div style={{ textAlign: "right", flexShrink: 0, minWidth: 62 }}>
            <p style={{ fontSize: 13, color: s.status === "cancelled" ? C.sub : C.ink, margin: 0, textDecoration: s.status === "cancelled" ? "line-through" : "none", fontVariantNumeric: "tabular-nums" }}>{fmtK(calcOf(s).total)} Kč</p>
            <p style={{ fontSize: 11, color: C.sub, margin: "2px 0 0" }}>{fmtH(hours)} h</p>
          </div>

          <ChevronRight size={15} color={C.line} />
        </div>
      </SwipeableShiftRow>
    );
  };

  const renderSection = (title, items, summary, extraRight = null) => {
    if (items.length === 0) return null;
    return (
      <div style={{ margin: "18px 16px 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
          <p style={{ fontSize: 17, fontWeight: 700, color: C.ink, margin: 0 }}>{title}</p>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {extraRight}
            {summary && <p style={{ fontSize: 12, color: C.sub, margin: 0, textAlign: "right" }}>{summary}</p>}
          </div>
        </div>
        <div style={{ background: C.card, borderRadius: 16, overflow: "hidden" }}>
          {items.map((s, i) => renderShift(s, i, items))}
        </div>
      </div>
    );
  };

  const filterChip = (id, label) => {
    const active = statusFilter === id;
    return (
      <button
        onClick={() => setStatusFilter(id)}
        style={{
          border: "none",
          borderRadius: 16,
          padding: "8px 11px",
          background: active ? "var(--sp-blue-soft)" : C.card,
          color: active ? "var(--sp-chip-text)" : C.ink,
          fontSize: 13,
          fontWeight: active ? 700 : 500,
          cursor: "pointer",
          fontFamily: FONT,
          whiteSpace: "nowrap",
        }}
      >
        {label} ({statusCounts[id]})
      </button>
    );
  };

  const monthStats = (() => {
    const mk = localKey().slice(0, 7);
    const items = shifts.filter((x) => x.shift_date.startsWith(mk) && (x.status || "worked") === "worked" && !isLiveShift(x));
    let total = 0, hours = 0;
    const map = {};
    items.forEach((x) => {
      let emp = employers.find((e) => e.id === x.employer_id);
      let st = shiftTypes.find((t) => t.id === x.shift_type_id);
      if (!emp) emp = FALLBACK_EMPLOYER;
      if (!st) st = fallbackShiftType(x);
      const eff = resolvedShiftType(x, st);
      const v = payForShift(x, emp, eff) + (Number(x.tip) || 0) + (Number(x.bonus) || 0) - consumptionDeduction(x, emp);
      total += v; hours += hoursForShift(x, eff);
      if (!map[emp.id]) map[emp.id] = { id: emp.id, name: emp.name, color: emp.icon_color || C.blue, total: 0 };
      map[emp.id].total += v;
    });
    return { count: items.length, total, hours, byEmp: Object.values(map).sort((a, b) => b.total - a.total) };
  })();

  return (
    <div className="spay-shifts-page" style={{ maxWidth: 560, margin: "0 auto", paddingBottom: 40 }}>
      <div className="spay-shifts-top">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", margin: "12px 20px 0", gap: 12 }}>
        <div>
          <p style={{ fontSize: 34, fontWeight: 700, color: C.ink, margin: 0, letterSpacing: "-0.025em" }}>Směny</p>
          <p style={{ fontSize: 12, color: C.sub, margin: "5px 0 0" }}>Spravuj své směny na jednom místě</p>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        </div>
      </div>

      <div style={{ margin: "16px 16px 0", display: "flex", gap: 7, overflowX: "auto", paddingBottom: 2 }}>
        {filterChip("all", "Všechny")}
        {filterChip("planned", "Plánované")}
        {filterChip("worked", "Odpracované")}
        {filterChip("cancelled", "Zrušené")}
      </div>

      <div style={{ margin: "10px 16px 0", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <select
          value={employerFilter}
          onChange={(e) => setEmployerFilter(e.target.value)}
          aria-label="Filtrovat podle zaměstnavatele"
          style={{ ...selectStyle, background: C.card, borderRadius: 14, fontSize: 13, padding: "11px 36px 11px 12px" }}
        >
          <option value="all">Všichni zaměstnavatelé</option>
          {employers.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          aria-label="Filtrovat podle období"
          style={{ ...selectStyle, background: C.card, borderRadius: 14, fontSize: 13, padding: "11px 36px 11px 12px" }}
        >
          <option value="all">Celé období</option>
          <option value="month">Měsíc</option>
          <option value="year">Rok</option>
          <option value="custom">Vlastní období</option>
        </select>
      </div>
      {period !== "all" && (
        <div className="spay-period-row" style={{ margin: "8px 16px 0", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {period === "month" && (
            <input type="month" aria-label="Měsíc" value={periodMonth} onChange={(e) => setPeriodMonth(e.target.value)} style={{ ...inputStyle, padding: "10px 12px", fontSize: 14, flex: 1 }} />
          )}
          {period === "year" && (
            <select aria-label="Rok" value={periodYear} onChange={(e) => setPeriodYear(Number(e.target.value))} style={{ ...selectStyle, padding: "10px 36px 10px 12px", fontSize: 14, flex: 1 }}>
              {Array.from(new Set([new Date().getFullYear() + 1, new Date().getFullYear(), ...allFinished.map((x) => Number(x.shift_date.slice(0, 4)))])).sort((a, b) => b - a).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
          {period === "custom" && (
            <>
              <input type="date" aria-label="Od" value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)} style={{ ...inputStyle, padding: "10px 12px", fontSize: 14, flex: 1, minWidth: 130 }} />
              <span style={{ color: C.sub, fontSize: 14 }}>–</span>
              <input type="date" aria-label="Do" value={rangeTo} onChange={(e) => setRangeTo(e.target.value)} style={{ ...inputStyle, padding: "10px 12px", fontSize: 14, flex: 1, minWidth: 130 }} />
            </>
          )}
          {rangeInvalid && <p style={{ flexBasis: "100%", fontSize: 13, color: "var(--sp-warn-text)", margin: 0 }}>Datum „od“ je pozdější než „do“.</p>}
        </div>
      )}

      </div>
      <div className="spay-shifts-side">
      {!shifts.some((x) => isLiveShift(x)) && <MascotCard tone="blue" pose="jde" title="Jdeš do práce?" text={"Spusť stopky, až začneš, a Spay ti směnu zapíše sám."}>
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <button onClick={onStart} style={{ border: "none", background: "#fff", color: C.blue, borderRadius: 12, padding: "9px 14px", fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}><Play size={13} fill={C.blue} color={C.blue} /> Spustit směnu</button>
        </div>
      </MascotCard>}

      {nextShift && (() => {
        let emp = employers.find((e) => e.id === nextShift.employer_id);
        let st = shiftTypes.find((t) => t.id === nextShift.shift_type_id);
        if (!emp) emp = FALLBACK_EMPLOYER;
        if (!st) st = fallbackShiftType(nextShift);
        const effectiveType = resolvedShiftType(nextShift, st);
        const hours = hoursForShift(nextShift, effectiveType);
        const pay = payForShift(nextShift, emp, effectiveType);
        const d = new Date(nextShift.shift_date + "T00:00:00");
        const diffDays = Math.max(0, Math.ceil((d - new Date(todayKey + "T00:00:00")) / 86400000));

        return (
          <button
            onClick={() => onEdit(nextShift)}
            style={{
              margin: "14px 16px 0",
              width: "calc(100% - 32px)",
              border: "1px solid #D9E8FF",
              background: "var(--sp-blue-panel)",
              borderRadius: 18,
              padding: "15px 16px",
              textAlign: "left",
              cursor: "pointer",
              fontFamily: FONT,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: C.blue, margin: 0 }}>Nejbližší směna</p>
              <p style={{ fontSize: 11, color: C.sub, margin: 0 }}>{diffDays === 0 ? "dnes" : diffDays === 1 ? "zítra" : `za ${diffDays} dny`}</p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
              <div style={{ width: 4, alignSelf: "stretch", minHeight: 46, borderRadius: 4, background: emp.icon_color || C.blue }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="spay-card-title" style={{ fontSize: 16, fontWeight: 700, color: C.ink, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{emp.name}</p>
                <p style={{ fontSize: 12, color: C.sub, margin: "4px 0 0" }}>
                  {d.toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "numeric", year: "numeric" })} · {fmtT(effectiveType.start_time)}–{fmtT(effectiveType.end_time)} · {typeLabel(emp.type)}
                </p>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <p style={{ fontSize: 13, color: C.ink, margin: 0 }}>{fmtK(pay + (Number(nextShift.tip) || 0))} Kč</p>
                <p style={{ fontSize: 11, color: C.sub, margin: "2px 0 0" }}>{fmtH(hours)} h</p>
              </div>
              <ChevronRight size={15} color={C.blue} />
            </div>
          </button>
        );
      })()}


      {monthStats.count > 0 && (
        <div className="spay-shifts-month">
          <div style={{ margin: "14px 0 0", background: C.card, borderRadius: 20, padding: 16, boxShadow: "var(--sp-shadow)" }}>
            <p className="spay-card-title" style={{ fontSize: 16, fontWeight: 700, color: C.ink, margin: 0 }}>Tento měsíc <CountUp value={monthStats.total} />{"\u00a0"}Kč</p>
            <p style={{ fontSize: 13, color: C.sub, margin: "4px 0 0" }}>{`${monthStats.count} ${monthStats.count === 1 ? "směna" : monthStats.count < 5 ? "směny" : "směn"} · ${fmtH(monthStats.hours)} h`}</p>
            <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 7 }}>
              {monthStats.byEmp.map((x) => (
                <div key={x.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: C.ink, fontWeight: 600 }}><span>{x.name}</span><span>{fmtK(x.total)} Kč</span></div>
                  <div style={{ height: 6, borderRadius: 4, background: "var(--sp-blue-soft)", marginTop: 4, overflow: "hidden" }}><div className="spay-bar-fill" style={{ width: `${Math.max(4, Math.round((x.total / (monthStats.total || 1)) * 100))}%`, height: "100%", borderRadius: 4, background: x.color }} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      </div>
      <div className="spay-shifts-list">
      {(() => {
        const sections = period === "all"
          ? [
              { key: "tw", title: "Tento týden", items: thisWeek },
              { key: "nw", title: "Příští týden", items: nextWeek },
              { key: "later", title: "Později", items: later },
              ...monthGroups(older).map((g) => ({ key: g.key, title: monthTitle(g.key), items: g.items })),
            ]
          : monthGroups([...filtered].sort(byDateDesc)).map((g) => ({ key: g.key, title: monthTitle(g.key), items: g.items }));
        let budget = visible;
        const out = [];
        let total = 0;
        sections.forEach((sec) => {
          total += sec.items.length;
          if (budget <= 0 || sec.items.length === 0) return;
          const shown = sec.items.slice(0, budget);
          budget -= shown.length;
          out.push(<React.Fragment key={sec.key}>{renderSection(sec.title, shown, sectionSummary(sec.items))}</React.Fragment>);
        });
        return (
          <>
            {period !== "all" && filtered.length > 0 && (
              <p style={{ fontSize: 13, color: C.sub, margin: "16px 16px 0" }}>Celkem za období: <b style={{ color: C.ink }}>{sectionSummary(filtered)}</b></p>
            )}
            {out}
            {total > visible && (
              <div style={{ margin: "16px 16px 0", textAlign: "center" }}>
                <button type="button" className="spay-link-btn" onClick={() => setVisible((v) => v + PAGE)} style={{ border: "none", background: "var(--sp-blue-soft)", color: "var(--sp-chip-text)", borderRadius: 999, padding: "10px 18px", fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>
                  Zobrazit další směny ({total - visible})
                </button>
              </div>
            )}
          </>
        );
      })()}

      {filtered.length === 0 && (
        <MascotCard pose="nevi" title="Tady zatím nic není" text={"Pro vybrané filtry nemáš žádné směny. Zkus jiný filtr, nebo přidej novou směnu."} />
      )}

      <p style={{ fontSize: 11, color: C.sub, margin: "16px 16px 0", textAlign: "center" }}>
        Pauza se odečítá automaticky podle nastavení směny
      </p>
      </div>
    </div>
  );
}


function ImportShiftsSheet({ userId, employers, shiftTypes, shifts, initialMonthKey, onClose, onSaved }) {
  const [employerId, setEmployerId] = useState(employers[0]?.id || "");
  const [monthKey, setMonthKey] = useState(initialMonthKey || localKey().slice(0, 7));
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [importing, setImporting] = useState(false);

  const fallbackShiftType = shiftTypes[0];

  const cellText = (cell) => {
    if (!cell) return "";
    const value = cell.value;
    if (value == null) return "";
    if (typeof value === "object") {
      if (Array.isArray(value.richText)) return value.richText.map((x) => x.text || "").join("");
      if ("result" in value && value.result != null) return String(value.result);
      if ("text" in value && value.text != null) return String(value.text);
    }
    return String(cell.text ?? value ?? "").trim();
  };

  const normalize = (value) =>
    String(value || "")
      .trim()
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const parseTimeCell = (cell) => {
    if (!cell) return "";
    const value = cell.value;

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      const fraction = ((value % 1) + 1) % 1;
      const totalMinutes = Math.round(fraction * 24 * 60) % (24 * 60);
      const hh = Math.floor(totalMinutes / 60);
      const mm = totalMinutes % 60;
      return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    }

    const text = cellText(cell).replace(".", ":");
    const match = text.match(/(\d{1,2})\s*:\s*(\d{1,2})/);
    if (!match) return "";
    const hh = Math.min(23, Math.max(0, Number(match[1])));
    const mm = Math.min(59, Math.max(0, Number(match[2])));
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  };

  const parseNumberCell = (cell) => {
    if (!cell) return 0;
    if (typeof cell.value === "number" && Number.isFinite(cell.value)) return cell.value;
    const raw = cellText(cell)
      .replace(/\s/g, "")
      .replace(/\u00a0/g, "")
      .replace(",", ".")
      .replace(/[^\d.-]/g, "");
    const value = Number(raw);
    return Number.isFinite(value) ? value : 0;
  };

  const parseDayCell = (cell) => {
    if (!cell) return null;
    const value = cell.value;

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return value.getDate();
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      if (value >= 1 && value <= 31) return Math.trunc(value);

      // Excel serial date fallback.
      const epoch = new Date(Date.UTC(1899, 11, 30));
      const date = new Date(epoch.getTime() + Math.trunc(value) * 86400000);
      const day = date.getUTCDate();
      return day >= 1 && day <= 31 ? day : null;
    }

    const text = cellText(cell);
    const match = text.match(/\b([0-3]?\d)\b/);
    const day = match ? Number(match[1]) : NaN;
    return day >= 1 && day <= 31 ? day : null;
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    setError("");
    setInfo("");
    setRows([]);
    setFileName(file?.name || "");

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("Nahraj prosím soubor .xlsx. V Google Sheets zvol Soubor → Stáhnout → Microsoft Excel (.xlsx).");
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const { default: ExcelJS } = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);

      const sheet = workbook.worksheets[0];
      if (!sheet) {
        setError("V souboru jsem nenašla žádný list.");
        return;
      }

      let headerRowNumber = null;
      let columns = null;

      for (let r = 1; r <= Math.min(sheet.rowCount, 25); r += 1) {
        const row = sheet.getRow(r);
        const found = {};

        row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
          const label = normalize(cellText(cell));
          if (label === "OD") found.from = colNumber;
          if (label === "DO") found.to = colNumber;
          if (label === "BONUSY" || label === "BONUS") found.bonus = colNumber;
          if (label === "DATUM" || label === "DEN") found.day = colNumber;
        });

        if (found.from && found.to && found.day) {
          headerRowNumber = r;
          columns = found;
          break;
        }
      }

      if (!headerRowNumber || !columns) {
        setError("Nenašla jsem sloupce OD, DO a Datum. Tenhle import je nastavený na tabulku jako na tvém screenshotu.");
        return;
      }

      const parsed = [];

      for (let r = headerRowNumber + 1; r <= sheet.rowCount; r += 1) {
        const row = sheet.getRow(r);

        const firstTexts = [];
        row.eachCell({ includeEmpty: false }, (cell) => firstTexts.push(normalize(cellText(cell))));
        if (firstTexts.some((x) => x === "CELKEM")) break;

        const day = parseDayCell(row.getCell(columns.day));
        const start = parseTimeCell(row.getCell(columns.from));
        const end = parseTimeCell(row.getCell(columns.to));
        const bonus = columns.bonus ? parseNumberCell(row.getCell(columns.bonus)) : 0;

        if (!day || !start || !end) continue;

        parsed.push({
          sourceRow: r,
          day,
          start,
          end,
          bonus: Math.max(0, Math.round(bonus * 100) / 100),
        });
      }

      if (parsed.length === 0) {
        setError("V tabulce jsem nenašla žádné směny s vyplněnými časy OD a DO.");
        return;
      }

      setRows(parsed);
      setInfo(`Našla jsem ${parsed.length} směn. Zkontroluj měsíc a zaměstnavatele a pak je můžeš importovat.`);
    } catch (e) {
      console.error(e);
      setError("Soubor se nepodařilo přečíst. Zkus ho z Google Sheets stáhnout jako .xlsx.");
    }
  };

  const doImport = async () => {
    setError("");

    if (!employerId) {
      setError("Vyber zaměstnavatele.");
      return;
    }

    if (!monthKey) {
      setError("Vyber měsíc, do kterého směny patří.");
      return;
    }

    if (!fallbackShiftType?.id) {
      setError("V Nastavení musí existovat alespoň jeden typ směny.");
      return;
    }

    if (rows.length === 0) {
      setError("Nejdřív nahraj tabulku se směnami.");
      return;
    }

    const [year, month] = monthKey.split("-").map(Number);
    const maxDay = new Date(year, month, 0).getDate();

    const candidates = rows
      .filter((row) => row.day <= maxDay)
      .map((row) => ({
        ...row,
        shiftDate: `${monthKey}-${String(row.day).padStart(2, "0")}`,
      }));

    const existingKeys = new Set(
      shifts
        .filter((s) => s.employer_id === employerId)
        .map((s) => `${s.shift_date}|${s.custom_start_time || ""}|${s.custom_end_time || ""}`)
    );

    const unique = candidates.filter(
      (row) => !existingKeys.has(`${row.shiftDate}|${row.start}|${row.end}`)
    );

    const skipped = candidates.length - unique.length;

    if (unique.length === 0) {
      setError("Všechny nalezené směny už ve Spay vypadají jako importované.");
      return;
    }

    const payload = unique.map((row) => ({
      user_id: userId,
      employer_id: employerId,
      shift_type_id: fallbackShiftType.id,
      shift_date: row.shiftDate,
      tip: 0,
      bonus: row.bonus || 0,
      consumption_amount: 0,
      pause_override_min: 0,
      status: shiftHasEnded(row.shiftDate, row.start, row.end) ? "worked" : "planned",
      note: "Importováno z Google Sheets",
      custom_start_time: row.start,
      custom_end_time: row.end,
      custom_surcharge_pct: 0,
    }));

    setImporting(true);

    const { error: insertError } = await supabase.from("shifts").insert(payload);

    setImporting(false);

    if (insertError) {
      setError(insertError.message || "Směny se nepodařilo importovat.");
      return;
    }

    await onSaved();
    setInfo(
      skipped > 0
        ? `Importováno ${unique.length} směn. ${skipped} duplicitních směn jsem přeskočila.`
        : `Hotovo — importováno ${unique.length} směn včetně bonusů.`
    );

    setTimeout(() => onClose(), 650);
  };

  if (employers.length === 0) {
    return (
      <Sheet title="Import směn" onClose={onClose}>
        <p style={{ fontSize: 14, color: C.sub, margin: 0 }}>
          Nejdřív přidej zaměstnavatele v Nastavení.
        </p>
      </Sheet>
    );
  }

  return (
    <Sheet title="Import směn" onClose={onClose}>
      <div style={{ background: C.card, borderRadius: 14, padding: 14, marginBottom: 16 }}>
        <p style={{ fontSize: 13, fontWeight: 700, color: C.ink, margin: 0 }}>
          Google Sheets → Spay
        </p>
        <p style={{ fontSize: 12, lineHeight: 1.45, color: C.sub, margin: "5px 0 0" }}>
          V Google Sheets dej Soubor → Stáhnout → Microsoft Excel (.xlsx). Spay z tabulky načte sloupce OD, DO, BONUSY a Datum.
        </p>
      </div>

      <Field label="Zaměstnavatel">
        <select style={selectStyle} value={employerId} onChange={(e) => setEmployerId(e.target.value)}>
          {employers.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.name} ({typeLabel(emp.type)})
            </option>
          ))}
        </select>
      </Field>

      <Field label="Měsíc tabulky">
        <input
          type="month"
          style={inputStyle}
          value={monthKey}
          onChange={(e) => setMonthKey(e.target.value)}
        />
      </Field>

      <Field label="Soubor z Google Sheets">
        <input
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={handleFile}
          style={{
            width: "100%",
            boxSizing: "border-box",
            background: C.card,
            color: C.ink,
            border: `0.5px solid ${C.line}`,
            borderRadius: 12,
            padding: "12px",
            fontFamily: FONT,
            fontSize: 13,
          }}
        />
        {fileName && (
          <p style={{ fontSize: 11, color: C.sub, margin: "6px 0 0" }}>{fileName}</p>
        )}
      </Field>

      {rows.length > 0 && (
        <div style={{ background: C.card, borderRadius: 14, overflow: "hidden", marginBottom: 14 }}>
          <div style={{ padding: "11px 12px", borderBottom: `0.5px solid ${C.line}` }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: C.ink, margin: 0 }}>
              Náhled importu · {rows.length} směn
            </p>
          </div>

          {rows.slice(0, 6).map((row, index) => (
            <div
              key={`${row.sourceRow}-${index}`}
              style={{
                display: "grid",
                gridTemplateColumns: "42px 1fr auto",
                gap: 8,
                alignItems: "center",
                padding: "9px 12px",
                borderBottom: index < Math.min(rows.length, 6) - 1 ? `0.5px solid ${C.line}` : "none",
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700, color: C.ink }}>{row.day}.</span>
              <span style={{ fontSize: 12, color: C.ink }}>{row.start}–{row.end}</span>
              <span style={{ fontSize: 12, color: row.bonus ? C.green : C.sub }}>
                {row.bonus ? `${fmtK(row.bonus)} Kč bonus` : "bez bonusu"}
              </span>
            </div>
          ))}

          {rows.length > 6 && (
            <p style={{ fontSize: 11, color: C.sub, margin: 0, padding: "9px 12px" }}>
              + dalších {rows.length - 6} směn
            </p>
          )}
        </div>
      )}

      {info && <p style={{ fontSize: 12, color: C.green, lineHeight: 1.4, margin: "0 0 10px" }}>{info}</p>}
      <ErrorText>{error}</ErrorText>

      <PrimaryButton onClick={doImport} disabled={importing || rows.length === 0}>
        {importing ? "Importuji…" : `Importovat ${rows.length || ""} směn`}
      </PrimaryButton>

      <p style={{ fontSize: 11, color: C.sub, lineHeight: 1.45, margin: "12px 2px 0" }}>
        Minulé směny se uloží jako odpracované, budoucí jako plánované, s pauzou 0 min. Bonus se převezme ze sloupce BONUSY. Dýška ani jídlo/pití se z této tabulky nedají poznat, takže zůstanou 0 Kč.
      </p>
    </Sheet>
  );
}

function CalendarScreen({ employers, shiftTypes, shifts, userName, onEdit, onAddShift, onImportShifts, onOpenSettings }) {
  const today = new Date();
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => localKey(today));

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthLabel = cursor.toLocaleDateString(LOCALE, { month: "long", year: "numeric" });

  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const mondayIndex = (firstDay.getDay() + 6) % 7;
  const cells = [];

  for (let i = 0; i < mondayIndex; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  // Směny seskupené podle dne – jeden průchod místo filtrování pro každou buňku
  const shiftsByDate = React.useMemo(() => {
    const m = new Map();
    shifts.forEach((s) => {
      if (isLiveShift(s) || !s.shift_date) return;
      if (!m.has(s.shift_date)) m.set(s.shift_date, []);
      m.get(s.shift_date).push(s);
    });
    return m;
  }, [shifts]);
  const shiftsForDate = (dateKey) =>
    [...(shiftsByDate.get(dateKey) || [])]
      .sort((a, b) => {
        const aType = shiftTypes.find((t) => t.id === a.shift_type_id);
        const bType = shiftTypes.find((t) => t.id === b.shift_type_id);
        const aResolved = resolvedShiftType(a, aType);
        const bResolved = resolvedShiftType(b, bType);
        return (aResolved?.start_time || "").localeCompare(bResolved?.start_time || "");
      });

  const selectedShifts = shiftsForDate(selectedDate);
  const monthShifts = shifts
    .filter((s) => s.shift_date?.startsWith(monthKey) && !isLiveShift(s))
    .sort((a, b) => {
      const byDate = a.shift_date.localeCompare(b.shift_date);
      if (byDate !== 0) return byDate;
      const aType = shiftTypes.find((t) => t.id === a.shift_type_id);
      const bType = shiftTypes.find((t) => t.id === b.shift_type_id);
      const aResolved = resolvedShiftType(a, aType);
      const bResolved = resolvedShiftType(b, bType);
      return (aResolved?.start_time || "").localeCompare(bResolved?.start_time || "");
    });
  const [shareInfo, setShareInfo] = useState("");

  const createSchedulePdf = async () => {
    const exportRoot = document.createElement("div");
      exportRoot.style.position = "fixed";
      exportRoot.style.left = "-10000px";
      exportRoot.style.top = "0";
      exportRoot.style.width = "794px";
      exportRoot.style.boxSizing = "border-box";
      exportRoot.style.padding = "54px";
      exportRoot.style.background = "#F4F8FF";
      exportRoot.style.color = "#0B2A5B";
      exportRoot.style.fontFamily = "'Inter', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";

      const worked = monthShifts.filter((s) => (s.status || "worked") === "worked");
      const planned = monthShifts.filter((s) => s.status === "planned");
      const cancelled = monthShifts.filter((s) => s.status === "cancelled");

      let totalHours = 0;
      let totalMoney = 0;

      monthShifts.forEach((s) => {
        if (s.status === "cancelled") return;
        const emp = employers.find((e) => e.id === s.employer_id);
        const st = shiftTypes.find((t) => t.id === s.shift_type_id);
        if (!emp || !st) return;
        const effectiveType = resolvedShiftType(s, st);
        totalHours += hoursForShift(s, effectiveType);
        totalMoney += payForShift(s, emp, effectiveType);
        totalMoney += Number(s.tip) || 0;
        totalMoney += Number(s.bonus) || 0;
        totalMoney -= consumptionDeduction(s, emp);
      });

      const statusStyle = (status) => {
        if (status === "planned") return { bg: "#EAF2FF", color: "#0A6FE6", label: "Plánovaná" };
        if (status === "cancelled") return { bg: "#FDF0F0", color: "#C93C3C", label: "Zrušená" };
        return { bg: "#E7F7EE", color: "#1E8E4E", label: "Odpracovaná" };
      };

      const rows = monthShifts.map((s) => {
        const emp = employers.find((e) => e.id === s.employer_id);
        const st = shiftTypes.find((t) => t.id === s.shift_type_id);
        if (!emp || !st) return "";

        const effectiveType = resolvedShiftType(s, st);
        const status = statusStyle(s.status || "worked");
        const hours = hoursForShift(s, effectiveType);
        const pay = payForShift(s, emp, effectiveType)
          + (Number(s.tip) || 0)
          + (Number(s.bonus) || 0)
          - consumptionDeduction(s, emp);

        const d = new Date(`${s.shift_date}T00:00:00`);
        const dateLabel = d.toLocaleDateString(LOCALE, {
          weekday: "short",
          day: "numeric",
          month: "numeric",
        });

        return `
          <div style="
            display:flex;
            align-items:center;
            gap:16px;
            padding:16px 0;
            border-bottom:1px solid #DCE6F5;
          ">
            <div style="width:78px;flex-shrink:0;">
              <div style="font-size:14px;font-weight:700;text-transform:capitalize;">${dateLabel}</div>
            </div>

            <div style="
              width:5px;
              align-self:stretch;
              min-height:52px;
              border-radius:4px;
              background:${emp.icon_color || "#0A6FE6"};
              flex-shrink:0;
            "></div>

            <div style="flex:1;min-width:0;">
              <div style="font-size:17px;font-weight:700;margin-bottom:4px;">${emp.name}</div>
              <div style="font-size:13px;color:#5A6B86;">
                ${fmtT(effectiveType.start_time)}–${fmtT(effectiveType.end_time)} · ${typeLabel(emp.type)} · ${fmtH(hours)} h
              </div>
              ${s.note ? `<div style="font-size:12px;color:#5A6B86;margin-top:4px;">${s.note}</div>` : ""}
            </div>

            <div style="
              font-size:11px;
              font-weight:700;
              color:${status.color};
              background:${status.bg};
              padding:5px 9px;
              border-radius:10px;
              white-space:nowrap;
            ">${status.label}</div>

            <div style="width:96px;text-align:right;flex-shrink:0;">
              <div style="font-size:16px;font-weight:700;">${fmtK(pay)} Kč</div>
            </div>
          </div>
        `;
      }).join("");

      exportRoot.innerHTML = `
        <div style="background:#FFFFFF;border-radius:28px;padding:34px;box-sizing:border-box;box-shadow:0 4px 18px rgba(11,42,91,0.06);">
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:26px;">
            <div style="width:44px;height:44px;border-radius:13px;background:#0A6FE6;color:#fff;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center;">Spay</div>
            <div style="font-size:22px;font-weight:800;letter-spacing:-0.5px;">Spay</div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:20px;">
            <div>
              <div style="font-size:13px;font-weight:700;letter-spacing:0.12em;color:#0A6FE6;">ROZVRH SMĚN</div>
              <div style="font-size:36px;font-weight:800;letter-spacing:-1px;margin-top:6px;text-transform:capitalize;">${monthLabel}</div>
            </div>
          </div>
          <div style="margin-top:22px;background:#0A6FE6;color:#fff;border-radius:22px;padding:22px 24px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:13px;opacity:0.85;">Celkový výdělek</div>
              <div style="font-size:34px;font-weight:800;letter-spacing:-1px;margin-top:4px;">${fmtK(totalMoney)} Kč</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:13px;opacity:0.85;">Odpracováno</div>
              <div style="font-size:24px;font-weight:800;margin-top:4px;">${fmtH(totalHours)} h</div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px;margin-bottom:28px;">
            <div style="background:#F4F8FF;border-radius:16px;padding:16px;">
              <div style="font-size:12px;color:#5A6B86;">Odpracované</div>
              <div style="font-size:24px;font-weight:800;margin-top:6px;">${worked.length}</div>
            </div>
            <div style="background:#F4F8FF;border-radius:16px;padding:16px;">
              <div style="font-size:12px;color:#5A6B86;">Plánované</div>
              <div style="font-size:24px;font-weight:800;margin-top:6px;color:#0A6FE6;">${planned.length}</div>
            </div>
            <div style="background:#F4F8FF;border-radius:16px;padding:16px;">
              <div style="font-size:12px;color:#5A6B86;">Zrušené</div>
              <div style="font-size:24px;font-weight:800;margin-top:6px;color:#C93C3C;">${cancelled.length}</div>
            </div>
          </div>

          <div style="font-size:18px;font-weight:800;margin-bottom:4px;">Směny</div>

          ${monthShifts.length > 0
            ? rows
            : `<div style="padding:30px 0;color:#5A6B86;font-size:15px;">V tomto měsíci zatím nemáš žádné směny.</div>`
          }

          <div style="
            margin-top:28px;
            padding-top:16px;
            border-top:1px solid #DCE6F5;
            color:#5A6B86;
            font-size:11px;
            display:flex;
            justify-content:space-between;
          ">
            <span>Vygenerováno v aplikaci Spay</span>
            <span>${new Date().toLocaleDateString(LOCALE)}</span>
          </div>
        </div>
      `;

      document.body.appendChild(exportRoot);

      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
      const canvas = await html2canvas(exportRoot, {
        scale: 2,
        backgroundColor: "#F4F8FF",
        useCORS: true,
      });

      exportRoot.remove();

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const imgWidth = pageWidth - margin * 2;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      const imgData = canvas.toDataURL("image/jpeg", 0.96);

      let heightLeft = imgHeight;
      let position = margin;

      pdf.addImage(imgData, "JPEG", margin, position, imgWidth, imgHeight);
      heightLeft -= pageHeight - margin * 2;

      while (heightLeft > 0) {
        position = margin - (imgHeight - heightLeft);
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", margin, position, imgWidth, imgHeight);
        heightLeft -= pageHeight - margin * 2;
      }

      pdf.setProperties({ title: `Spay – rozvrh směn (${monthLabel})`, author: "Spay", creator: "Spay" });
      const blob = pdf.output("blob");
      const fileName = `spay-rozvrh-${monthKey}.pdf`;
      return {
        blob,
        file: new File([blob], fileName, { type: "application/pdf" }),
        fileName,
      };
  };

  const shareSchedule = async () => {
    setShareInfo("Připravuji rozvrh ke sdílení…");

    try {
      const { file, blob, fileName } = await createSchedulePdf();

      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({
          title: `Spay – Rozvrh na ${monthLabel}`,
          text: `Rozvrh směn na ${monthLabel}`,
          files: [file],
        });
        setShareInfo("PDF rozvrh nasdílen.");
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setShareInfo("Tvoje zařízení neumí sdílet PDF přímo, takže se PDF stáhlo.");
    } catch (error) {
      if (error?.name === "AbortError") {
        setShareInfo("");
        return;
      }
      console.error(error);
      setShareInfo("Sdílení PDF se nepodařilo. Zkus Export PDF.");
    }
  };

  const exportSchedule = async () => {
    setShareInfo("Připravuji PDF…");

    try {
      const { blob, fileName } = await createSchedulePdf();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setShareInfo("Hotovo — vytvořil se grafický PDF rozvrh.");
    } catch (error) {
      console.error(error);
      setShareInfo("PDF se nepodařilo vytvořit. Zkus to prosím znovu.");
    }
  };

  const exportWorkReport = async () => {
    setShareInfo("Připravuji pracovní výkaz…");

    try {
      const workedMonthShifts = monthShifts.filter((s) => (s.status || "worked") === "worked");
      const usedEmployers = employers.filter((emp) =>
        workedMonthShifts.some((s) => s.employer_id === emp.id)
      );

      if (usedEmployers.length === 0) {
        setShareInfo("V tomto měsíci nejsou žádné odpracované směny k exportu.");
        return;
      }

      const { default: ExcelJS } = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Spay";
      workbook.created = new Date();

      const border = {
        top: { style: "thin", color: { argb: "FF111111" } },
        left: { style: "thin", color: { argb: "FF111111" } },
        bottom: { style: "thin", color: { argb: "FF111111" } },
        right: { style: "thin", color: { argb: "FF111111" } },
      };

      const monthName = cursor
        .toLocaleDateString(LOCALE, { month: "long", year: "numeric" })
        .toUpperCase();

      usedEmployers.forEach((emp, employerIndex) => {
        const safeSheetName = (emp.name || `Zaměstnavatel ${employerIndex + 1}`)
          .replace(/[\\/*?:[\]]/g, " ")
          .slice(0, 31);

        const ws = workbook.addWorksheet(safeSheetName || `Výkaz ${employerIndex + 1}`, {
          pageSetup: {
            paperSize: 9,
            orientation: "portrait",
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 1,
            margins: {
              left: 0.25,
              right: 0.25,
              top: 0.35,
              bottom: 0.35,
              header: 0.1,
              footer: 0.1,
            },
          },
        });

        ws.views = [{ showGridLines: false }];

        ws.columns = [
          { key: "from", width: 14 },
          { key: "to", width: 14 },
          { key: "hours", width: 15 },
          { key: "bonus", width: 16 },
          { key: "date", width: 11 },
        ];

        ws.mergeCells("A1:D1");
        ws.getCell("A1").value = (userName || "SPAY").toUpperCase();
        ws.getCell("E1").value = monthName;

        ["A1", "E1"].forEach((cellRef) => {
          const cell = ws.getCell(cellRef);
          cell.font = { name: "Georgia", size: 15, bold: true, color: { argb: "FF111111" } };
          cell.alignment = { horizontal: "center", vertical: "middle" };
          cell.border = border;
        });

        ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF09A31" } };
        ws.getCell("E1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE7A3" } };
        ws.getRow(1).height = 27;

        const headers = ["OD", "DO", "HODINY", "BONUSY", "Datum"];
        headers.forEach((label, idx) => {
          const cell = ws.getCell(2, idx + 1);
          cell.value = label;
          cell.font = { name: "Georgia", size: 13, bold: true, color: { argb: "FF111111" } };
          cell.alignment = { horizontal: "center", vertical: "middle" };
          cell.border = border;
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: idx === 4 ? "FFFFF0C9" : "FFFFE3C7" },
          };
        });
        ws.getRow(2).height = 52;

        const employerShifts = workedMonthShifts.filter((s) => s.employer_id === emp.id);
        const startRow = 3;

        for (let day = 1; day <= daysInMonth; day += 1) {
          const rowNumber = startRow + day - 1;
          const dateKey = `${monthKey}-${String(day).padStart(2, "0")}`;
          const dayShifts = employerShifts.filter((s) => s.shift_date === dateKey);

          const starts = [];
          const ends = [];
          let dayHours = 0;
          let dayBonus = 0;

          dayShifts.forEach((s) => {
            const shiftType = shiftTypes.find((t) => t.id === s.shift_type_id);
            if (!shiftType) return;
            const effectiveType = resolvedShiftType(s, shiftType);

            if (effectiveType?.start_time) starts.push(effectiveType.start_time);
            if (effectiveType?.end_time) ends.push(effectiveType.end_time);

            dayHours += hoursForShift(s, effectiveType);
            dayBonus += Number(s.bonus) || 0;
          });

          const date = new Date(year, month, day);
          const weekDay = date.getDay();
          const isSaturday = weekDay === 6;
          const isSunday = weekDay === 0;

          ws.getCell(rowNumber, 1).value = starts.join("\n");
          ws.getCell(rowNumber, 2).value = ends.join("\n");
          ws.getCell(rowNumber, 3).value = dayHours / 24;
          ws.getCell(rowNumber, 4).value = dayBonus || null;
          ws.getCell(rowNumber, 5).value = day;

          ws.getCell(rowNumber, 3).numFmt = "[h]:mm";
          ws.getCell(rowNumber, 4).numFmt = '#,##0';

          for (let col = 1; col <= 5; col += 1) {
            const cell = ws.getCell(rowNumber, col);
            cell.border = border;
            cell.alignment = {
              horizontal: "center",
              vertical: "middle",
              wrapText: true,
            };
            cell.font = {
              name: "Arial",
              size: 11,
              bold: (col === 1 || col === 2) && dayShifts.length > 0,
              color: { argb: "FF111111" },
            };

            if (col <= 4) {
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4C9" } };
            } else if (isSunday) {
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFD966" } };
            } else if (isSaturday) {
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF0C9" } };
            } else {
              cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
            }
          }

          ws.getRow(rowNumber).height = dayShifts.length > 1 ? 34 : 24;
        }

        const totalRow = startRow + daysInMonth;
        ws.getCell(totalRow, 2).value = "CELKEM";
        ws.getCell(totalRow, 3).value = {
          formula: `SUM(C${startRow}:C${totalRow - 1})`,
        };
        ws.getCell(totalRow, 4).value = {
          formula: `SUM(D${startRow}:D${totalRow - 1})`,
        };
        ws.getCell(totalRow, 3).numFmt = "[h]:mm";
        ws.getCell(totalRow, 4).numFmt = '#,##0';

        for (let col = 1; col <= 5; col += 1) {
          const cell = ws.getCell(totalRow, col);
          cell.border = border;
          cell.alignment = { horizontal: "center", vertical: "middle" };
          cell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF111111" } };
          if (col >= 2 && col <= 4) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4C9" } };
          }
        }

        ws.getRow(totalRow).height = 27;
        ws.autoFilter = {
          from: "A2",
          to: "E2",
        };
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob(
        [buffer],
        { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `spay-vykaz-${monthKey}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setShareInfo(
        usedEmployers.length === 1
          ? "Hotovo — pracovní výkaz byl stažen jako Excel."
          : `Hotovo — Excel obsahuje ${usedEmployers.length} listy, jeden pro každého zaměstnavatele.`
      );
    } catch (error) {
      console.error(error);
      setShareInfo("Excelový výkaz se nepodařilo vytvořit. Zkus to prosím znovu.");
    }
  };

  // Export plánovaných směn do kalendáře (Google, Apple, Outlook) – soubor .ics s připomínkou
  const exportIcs = () => {
    const todayK = localKey();
    const items = shifts.filter((x) => x.status === "planned" && x.shift_date >= todayK && !isLiveShift(x)).sort((a, b) => a.shift_date.localeCompare(b.shift_date));
    if (!items.length) { window.alert("Nemáš žádné plánované směny, které by šlo přidat do kalendáře."); return; }
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const esc = (t) => String(t || "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Spay//CS", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Směny Spay"];
    items.forEach((x) => {
      const emp = employers.find((e) => e.id === x.employer_id);
      const st = shiftTypes.find((t) => t.id === x.shift_type_id);
      const eff = st ? resolvedShiftType(x, st) : fallbackShiftType(x);
      const [sh, sm] = fmtT(eff.start_time).split(":").map(Number);
      const [eh, em] = fmtT(eff.end_time).split(":").map(Number);
      const start = new Date(`${x.shift_date}T00:00:00`); start.setHours(sh, sm);
      const end = new Date(`${x.shift_date}T00:00:00`); end.setHours(eh, em);
      if (end <= start) end.setDate(end.getDate() + 1);
      lines.push("BEGIN:VEVENT", `UID:${x.id}@spay-cz.vercel.app`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
        `SUMMARY:${esc(`Směna – ${emp?.name || "Brigáda"}`)}`, ...(x.note ? [`DESCRIPTION:${esc(x.note)}`] : []),
        "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(`Za hodinu máš směnu – ${emp?.name || "Brigáda"}`)}`, "TRIGGER:-PT60M", "END:VALARM", "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "smeny-spay.ics"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const goMonth = (delta) => {
    const next = new Date(year, month + delta, 1);
    setCursor(next);
    const isThisMonth = next.getFullYear() === today.getFullYear() && next.getMonth() === today.getMonth();
    const nextKey = isThisMonth ? localKey(today) : `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
    setSelectedDate(nextKey);
  };
  const goToday = () => {
    setCursor(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDate(localKey(today));
  };
  const viewingThisMonth = year === today.getFullYear() && month === today.getMonth();
  const chipStyle = (s, emp) => {
    const color = emp?.icon_color || C.blue;
    if (s.status === "cancelled") return { background: "var(--sp-muted-card)", color: "var(--sp-sub)", textDecoration: "line-through", boxShadow: `inset 3px 0 0 ${color}` };
    if (s.status === "planned") return { background: "var(--sp-card)", color: "var(--sp-ink)", boxShadow: `inset 0 0 0 1.5px ${color}`, backgroundImage: `linear-gradient(${color}1f, ${color}1f)` };
    return { background: color, color: "#fff" };
  };

  return (
    <div className="spay-calendar-page" style={{ maxWidth: 560, margin: "0 auto", paddingBottom: 40 }}>
      <div className="spay-cal-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "18px 18px 0", gap: 10 }}>
        <button
          onClick={() => goMonth(-1)}
          style={{ border: "none", background: C.card, width: 34, height: 34, borderRadius: 12, cursor: "pointer", fontSize: 20, color: C.ink, flexShrink: 0 }}
          aria-label="Předchozí měsíc"
        >
          ‹
        </button>

        <div style={{ textAlign: "center", flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 28, fontWeight: 700, color: C.ink, margin: 0, letterSpacing: "-0.03em" }}>Kalendář</p>
          <p style={{ fontSize: 12, color: C.sub, margin: "4px 0 0", textTransform: "capitalize" }}>{monthLabel}</p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          {!viewingThisMonth && (
            <button onClick={goToday} className="spay-link-btn" style={{ border: "none", background: "var(--sp-blue-soft)", color: "var(--sp-chip-text)", height: 34, borderRadius: 12, padding: "0 12px", cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: FONT }}>Dnes</button>
          )}
          <button
            onClick={() => goMonth(1)}
            style={{ border: "none", background: C.card, width: 34, height: 34, borderRadius: 12, cursor: "pointer", fontSize: 20, color: C.ink }}
            aria-label="Další měsíc"
          >
            ›
          </button>
        </div>
      </div>

      <div className="spay-cal-grid" style={{ margin: "18px 16px 0", background: C.card, borderRadius: 18, padding: "14px 12px 12px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 6 }}>
          {["Po", "Út", "St", "Čt", "Pá", "So", "Ne"].map((d) => (
            <div key={d} style={{ textAlign: "center", fontSize: 12, fontWeight: 600, color: C.sub, padding: "4px 0" }}>{d}</div>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
          {cells.map((day, index) => {
            if (!day) return <div key={`empty-${index}`} className="spay-cal-cell" style={{ aspectRatio: "1 / 1" }} />;

            const dateKey = `${monthKey}-${String(day).padStart(2, "0")}`;
            const dayShifts = shiftsForDate(dateKey);
            const isSelected = selectedDate === dateKey;
            const isToday = dateKey === localKey(today);

            return (
              <button
                key={dateKey}
                className="spay-cal-cell"
                onClick={() => setSelectedDate(dateKey)}
                style={{
                  aspectRatio: "1 / 1",
                  border: "none",
                  borderRadius: 12,
                  background: isSelected ? "var(--sp-blue-soft)" : "transparent",
                  outline: isToday ? `1.5px solid ${C.blue}` : "none",
                  cursor: "pointer",
                  padding: 4,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontFamily: FONT,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: isSelected || isToday ? 700 : 500, color: isSelected ? C.blue : C.ink }}>{day}</span>
                <div className="spay-cal-chips">
                  {dayShifts.slice(0, 2).map((s) => {
                    const emp = employers.find((e) => e.id === s.employer_id);
                    const meta = shiftStatusMeta(s.status || "worked");
                    return <span key={s.id} title={`${emp?.name || "Směna"} · ${meta.label}`} style={chipStyle(s, emp)}>{emp?.name || "Směna"}</span>;
                  })}
                  {dayShifts.length > 2 && <em>+{dayShifts.length - 2} další</em>}
                </div>
                <div className="spay-cal-dots" style={{ display: "flex", gap: 2, minHeight: 5, justifyContent: "center" }}>
                  {dayShifts.slice(0, 3).map((s) => {
                    const emp = employers.find((e) => e.id === s.employer_id);
                    return (
                      <span
                        key={s.id}
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: "50%",
                          background: s.status === "planned" ? "transparent" : emp?.icon_color || C.blue,
                          boxShadow: s.status === "planned" ? `inset 0 0 0 1.5px ${emp?.icon_color || C.blue}` : "none",
                          opacity: s.status === "cancelled" ? 0.35 : 1,
                        }}
                      />
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
        <div className="spay-cal-legend" style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", marginTop: 12, fontSize: 12, color: C.sub }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 14, height: 10, borderRadius: 3, background: C.blue, display: "inline-block" }} />Odpracovaná</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 14, height: 10, borderRadius: 3, boxShadow: `inset 0 0 0 1.5px ${C.blue}`, background: "rgba(10,111,230,0.12)", display: "inline-block" }} />Plánovaná</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 14, height: 10, borderRadius: 3, background: "var(--sp-muted-card)", boxShadow: `inset 3px 0 0 ${C.blue}`, display: "inline-block" }} /><s>Zrušená</s></span>
          <span style={{ marginLeft: "auto" }}>Barva = zaměstnavatel</span>
        </div>
      </div>

      <img className="spay-cal-buddy" src={`/maskot/${MASCOT_PREFIX}lezi.webp`} alt="" aria-hidden="true" width="760" height="410" decoding="async" />

      <div className="spay-cal-actions">
      <div style={{ margin: "14px 16px 0", background: C.card, borderRadius: 20, overflow: "hidden", boxShadow: "0 4px 18px rgba(11,42,91,0.05)" }}>
        {[
          { label: "Sdílet rozvrh", sub: "Pošli směny jako obrázek", Icon: Share2, onClick: shareSchedule },
          { label: "Export PDF", sub: "Přehled směn za měsíc", Icon: FileText, onClick: exportSchedule },
          { label: "Pracovní výkaz (.xlsx)", sub: "Pro zaměstnavatele nebo účetní", Icon: FileSpreadsheet, onClick: exportWorkReport },
          { label: "Import směn", sub: "Z Google Sheets nebo Excelu", Icon: Upload, onClick: () => onImportShifts(monthKey) },
          { label: "Přidat do kalendáře v telefonu", sub: "Plánované směny s připomínkou hodinu předem", Icon: CalendarPlus, onClick: exportIcs },
        ].map(({ label, sub, Icon, onClick }, i) => (
          <button key={label} type="button" onClick={onClick} style={{ width: "100%", border: "none", borderTop: i ? `0.5px solid ${C.line}` : "none", background: "none", display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", cursor: "pointer", textAlign: "left", fontFamily: FONT }}>
            <span style={{ width: 36, height: 36, borderRadius: 12, background: "var(--sp-blue-soft)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={18} color={C.blue} /></span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: C.ink }}>{label}</span>
              <span style={{ display: "block", fontSize: 12, color: C.sub, marginTop: 2 }}>{sub}</span>
            </span>
            <ChevronRight size={16} color={C.sub} />
          </button>
        ))}
      </div>

      {shareInfo && (
        <p style={{ margin: "10px 18px 0", fontSize: 12, color: C.sub }}>
          {shareInfo}
        </p>
      )}
      </div>

      <div className="spay-cal-day" style={{ margin: "16px 16px 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: C.ink, margin: 0 }}>
            {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <button
            type="button"
            onClick={() => onAddShift(selectedDate)}
            style={{
              border: "none",
              background: "var(--sp-blue-soft)",
              color: C.blue,
              borderRadius: 10,
              padding: "7px 10px",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: FONT,
              whiteSpace: "nowrap",
            }}
          >
            + Přidat směnu
          </button>
        </div>

        {selectedShifts.length === 0 ? (
          <div style={{ margin: "0 -16px" }}>
            <MascotCard pose="sedi" title="Volno! 😎" text={"Na tenhle den nemáš žádnou směnu. Užij si ho, nebo si nějakou přidej."} />
          </div>
        ) : (
          <>
          {(() => {
            const girl = MASCOT_PREFIX === "h_";
            let total = 0, hrs = 0; const names = []; let jobIcon = null;
            const todayKey0 = localKey();
            const isPast = selectedDate < todayKey0;
            // Zrušené se nepočítají nikdy; u minulých dnů jen odpracované (plánované v minulosti jen upozorníme).
            const counted = selectedShifts.filter((s) => s.status !== "cancelled" && (!isPast || (s.status || "worked") === "worked"));
            const pastPlanned = isPast && selectedShifts.some((s) => s.status === "planned");
            counted.forEach((s) => {
              const emp = employers.find((e) => e.id === s.employer_id);
              const st = shiftTypes.find((t) => t.id === s.shift_type_id);
              if (!emp || !st) return;
              const et = resolvedShiftType(s, st);
              total += payForShift(s, emp, et) + (Number(s.tip) || 0) + (Number(s.bonus) || 0) - consumptionDeduction(s, emp); hrs += hoursForShift(s, et);
              if (!names.includes(emp.name)) names.push(emp.name);
              if (!jobIcon) jobIcon = emp.icon;
            });
            const where = names.join(" a\u00a0");
            const money = `${fmtK(total)}\u00a0Kč`;
            const todayKey = new Date().toLocaleDateString("sv-SE");
            const diff = Math.round((new Date(`${selectedDate}T00:00:00`) - new Date(`${todayKey}T00:00:00`)) / 86400000);
            const n = selectedShifts.length;
            let pose, title, text, src = null;
            if (counted.length === 0 && pastPlanned) {
              pose = "nevi"; title = "Proběhla tahle směna?";
              text = "Směna je pořád plánovaná. Otevři ji a\u00a0označ jako odpracovanou, nebo zrušenou.";
            } else if (counted.length === 0) {
              pose = "smutny"; title = n > 1 ? "Směny zrušené" : "Směna zrušená";
              text = "Zrušené směny se do výdělku nepočítají.";
            } else if (diff < 0) {
              if (JOB_POSE[jobIcon]) src = `/maskot/prace/${MASCOT_PREFIX}${JOB_POSE[jobIcon]}.webp`;
              pose = "palec"; title = "Dobrá práce! 💪";
              text = `Tenhle den sis v\u00a0${where} ${girl ? "vydělala" : "vydělal"} ${money} za ${fmtH(hrs)}\u00a0h.${pastPlanned ? " Jedna směna je ještě plánovaná – zkontroluj její stav." : ""}`;
            } else if (diff === 0) {
              pose = "jde"; title = "Dnes makáš! 🚀";
              text = `${counted.length > 1 ? `Čekají tě ${counted.length} směny` : "Čeká tě směna"} v\u00a0${where}. Přijde ti zhruba ${money}.`;
            } else {
              pose = "ukazuje";
              title = diff === 1 ? "Zítra do práce 📅" : `Za ${diff} ${diff < 5 ? "dny" : "dní"} do práce 📅`;
              text = `${counted.length > 1 ? "Máš tu směny" : "Máš tu směnu"} v\u00a0${where}. Vyděláš si zhruba ${money}.`;
            }
            return <div style={{ margin: "0 -16px 12px" }}><MascotCard pose={pose} title={title} text={text} cut src={src} /></div>;
          })()}
          <div style={{ background: C.card, borderRadius: 16, overflow: "hidden" }}>
            {selectedShifts.map((s, i) => {
              const emp = employers.find((e) => e.id === s.employer_id);
              const st = shiftTypes.find((t) => t.id === s.shift_type_id);
              if (!emp || !st) return null;
              const effectiveType = resolvedShiftType(s, st);
              const meta = shiftStatusMeta(s.status || "worked");
              const hours = hoursForShift(s, effectiveType);
              const pay = payForShift(s, emp, effectiveType);

              return (
                <button
                  key={s.id}
                  onClick={() => onEdit(s)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "12px 14px",
                    border: "none",
                    borderBottom: i < selectedShifts.length - 1 ? `0.5px solid ${C.line}` : "none",
                    background: C.card,
                    textAlign: "left",
                    cursor: "pointer",
                    fontFamily: FONT,
                  }}
                >
                  <div style={{ width: 5, alignSelf: "stretch", borderRadius: 4, background: emp.icon_color || C.blue, opacity: s.status === "cancelled" ? 0.4 : 1 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <p style={{ fontSize: 14, fontWeight: 700, color: C.ink, margin: 0 }}>{emp.name}</p>
                      <span style={{ fontSize: 11, fontWeight: 700, color: meta.text || meta.color, background: meta.bg, borderRadius: 999, padding: "2px 8px" }}>{meta.label}</span>
                    </div>
                    <p style={{ fontSize: 11, color: C.sub, margin: "3px 0 0" }}>
                      {fmtT(effectiveType.start_time)}–{fmtT(effectiveType.end_time)} · {fmtH(hours)} h
                    </p>
                    {s.note && <p style={{ fontSize: 12, color: C.sub, margin: "3px 0 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.note}</p>}
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: s.status === "cancelled" ? C.sub : C.ink, margin: 0, textDecoration: s.status === "cancelled" ? "line-through" : "none", fontVariantNumeric: "tabular-nums" }}>{fmtK(pay + (Number(s.tip) || 0) + (Number(s.bonus) || 0) - consumptionDeduction(s, emp))} Kč</p>
                    <ChevronRight size={15} color={C.line} style={{ marginTop: 4 }} />
                  </div>
                </button>
              );
            })}
          </div>
          </>
        )}
      </div>
    </div>
  );
}

function LangSwitch({ dark = false }) {
  return (
    <div data-no-i18n role="group" aria-label="Jazyk / Language" style={{ display: "inline-flex", gap: 2, background: dark ? "rgba(255,255,255,0.12)" : "var(--sp-control)", padding: 3, borderRadius: 10 }}>
      {[["cs", "CZ"], ["sk", "SK"]].map(([l, t]) => (
        <button key={l} type="button" aria-pressed={LANG === l} onClick={() => LANG !== l && setLang(l)} style={{ border: "none", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, fontFamily: FONT, cursor: "pointer", background: LANG === l ? C.card : "transparent", color: LANG === l ? C.ink : C.sub, boxShadow: LANG === l ? "0 1px 3px rgba(11,42,91,0.12)" : "none" }}>{t}</button>
      ))}
    </div>
  );
}

function SettingsScreen({ employers, shiftTypes, onAddShiftType, onEditShiftType, onAddEmployer, onEditEmployer, onLogout, refresh, session, onProfileUpdated, darkMode, onToggleDarkMode }) {
  const [name, setName] = useState(session?.user?.user_metadata?.full_name || "");
  const [savingName, setSavingName] = useState(false);
  const [nameMessage, setNameMessage] = useState("");
  const [nameError, setNameError] = useState("");
  const currentAvatar = session?.user?.user_metadata?.avatar || defaultAvatar();
  const [pickingAvatar, setPickingAvatar] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteWord, setDeleteWord] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deleteAccount = async () => {
    setDeleting(true); setDeleteError("");
    const { error } = await supabase.rpc("delete_my_account");
    if (error) { setDeleting(false); setDeleteError("Účet se nepodařilo smazat. Zkus to prosím znovu."); return; }
    try { localStorage.removeItem("spay-live-shift"); } catch {}
    await supabase.auth.signOut();
  };
  const [avatarGroup, setAvatarGroup] = useState(currentAvatar.startsWith("h_") ? "holka" : "kluk");
  const [avatarSaving, setAvatarSaving] = useState("");

  const saveAvatar = async (id) => {
    setAvatarSaving(id);
    let result = await supabase.auth.updateUser({ data: { avatar: id } });
    if (result.error) {
      const refreshed = await supabase.auth.refreshSession();
      if (!refreshed.error && refreshed.data?.session) result = await supabase.auth.updateUser({ data: { avatar: id } });
    }
    setAvatarSaving("");
    if (!result.error && result.data?.user) {
      onProfileUpdated?.(result.data.user);
      setPickingAvatar(false);
    }
  };

  useEffect(() => {
    setName(session?.user?.user_metadata?.full_name || "");
  }, [session?.user?.user_metadata?.full_name]);

  const saveName = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setNameError("Napiš jméno, které se má zobrazovat v pozdravu.");
      setNameMessage("");
      return;
    }

    setSavingName(true);
    setNameError("");
    setNameMessage("");

    // Uložení jména přímo do Supabase Auth metadata.
    // Když je lokální přihlášení chvíli staré, jednou obnovíme session a zkusíme zápis znovu.
    const writeName = () => supabase.auth.updateUser({
      data: { full_name: cleanName },
    });

    let result = await writeName();

    if (result.error) {
      const refreshed = await supabase.auth.refreshSession();
      if (!refreshed.error && refreshed.data?.session) {
        result = await writeName();
      }
    }

    setSavingName(false);

    if (result.error || !result.data?.user) {
      setNameError("Jméno se teď nepodařilo uložit. Zkus to ještě jednou.");
      return;
    }

    const savedName = result.data.user.user_metadata?.full_name || cleanName;
    setName(savedName);
    onProfileUpdated?.(result.data.user);
    setNameMessage("Uloženo ✓");
  };

  const removeShiftType = async (id) => {
    const { count, error: countError } = await supabase
      .from("shifts")
      .select("id", { count: "exact", head: true })
      .eq("shift_type_id", id);

    if (countError) {
      window.alert("Nepodařilo se ověřit, jestli se tento typ směny používá. Nic jsem nesmazala.");
      return;
    }

    if ((count || 0) > 0) {
      window.alert(
        `Tento typ směny používá ${count} ${count === 1 ? "směna" : count < 5 ? "směny" : "směn"}. ` +
        "Kvůli ochraně dat ho teď nejde smazat. Nejprve uprav tyto směny nebo typ jen přejmenuj."
      );
      return;
    }

    if (!window.confirm("Opravdu chceš tento typ směny smazat?")) return;

    const { error } = await supabase.from("shift_types").delete().eq("id", id);
    if (error) {
      window.alert("Typ směny se nepodařilo smazat.");
      return;
    }

    refresh();
  };

  const removeEmployer = async (id) => {
    const { count, error: countError } = await supabase
      .from("shifts")
      .select("id", { count: "exact", head: true })
      .eq("employer_id", id);

    if (countError) {
      window.alert("Nepodařilo se ověřit, jestli má tento zaměstnavatel uložené směny. Nic jsem nesmazala.");
      return;
    }

    if ((count || 0) > 0) {
      window.alert(
        `Tento zaměstnavatel má ${count} ${count === 1 ? "směnu" : count < 5 ? "směny" : "směn"}. ` +
        "Kvůli ochraně dat ho teď nejde smazat. Můžeš ho upravit, ale ne smazat."
      );
      return;
    }

    if (!window.confirm("Opravdu chceš tohoto zaměstnavatele smazat?")) return;

    const { error } = await supabase.from("employers").delete().eq("id", id);
    if (error) {
      window.alert("Zaměstnavatele se nepodařilo smazat.");
      return;
    }

    refresh();
  };
  return (
    <div className="spay-settings-page" style={{ maxWidth: 560, margin: "0 auto", paddingBottom: 40 }}>
      <p style={{ fontSize: 34, fontWeight: 800, color: C.ink, margin: "12px 20px 16px", letterSpacing: "-0.03em" }}>Profil</p>

      <div className="spay-settings-grid">
      <div className="spay-settings-a">
      <div style={{ margin: "0 16px", background: C.blue, borderRadius: 24, padding: 18, color: "#fff", boxShadow: "0 12px 28px rgba(10,111,230,0.22)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ position: "relative" }}>
            <img src={avatarSrc(currentAvatar)} alt="Tvůj avatar" style={{ width: 76, height: 76, borderRadius: "50%", objectFit: "cover", background: "var(--sp-blue-soft, #EAF2FF)", boxShadow: "0 0 0 4px rgba(255,255,255,0.35)", display: "block" }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 20, fontWeight: 800, margin: 0, letterSpacing: "-0.01em" }}>{session?.user?.user_metadata?.full_name || "Ahoj!"}</p>
            <p style={{ fontSize: 13, opacity: 0.8, margin: "3px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{session?.user?.email}</p>
          </div>
        </div>
        <button onClick={() => setPickingAvatar((v) => !v)} style={{ marginTop: 14, width: "100%", border: "none", borderRadius: 12, background: "rgba(255,255,255,0.16)", color: "#fff", padding: "11px 0", fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>
          {pickingAvatar ? "Zavřít výběr" : "Vybrat avatara"}
        </button>
        {pickingAvatar && (
          <div style={{ display: "flex", gap: 6, marginTop: 14, background: "rgba(255,255,255,0.14)", borderRadius: 12, padding: 4 }}>
            {[["kluk", "Kluk"], ["holka", "Holka"]].map(([g, l]) => (
              <button key={g} onClick={() => setAvatarGroup(g)} style={{ flex: 1, border: "none", borderRadius: 9, padding: "8px 0", fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", background: avatarGroup === g ? "#fff" : "transparent", color: avatarGroup === g ? C.blue : "#fff" }}>{l}</button>
            ))}
          </div>
        )}
        {pickingAvatar && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, marginTop: 12 }}>
            {AVATARS.filter((a) => a.group === avatarGroup).map((a) => {
              const selected = a.id === currentAvatar;
              return (
                <button key={a.id} onClick={() => saveAvatar(a.id)} disabled={!!avatarSaving} aria-label={`Avatar ${a.label}`} style={{ border: "none", background: selected ? "#fff" : "rgba(255,255,255,0.12)", borderRadius: 16, padding: "10px 4px 8px", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, fontFamily: FONT, position: "relative" }}>
                  <img src={avatarSrc(a.id)} alt="" style={{ width: 58, height: 58, borderRadius: "50%", objectFit: "cover", background: "var(--sp-blue-soft, #EAF2FF)", opacity: avatarSaving && avatarSaving !== a.id ? 0.5 : 1 }} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: selected ? C.blue : "#fff" }}>{avatarSaving === a.id ? "Ukládám…" : a.label}</span>
                  {selected && <span style={{ position: "absolute", top: 6, right: 6, width: 20, height: 20, borderRadius: "50%", background: C.blue, display: "flex", alignItems: "center", justifyContent: "center" }}><Check size={12} color="#fff" strokeWidth={3} /></span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <SectionHeader>Osobní údaje</SectionHeader>
      <GroupedList>
        <div style={{ padding: "14px" }}>
          <Field label="Tvoje jméno">
            <input
              type="text"
              style={inputStyle}
              value={name}
              placeholder="Např. Kristina"
              onChange={(e) => { setName(e.target.value); setNameMessage(""); setNameError(""); }}
            />
          </Field>
          <p style={{ fontSize: 12, color: C.sub, margin: "-7px 0 12px" }}>Tohle jméno se bude zobrazovat v aplikaci, například v pozdravu.</p>
          <Field label="E-mail">
            <input type="email" style={{ ...inputStyle, background: "var(--sp-muted-card)", color: C.sub }} value={session?.user?.email || ""} disabled />
          </Field>
          <ErrorText>{nameError}</ErrorText>
          {nameMessage && <p style={{ fontSize: 13, color: C.green, margin: "4px 0 0" }}>{nameMessage}</p>}
          <PrimaryButton onClick={saveName} disabled={savingName}>{savingName ? "Ukládám…" : "Uložit jméno"}</PrimaryButton>
        </div>
      </GroupedList>

      <SectionHeader>Vzhled</SectionHeader>
      <GroupedList>
        <button
          type="button"
          onClick={onToggleDarkMode}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "13px 14px",
            background: "none",
            border: "none",
            cursor: "pointer",
            textAlign: "left",
            fontFamily: FONT,
          }}
        >
          <div style={{
            width: 34,
            height: 34,
            borderRadius: 11,
            background: darkMode ? C.blue : "var(--sp-blue-soft)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}>
            {darkMode ? <Moon size={17} color="#fff" /> : <Sun size={17} color={C.blue} />}
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 15, color: C.ink, margin: 0 }}>Tmavý režim</p>
            <p style={{ fontSize: 12, color: C.sub, margin: "2px 0 0" }}>{darkMode ? "Zapnuto" : "Vypnuto"}</p>
          </div>
          <div style={{
            width: 46,
            height: 26,
            padding: 3,
            borderRadius: 15,
            background: darkMode ? C.blue : C.line,
            boxSizing: "border-box",
            display: "flex",
            justifyContent: darkMode ? "flex-end" : "flex-start",
            transition: "all 180ms ease",
          }}>
            <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.18)" }} />
          </div>
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderTop: `0.5px solid ${C.line}` }}>
          <div style={{ width: 34, height: 34, borderRadius: 11, background: darkMode ? C.blue : "var(--sp-blue-soft)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }} aria-hidden="true"><Globe size={17} color={darkMode ? "#fff" : C.blue} /></div>
          <p style={{ flex: 1, fontSize: 15, color: C.ink, margin: 0 }}>Jazyk</p>
          <LangSwitch />
        </div>
      </GroupedList>

      </div>
      <div className="spay-settings-b">
      <div className="spay-settings-tip"><MascotCard pose="ukazuje" title="Tip od Spay" text={"Nastav si u brigády na DPP měsíční limit a Spay tě pohlídá, ať nepřekročíš hranici bez odvodů."} /></div>
      <SectionHeader>Typy směn</SectionHeader>
      <GroupedList>
        {shiftTypes.map((t, i) => {
          return (
            <div
              key={t.id}
              onClick={() => onEditShiftType(t)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "11px 14px",
                borderBottom: i < shiftTypes.length - 1 ? `0.5px solid ${C.line}` : "none",
                cursor: "pointer",
              }}
            >
              <div style={{ width: 4, minHeight: 42, alignSelf: "stretch", borderRadius: 4, background: t.color || ICON_COLORS[t.icon] || C.blue, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 15, color: C.ink, margin: 0 }}>{t.name}</p>
                <p style={{ fontSize: 12, color: C.sub, margin: "1px 0 0" }}>{fmtT(t.start_time)}–{fmtT(t.end_time)} · pauza {t.pause_min} min{t.surcharge_pct ? ` · +${t.surcharge_pct} %` : ""}</p>
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEditShiftType(t);
                }}
                aria-label="Upravit typ směny"
                style={{ background: "none", border: "none", cursor: "pointer", padding: 5 }}
              >
                <Pencil size={15} color={C.sub} />
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeShiftType(t.id);
                }}
                aria-label="Smazat typ směny"
                style={{ background: "none", border: "none", cursor: "pointer", padding: 5 }}
              >
                <Trash2 size={15} color={C.line} />
              </button>
            </div>
          );
        })}
      </GroupedList>
      <button onClick={onAddShiftType} style={{ width: "calc(100% - 32px)", margin: "10px 16px 24px", border: "none", background: C.card, color: C.blue, borderRadius: 12, padding: "13px 0", fontSize: 15, fontWeight: 500, cursor: "pointer" }}>+ Přidat vlastní typ směny</button>

      <SectionHeader>Zaměstnavatelé</SectionHeader>
      <GroupedList>
        {employers.map((e, i) => {
          return (
          <div
            key={e.id}
            onClick={() => onEditEmployer(e)}
            style={{
              padding: "11px 14px",
              borderBottom: i < employers.length - 1 ? `0.5px solid ${C.line}` : "none",
              cursor: "pointer",
            }}
          >
            <div style={{ display: "flex", alignItems: "stretch", gap: 10 }}>
              <div style={{ width: 4, minHeight: 42, borderRadius: 4, background: e.icon_color || C.blue, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 3 }}>
                  <p style={{ fontSize: 15, color: C.ink, margin: 0, flex: 1 }}>{e.name}</p>
                  <span style={{ fontSize: 11, fontWeight: 600, color: C.blue, background: "var(--sp-blue-soft)", borderRadius: 6, padding: "2px 8px" }}>{typeLabel(e.type)}</span>

                  <button
                    onClick={(event) => {
                      event.stopPropagation();
                      onEditEmployer(e);
                    }}
                    aria-label="Upravit zaměstnavatele"
                    style={{ background: "none", border: "none", cursor: "pointer", padding: 5 }}
                  >
                    <Pencil size={14} color={C.sub} />
                  </button>

                  <button
                    onClick={(event) => {
                      event.stopPropagation();
                      removeEmployer(e.id);
                    }}
                    aria-label="Smazat zaměstnavatele"
                    style={{ background: "none", border: "none", cursor: "pointer", padding: 5 }}
                  >
                    <Trash2 size={14} color={C.line} />
                  </button>
                </div>
                <p style={{ fontSize: 12, color: C.sub, margin: "0 0 2px" }}>{e.rate} Kč / h</p>
                <p style={{ fontSize: 12, color: C.sub, margin: "0 0 2px" }}>dýška: {e.track_tips ? "evidovat u každé směny" : "neevidovat"}</p>
                <p style={{ fontSize: 12, color: C.sub, margin: "0 0 2px" }}>bonus: {e.track_bonus !== false ? "evidovat u každé směny" : "neevidovat"}</p>
                <p style={{ fontSize: 12, color: C.sub, margin: "0 0 2px" }}>
                  jídlo / pití: {e.track_consumption === true ? `evidovat · sleva ${Number(e.employee_discount_pct) || 0} %` : "neevidovat"}
                </p>
                {e.monthly_limit != null && !isLegacyLegalLimit(e.monthly_limit) && (
                  <p style={{ fontSize: 12, color: C.sub, margin: 0 }}>tvůj limit: {fmtK(e.monthly_limit)} Kč / měsíc</p>
                )}
              </div>
            </div>
          </div>
          );
        })}
      </GroupedList>
      <button onClick={onAddEmployer} style={{ width: "calc(100% - 32px)", margin: "10px 16px 24px", border: "none", background: C.card, color: C.blue, borderRadius: 12, padding: "13px 0", fontSize: 15, fontWeight: 500, cursor: "pointer" }}>+ Přidat zaměstnavatele</button>

      </div>
      <div className="spay-settings-c">
      <SectionHeader>Účet</SectionHeader>
      <GroupedList>
        <button onClick={onLogout} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}>
          <LogOut size={17} color={C.sub} />
          <span style={{ fontSize: 15, color: C.ink, fontWeight: 600 }}>Odhlásit se</span>
        </button>
      </GroupedList>
      {!confirmDelete && (
        <button onClick={() => { setConfirmDelete(true); setDeleteWord(""); }} style={{ display: "flex", alignItems: "center", gap: 6, margin: "28px 16px 0", padding: "6px 4px", background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>
          <Trash2 size={14} color={C.sub} />
          <span style={{ fontSize: 13, color: C.sub, textDecoration: "underline", textUnderlineOffset: 3 }}>Smazat účet</span>
        </button>
      )}
      {confirmDelete && (
        <div style={{ margin: "12px 16px 0", background: "var(--sp-red-soft)", borderRadius: 18, padding: 16 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ width: 64, height: 72, borderRadius: 14, background: "var(--sp-mascot-bg, #E9F2FD)", overflow: "hidden", flexShrink: 0 }}>
              <img src={`/maskot/${MASCOT_PREFIX}smutny.webp`} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom", padding: "6px 4px 2px", boxSizing: "border-box" }} />
            </div>
            <div>
              <p style={{ fontSize: 15, fontWeight: 800, color: C.ink, margin: 0 }}>Opravdu odcházíš?</p>
              <p style={{ fontSize: 13, color: C.sub, margin: "4px 0 0", lineHeight: 1.45 }}>Smažeme tvůj účet, všechny směny, zaměstnavatele i typy směn. Vrátit to nejde.</p>
            </div>
          </div>
          <p style={{ fontSize: 13, color: C.ink, margin: "14px 0 6px", fontWeight: 600 }}>Pro potvrzení napiš <b>SMAZAT</b>:</p>
          <input value={deleteWord} onChange={(e) => setDeleteWord(e.target.value)} placeholder="SMAZAT" autoComplete="off" style={{ width: "100%", boxSizing: "border-box", height: 42, borderRadius: 12, border: `1.5px solid ${C.line}`, background: C.card, color: C.ink, padding: "0 12px", fontSize: 15, fontFamily: FONT, outline: "none" }} />
          {deleteError && <p style={{ fontSize: 13, color: C.red, margin: "10px 0 0" }}>{deleteError}</p>}
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button onClick={() => setConfirmDelete(false)} style={{ flex: 1, border: "none", background: C.card, color: C.ink, borderRadius: 12, padding: "11px 0", fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>Zůstanu</button>
            <button onClick={deleteAccount} disabled={deleting || deleteWord.trim().toUpperCase() !== "SMAZAT"} style={{ flex: 1, border: "none", background: C.red, color: "#fff", borderRadius: 12, padding: "11px 0", fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: deleteWord.trim().toUpperCase() === "SMAZAT" ? "pointer" : "not-allowed", opacity: deleting || deleteWord.trim().toUpperCase() !== "SMAZAT" ? 0.45 : 1 }}>{deleting ? "Mažu…" : "Smazat vše"}</button>
          </div>
        </div>
      )}
      </div>
      </div>
    </div>
  );
}

// ——— Na co šetřím (cíl uložený v profilu uživatele, bez změny databáze) ———
const GOAL_EMOJIS = ["✈️", "📱", "🎮", "👟", "🎓", "🚗", "🎁", "🏖️", "💻", "🎧", "🐶", "💰"];
function shiftEarned(s, employers, shiftTypes) {
  const emp = employers.find((e) => e.id === s.employer_id);
  const st = shiftTypes.find((t) => t.id === s.shift_type_id);
  if (!emp || !st) return 0;
  const eff = resolvedShiftType(s, st);
  return payForShift(s, emp, eff) + (Number(s.tip) || 0) + (Number(s.bonus) || 0) - consumptionDeduction(s, emp);
}
function goalStats(goal, shifts, employers, shiftTypes) {
  if (!goal?.amount) return null;
  const worked = shifts.filter((s) => (s.status || "worked") === "worked" && !isLiveShift(s));
  const saved = worked.filter((s) => s.shift_date >= (goal.from || "0000-00-00")).reduce((sum, s) => sum + shiftEarned(s, employers, shiftTypes), 0);
  const since = new Date(); since.setDate(since.getDate() - 90); const sinceKey = localKey(since);
  const recent = worked.filter((s) => s.shift_date >= sinceKey).map((s) => shiftEarned(s, employers, shiftTypes)).filter((v) => v > 0);
  const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
  const left = Math.max(0, goal.amount - saved);
  return { saved, left, pct: Math.min(100, (saved / goal.amount) * 100), shiftsLeft: avg > 0 ? Math.ceil(left / avg) : null, done: saved >= goal.amount };
}
function GoalCard({ goal, stats, onEdit }) {
  if (!goal?.amount) {
    return (
      <button type="button" onClick={onEdit} className="spay-goal-card spay-goal-empty" style={{ width: "100%", border: `1.5px dashed ${C.line}`, background: "transparent", borderRadius: 18, padding: "14px", textAlign: "left", cursor: "pointer", fontFamily: FONT }}>
        <span style={{ display: "block", fontSize: 22 }}>🎯</span>
        <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: C.ink, marginTop: 4 }}>Na co šetříš?</span>
        <span style={{ display: "block", fontSize: 12, color: C.sub, marginTop: 2, lineHeight: 1.4 }}>Nastav si cíl a{"\u00a0"}Spay ti ukáže, kolik směn ti ještě chybí.</span>
      </button>
    );
  }
  const s = stats || { saved: 0, left: goal.amount, pct: 0, shiftsLeft: null, done: false };
  return (
    <button type="button" onClick={onEdit} className="spay-goal-card" aria-label={`Cíl ${goal.name}: ${fmtK(s.saved)} z ${fmtK(goal.amount)} Kč. Upravit cíl`} style={{ width: "100%", border: "none", background: s.done ? "var(--sp-green-soft)" : C.card, boxShadow: "var(--sp-shadow)", borderRadius: 18, padding: "14px", textAlign: "left", cursor: "pointer", fontFamily: FONT, position: "relative", overflow: "hidden" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: 12, background: "var(--sp-blue-soft)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>{goal.emoji || "🎯"}</span>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 11, fontWeight: 700, color: C.sub, textTransform: "uppercase", letterSpacing: "0.05em" }}>{s.done ? "Cíl splněn 🎉" : "Šetřím na"}</span>
          <span style={{ display: "block", fontSize: 15, fontWeight: 800, color: C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{goal.name || "Můj cíl"}</span>
        </span>
      </span>
      <span style={{ display: "block", height: 8, borderRadius: 5, background: "var(--sp-blue-soft)", overflow: "hidden", marginTop: 12 }}>
        <span className="spay-bar-fill" style={{ display: "block", width: `${Math.max(3, s.pct)}%`, height: "100%", borderRadius: 5, background: s.done ? "var(--sp-pos-text)" : C.blue }} />
      </span>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 7, fontSize: 12, color: C.sub, fontVariantNumeric: "tabular-nums" }}>
        <span><b style={{ color: C.ink }}><CountUp value={s.saved} /></b> / {fmtK(goal.amount)}{"\u00a0"}Kč</span>
        <span>{Math.round(s.pct)}{"\u00a0"}%</span>
      </span>
      {!s.done && (
        <span style={{ display: "block", marginTop: 6, fontSize: 12, color: C.ink, lineHeight: 1.4 }}>
          Zbývá {fmtK(s.left)}{"\u00a0"}Kč{s.shiftsLeft ? <> · to je asi <b>{s.shiftsLeft}{"\u00a0"}{s.shiftsLeft === 1 ? "směna" : s.shiftsLeft < 5 ? "směny" : "směn"}</b></> : null}
        </span>
      )}
    </button>
  );
}
function GoalSheet({ goal, onClose, onSave }) {
  const [name, setName] = useState(goal?.name || "");
  const [emoji, setEmoji] = useState(goal?.emoji || "✈️");
  const [amount, setAmount] = useState(goal?.amount ? String(goal.amount) : "");
  const [from, setFrom] = useState(goal?.from || localKey(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async (value) => {
    if (value && (!name.trim() || !(Number(amount) > 0))) { setError("Vyplň, na co šetříš, a\u00a0cílovou částku."); return; }
    setSaving(true); setError("");
    const err = await onSave(value);
    setSaving(false);
    if (err) setError(friendlyError(err)); else onClose();
  };
  return (
    <Sheet title={goal?.amount ? "Upravit cíl" : "Nový cíl"} onClose={onClose}
      footer={<button onClick={() => save({ name: name.trim(), emoji, amount: Math.round(Number(amount)), from })} disabled={saving} style={{ width: "100%", background: saving ? C.line : C.blue, color: saving ? C.sub : "#fff", border: "none", borderRadius: 15, padding: "15px 0", fontSize: 16, fontWeight: 700, fontFamily: FONT, cursor: "pointer", boxShadow: "0 10px 22px rgba(10,111,230,0.25)" }}>{saving ? "Ukládám…" : "Uložit cíl"}</button>}>
      <Field label="Na co šetříš?">
        <input style={inputStyle} value={name} maxLength={40} placeholder="Např. dovolená na Kypru" onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Ikonka">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }}>
          {GOAL_EMOJIS.map((e) => (
            <button key={e} type="button" aria-pressed={emoji === e} aria-label={`Ikonka ${e}`} onClick={() => setEmoji(e)} style={{ height: 44, borderRadius: 12, border: `1.5px solid ${emoji === e ? C.blue : C.line}`, background: emoji === e ? "var(--sp-blue-soft)" : C.card, fontSize: 20, cursor: "pointer" }}>{e}</button>
          ))}
        </div>
      </Field>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 8 }}>
        <Field label="Cílová částka (Kč)">
          <input type="number" min="1" inputMode="numeric" style={inputStyle} value={amount} placeholder="15000" onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Počítat od">
          <input type="date" style={inputStyle} value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
      </div>
      <p style={{ fontSize: 12, color: C.sub, margin: "-6px 0 12px", lineHeight: 1.45 }}>Započítá se všechno, co od tohoto dne vyděláš na odpracovaných směnách, včetně dýška a{"\u00a0"}bonusů.</p>
      <ErrorText>{error}</ErrorText>
      {goal?.amount > 0 && (
        <button type="button" onClick={() => save(null)} disabled={saving} style={{ border: "none", background: "none", color: C.sub, fontSize: 13, fontWeight: 600, fontFamily: FONT, cursor: "pointer", textDecoration: "underline", padding: "4px 0" }}>Zrušit cíl</button>
      )}
    </Sheet>
  );
}

function SideNav({ active, setActive, onAdd, onStart, avatar, userName, live, onLogout, goalSlot }) {
  const items = [
    { id: "overview", label: "Přehled", Icon: Home },
    { id: "shifts", label: "Směny", Icon: Clock },
    { id: "calendar", label: "Kalendář", Icon: Calendar },
    { id: "settings", label: "Profil", Icon: CircleUserRound },
  ];
  const buddy = {
    overview: ["jde", "Jde ti to!", "Každá zapsaná směna = jistota u výplaty."],
    shifts: ["ukazuje", "Tip", "Klikni na směnu a doplň dýško nebo bonus."],
    calendar: ["skace", "Plánuj v klidu", "Rozvrh si můžeš poslat jako obrázek nebo PDF."],
    settings: ["mava", userName ? `Ahoj, ${userName}!` : "Ahoj!", "Tady si vybereš avatara a nastavíš brigády."],
  }[active] || ["skace", "Ahoj!", ""];
  return (
    <aside className="spay-sidenav">
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 6px 18px" }}>
        <img src="/favicon.svg" alt="" style={{ width: 38, height: 38, borderRadius: 12 }} />
        <span style={{ fontSize: 22, fontWeight: 800, color: C.ink, letterSpacing: "-0.03em" }}>Spay</span>
      </div>
      <nav style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {items.map(({ id, label, Icon }) => {
          const on = active === id;
          return (
            <button key={id} onClick={() => setActive(id)} style={{ display: "flex", alignItems: "center", gap: 11, padding: "11px 12px", borderRadius: 14, border: "none", cursor: "pointer", fontFamily: FONT, fontSize: 15, fontWeight: on ? 700 : 500, background: on ? "var(--sp-blue-soft)" : "transparent", color: on ? C.blue : C.sub, textAlign: "left" }}>
              {id === "settings" ? <AvatarImg id={avatar} size={24} ring={on} /> : <Icon size={21} strokeWidth={on ? 2.3 : 1.8} />}
              {label}
            </button>
          );
        })}
      </nav>
      <button onClick={onAdd} style={{ marginTop: 18, border: "none", borderRadius: 15, background: C.blue, color: "#fff", padding: "13px 0", fontSize: 15, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 7, boxShadow: "0 10px 24px rgba(10,111,230,0.3)" }}><Plus size={18} strokeWidth={2.6} /> Přidat směnu</button>
      {!live && <button onClick={onStart} style={{ marginTop: 8, border: `1.5px solid ${C.line}`, borderRadius: 15, background: C.card, color: C.blue, padding: "11px 0", fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}><Play size={14} fill={C.blue} /> Spustit stopky</button>}
      {goalSlot && <div style={{ marginTop: 22 }}>{goalSlot}</div>}
      <div style={{ flex: 1, minHeight: 16 }} />
      <div className="spay-sidenav-buddy" style={{ background: "var(--sp-blue-soft)", borderRadius: 20, padding: "0 0 14px", overflow: "hidden", textAlign: "center" }}>
        <img key={buddy[0]} decoding="async" src={`/maskot/${MASCOT_PREFIX}${buddy[0]}.webp`} alt="" style={{ width: "100%", height: 170, objectFit: "contain", objectPosition: "center bottom", padding: "6px 4px 2px", boxSizing: "border-box", display: "block", animation: "spayPop .35s ease-out" }} />
        <p style={{ fontSize: 15, fontWeight: 800, color: C.ink, margin: "8px 12px 0" }}>{buddy[1]}</p>
        <p style={{ fontSize: 12, color: C.sub, margin: "4px 14px 0", lineHeight: 1.4 }}>{buddy[2]}</p>
      </div>
      <button onClick={onLogout} className="spay-sidenav-logout" style={{ marginTop: 10, border: "none", borderRadius: 12, background: "none", color: C.sub, padding: "10px 12px", fontSize: 14, fontWeight: 600, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", gap: 9 }}><LogOut size={17} /> Odhlásit se</button>
    </aside>
  );
}

function TabBar({ active, setActive, onAdd, avatar }) {
  const tabs = [
    { id: "overview", label: "Přehled", Icon: Home },
    { id: "shifts", label: "Směny", Icon: Clock },
    { id: "add" },
    { id: "calendar", label: "Kalendář", Icon: Calendar },
    { id: "settings", label: "Profil", Icon: CircleUserRound },
  ];
  return (
    <div className="spay-tabbar" style={{ position: "sticky", bottom: 0, display: "flex", alignItems: "flex-end", borderTop: `0.5px solid ${C.line}`, background: "var(--sp-bar-strong)", backdropFilter: "blur(10px)", padding: "8px 0 calc(8px + env(safe-area-inset-bottom))", boxShadow: "0 -4px 20px rgba(11,42,91,0.06)", zIndex: 10 }}>
      {tabs.map(({ id, label, Icon }) => {
        if (id === "add") {
          return (
            <div key={id} style={{ flex: 1, display: "flex", justifyContent: "center" }}>
              <button onClick={onAdd} aria-label="Přidat směnu" style={{ width: 52, height: 52, marginTop: -22, borderRadius: 17, border: "none", background: C.blue, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 10px 24px rgba(10,111,230,0.35)" }}>
                <Plus size={26} strokeWidth={2.4} color="#fff" />
              </button>
            </div>
          );
        }
        const isActive = active === id;
        return (
          <button key={id} onClick={() => setActive(id)} style={{ flex: 1, background: "none", border: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", fontFamily: FONT }}>
            {id === "settings" ? <AvatarImg id={avatar} size={24} ring={isActive} /> : <Icon size={23} strokeWidth={isActive ? 2.3 : 1.8} color={isActive ? C.blue : C.sub} />}
            <span style={{ fontSize: 11, fontWeight: isActive ? 600 : 500, color: isActive ? C.blue : C.sub }}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SplashScreen({ themeVars }) {
  const lines = ["Počítám tvoje směny…", "Sčítám dýška…", "Hlídám limity…"];
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % lines.length), 1400);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{ ...themeVars, minHeight: "100vh", background: "#0A6FE6", color: "#fff", fontFamily: FONT, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "calc(env(safe-area-inset-top) + 24px) 24px 24px", boxSizing: "border-box" }}>
      <style>{`
        @keyframes spayBob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
        @keyframes spayBar { 0% { transform: translateX(-100%) } 100% { transform: translateX(250%) } }
      `}</style>
      <div style={{ width: 210, height: 210, borderRadius: "50%", background: "#E9F2FD", overflow: "hidden", boxShadow: "0 0 0 14px rgba(255,255,255,0.12)", animation: "spayBob 1.6s ease-in-out infinite" }}>
        <img src={`/maskot/cut/${MASCOT_PREFIX}sedi.webp`} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom", padding: "22px 18px 6px", boxSizing: "border-box" }} />
      </div>
      <p style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", margin: "40px 0 0" }}>{lines[i]}</p>
      <p style={{ fontSize: 15, opacity: 0.8, margin: "8px 0 0" }}>Chvilku strpení, hned to bude.</p>
      <div style={{ width: 180, height: 6, borderRadius: 4, background: "rgba(255,255,255,0.25)", overflow: "hidden", marginTop: 28 }}>
        <div style={{ width: "40%", height: "100%", borderRadius: 4, background: "#fff", animation: "spayBar 1.2s ease-in-out infinite" }} />
      </div>
      <p style={{ position: "absolute", bottom: 36, fontWeight: 800, fontSize: 20, margin: 0 }}>Spay</p>
    </div>
  );
}



function OnboardingScreen({ session, userId, shiftTypes, refresh, onComplete }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(session?.user?.user_metadata?.full_name || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [employerName, setEmployerName] = useState("");
  const [employerType, setEmployerType] = useState("DPP");
  const [rate, setRate] = useState("");
  const [employerId, setEmployerId] = useState(null);

  const today = localKey();
  const [shiftDate, setShiftDate] = useState(today);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("16:00");
  const [pauseMin, setPauseMin] = useState("30");

  const completeOnboarding = async () => {
    setSaving(true);
    setError("");

    const result = await supabase.auth.updateUser({
      data: {
        ...(session?.user?.user_metadata || {}),
        full_name: name.trim() || session?.user?.user_metadata?.full_name || "",
        onboarding_completed: true,
      },
    });

    setSaving(false);

    if (result.error || !result.data?.user) {
      setError("Onboarding se nepodařilo dokončit. Zkus to prosím znovu.");
      return;
    }

    onComplete(result.data.user);
  };

  const saveName = async () => {
    const cleanName = name.trim();

    if (!cleanName) {
      setError("Napiš prosím své jméno.");
      return;
    }

    setSaving(true);
    setError("");

    const result = await supabase.auth.updateUser({
      data: {
        ...(session?.user?.user_metadata || {}),
        full_name: cleanName,
        onboarding_completed: false,
      },
    });

    setSaving(false);

    if (result.error) {
      setError("Jméno se nepodařilo uložit. Zkus to prosím znovu.");
      return;
    }

    setStep(2);
  };

  const saveEmployer = async () => {
    if (!employerName.trim() || !rate || Number(rate) <= 0) {
      setError("Vyplň název zaměstnavatele a hodinovou sazbu.");
      return;
    }

    setSaving(true);
    setError("");

    const result = await supabase
      .from("employers")
      .insert({
        user_id: userId,
        name: employerName.trim(),
        type: employerType,
        rate: Number(rate),
        track_tips: true,
        track_bonus: true,
        track_consumption: false,
        employee_discount_pct: 0,
        icon: "Briefcase",
        icon_color: EMPLOYER_COLORS[0],
        monthly_limit: null,
      })
      .select()
      .single();

    setSaving(false);

    if (result.error || !result.data) {
      setError("Zaměstnavatele se nepodařilo uložit. Zkus to prosím znovu.");
      return;
    }

    setEmployerId(result.data.id);
    await refresh();
    setStep(3);
  };

  const saveFirstShift = async () => {
    const fallbackShiftType = shiftTypes[0];

    if (!fallbackShiftType?.id) {
      setError("Typy směn se ještě načítají. Zkus to za chvíli znovu.");
      return;
    }

    if (!employerId) {
      setError("Nejdřív je potřeba mít zaměstnavatele.");
      return;
    }

    setSaving(true);
    setError("");

    const result = await supabase.from("shifts").insert({
      user_id: userId,
      employer_id: employerId,
      shift_type_id: fallbackShiftType.id,
      shift_date: shiftDate,
      tip: 0,
      bonus: 0,
      consumption_amount: 0,
      pause_override_min: Number(pauseMin) || 0,
      status: "planned",
      note: null,
      custom_start_time: startTime,
      custom_end_time: endTime,
      custom_surcharge_pct: 0,
    });

    if (result.error) {
      setSaving(false);
      setError("První směnu se nepodařilo uložit. Zkus to prosím znovu.");
      return;
    }

    await refresh();
    await completeOnboarding();
  };

  const stepLabel = `${step} z 3`;
  const progressWidth = `${(step / 3) * 100}%`;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: C.bg,
        color: C.ink,
        fontFamily: FONT,
        padding: "34px 20px 46px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ width: "100%", maxWidth: 430, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 28 }}>
          <SpayBadge />
        </div>

        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: C.sub }}>{stepLabel}</span>
            <span style={{ fontSize: 12, color: C.sub }}>Nastavení účtu</span>
          </div>

          <div style={{ height: 6, background: C.line, borderRadius: 999, overflow: "hidden" }}>
            <div
              style={{
                height: "100%",
                width: progressWidth,
                background: C.blue,
                borderRadius: 999,
                transition: "width 180ms ease",
              }}
            />
          </div>
        </div>

        {step === 1 && (
          <>
            <p style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em", margin: 0 }}>
              Jak ti máme říkat?
            </p>
            <p style={{ fontSize: 14, color: C.sub, margin: "8px 0 24px" }}>
              Tohle jméno se bude zobrazovat v pozdravu a v aplikaci.
            </p>

            <Field label="Tvoje jméno">
              <input
                autoFocus
                type="text"
                style={inputStyle}
                placeholder="Např. Kristina"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
              />
            </Field>

            <ErrorText>{error}</ErrorText>
            <PrimaryButton onClick={saveName} disabled={saving}>
              {saving ? "Ukládám…" : "Pokračovat"}
            </PrimaryButton>
          </>
        )}

        {step === 2 && (
          <>
            <p style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em", margin: 0 }}>
              Přidej zaměstnavatele
            </p>
            <p style={{ fontSize: 14, color: C.sub, margin: "8px 0 24px" }}>
              Stačí základ. Dýška, bonusy, barvu nebo zaměstnaneckou slevu můžeš upravit později.
            </p>

            <Field label="Název">
              <input
                type="text"
                style={inputStyle}
                placeholder="Např. Stage Bar"
                value={employerName}
                onChange={(e) => {
                  setEmployerName(e.target.value);
                  setError("");
                }}
              />
            </Field>

            <Field label="Typ smlouvy">
              <select
                style={selectStyle}
                value={employerType}
                onChange={(e) => setEmployerType(e.target.value)}
              >
                <option value="DPP">DPP</option>
                <option value="DPC">DPČ</option>
              </select>
            </Field>

            <Field label="Hodinová sazba (Kč)">
              <input
                type="number"
                min="0"
                style={inputStyle}
                placeholder="Např. 180"
                value={rate}
                onChange={(e) => {
                  setRate(e.target.value);
                  setError("");
                }}
              />
            </Field>

            <ErrorText>{error}</ErrorText>

            <PrimaryButton onClick={saveEmployer} disabled={saving}>
              {saving ? "Ukládám…" : "Přidat zaměstnavatele"}
            </PrimaryButton>

            <button
              type="button"
              onClick={completeOnboarding}
              disabled={saving}
              style={{
                width: "100%",
                border: "none",
                background: "transparent",
                color: C.sub,
                fontSize: 13,
                fontFamily: FONT,
                marginTop: 14,
                cursor: "pointer",
              }}
            >
              Přeskočit a nastavit později
            </button>
          </>
        )}

        {step === 3 && (
          <>
            <p style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em", margin: 0 }}>
              Přidej první směnu
            </p>
            <p style={{ fontSize: 14, color: C.sub, margin: "8px 0 24px" }}>
              Směnu můžeš později kdykoliv upravit nebo smazat.
            </p>

            <Field label="Datum">
              <input
                type="date"
                style={inputStyle}
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
              />
            </Field>

            <div style={{ display: "flex", gap: 10 }}>
              <div style={{ flex: 1 }}>
                <Field label="Začátek">
                  <input
                    type="time"
                    style={inputStyle}
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </Field>
              </div>

              <div style={{ flex: 1 }}>
                <Field label="Konec">
                  <input
                    type="time"
                    style={inputStyle}
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </Field>
              </div>
            </div>

            <Field label="Pauza (min)">
              <input
                type="number"
                min="0"
                style={inputStyle}
                value={pauseMin}
                onChange={(e) => setPauseMin(e.target.value)}
              />
            </Field>

            <ErrorText>{error}</ErrorText>

            <PrimaryButton onClick={saveFirstShift} disabled={saving}>
              {saving ? "Ukládám…" : "Přidat směnu a dokončit"}
            </PrimaryButton>

            <button
              type="button"
              onClick={completeOnboarding}
              disabled={saving}
              style={{
                width: "100%",
                border: "none",
                background: "transparent",
                color: C.sub,
                fontSize: 13,
                fontFamily: FONT,
                marginTop: 14,
                cursor: "pointer",
              }}
            >
              Přeskočit první směnu
            </button>
          </>
        )}

        <p style={{ fontSize: 11, color: C.sub, textAlign: "center", margin: "30px 0 0" }}>
          Všechno můžeš později změnit v Nastavení.
        </p>
      </div>
    </div>
  );
}

function PasswordResetScreen({ onDone }) {
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setError("");

    if (password.length < 6) {
      setError("Heslo musí mít alespoň 6 znaků.");
      return;
    }

    if (password !== password2) {
      setError("Hesla se neshodují.");
      return;
    }

    setSaving(true);

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    setSaving(false);

    if (updateError) {
      setError(friendlyError(updateError));
      return;
    }

    window.history.replaceState({}, document.title, window.location.pathname);
    onDone();
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: C.bg,
        color: C.ink,
        fontFamily: FONT,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 360 }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <SpayBadge />
          <p style={{ fontSize: 28, fontWeight: 700, margin: "20px 0 5px", letterSpacing: "-0.02em" }}>
            Nové heslo
          </p>
          <p style={{ fontSize: 14, color: C.sub, margin: 0 }}>
            Nastav si nové heslo ke svému účtu.
          </p>
        </div>

        <div style={{ background: C.card, borderRadius: 14, overflow: "hidden", marginBottom: 14 }}>
          <input
            type={showPw ? "text" : "password"}
            placeholder="Nové heslo"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ ...inputStyle, border: "none", borderBottom: `0.5px solid ${C.line}`, borderRadius: 0 }}
          />
          <input
            type={showPw ? "text" : "password"}
            placeholder="Zopakuj nové heslo"
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
            style={{ ...inputStyle, border: "none", borderRadius: 0 }}
          />
        </div>

        <button type="button" onClick={() => setShowPw((v) => !v)} style={{ background: "none", border: "none", padding: "0 4px 12px", color: C.blue, fontSize: 13, fontWeight: 600, fontFamily: FONT, cursor: "pointer" }}>
          {showPw ? "Skrýt heslo" : "Zobrazit heslo"}
        </button>
        <ErrorText>{error}</ErrorText>
        <PrimaryButton onClick={save} disabled={saving}>
          {saving ? "Ukládám…" : "Nastavit nové heslo"}
        </PrimaryButton>
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(undefined);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem("shiftpay-dark-mode");
      if (saved !== null) return saved === "true";
      return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches || false;
    } catch {
      return false;
    }
  });
  const [active, setActiveRaw] = useState(() => { try { const t = sessionStorage.getItem("spay-tab"); return ["overview", "shifts", "calendar", "settings"].includes(t) ? t : "overview"; } catch { return "overview"; } });
  const setActive = useCallback((t) => { setActiveRaw(t); try { sessionStorage.setItem("spay-tab", t); } catch {} }, []);
  const [authMode, setAuthMode] = useState(() => (window.matchMedia?.("(display-mode: standalone)")?.matches ? "signIn" : null));
  const [passwordRecovery, setPasswordRecovery] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    return q.get("reset-password") === "1" || h.get("type") === "recovery" || !!h.get("error_code");
  });
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = React.useRef(null);
  const notify = useCallback((text, tone = "ok") => {
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, tone });
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);
  const SAVED_TEXT = { added: "Směna uložena", saved: "Změny uloženy", duplicated: "Směna zkopírována na další den", deleted: "Směna smazána" };
  const saveGoal = async (value) => {
    let result = await supabase.auth.updateUser({ data: { saving_goal: value } });
    if (result.error) {
      const refreshed = await supabase.auth.refreshSession();
      if (!refreshed.error) result = await supabase.auth.updateUser({ data: { saving_goal: value } });
    }
    if (result.error) return result.error;
    if (result.data?.user) setSession((prev) => prev ? { ...prev, user: result.data.user } : prev);
    notify(value ? "Cíl uložen" : "Cíl zrušen");
    return null;
  };
  const setShiftsStatus = async (ids, status) => {
    const { error } = await supabase.from("shifts").update({ status }).in("id", ids);
    await refresh();
    if (error) notify("Nepodařilo se uložit, zkus to znovu", "err");
    else notify(status === "worked" ? (ids.length > 1 ? `Potvrzeno ${ids.length} ${ids.length < 5 ? "směny" : "směn"}` : "Směna započítána") : status === "planned" ? "Přepnuto na plánované" : "Směna označena jako zrušená");
  };
  const afterShiftSaved = async (kind, count) => { await refresh(); if (kind === "added_many") notify(`Uloženo ${count} ${count === 1 ? "směna" : count < 5 ? "směny" : "směn"}`); else if (SAVED_TEXT[kind]) notify(SAVED_TEXT[kind]); };
  const [selectedShift, setSelectedShift] = useState(null);
  const [selectedShiftType, setSelectedShiftType] = useState(null);
  const [selectedEmployer, setSelectedEmployer] = useState(null);
  const [newShiftDate, setNewShiftDate] = useState(null);
  const [importMonthKey, setImportMonthKey] = useState(() => localKey().slice(0, 7));

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecovery(true);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("shiftpay-dark-mode", String(darkMode));
    } catch {}
    document.documentElement.style.colorScheme = darkMode ? "dark" : "light";
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", darkMode ? "#111114" : "#F4F8FF");
  }, [darkMode]);

  const themeVars = darkMode ? {
    "--sp-bg": "#111114",
    "--sp-card": "#1C1C1E",
    "--sp-ink": "#F5F5F7",
    "--sp-sub": "#A1A1A7",
    "--sp-line": "#343438",
    "--sp-control": "#2A2A2E",
    "--sp-muted-card": "#242428",
    "--sp-bar": "rgba(17,17,20,0.88)",
    "--sp-bar-strong": "rgba(17,17,20,0.94)",
    "--sp-blue-soft": "#172A43",
    "--sp-mascot-bg": "transparent",
    "--sp-green-soft": "#173523",
    "--sp-red-soft": "#3B2021",
    "--sp-purple-soft": "#29233F",
    "--sp-orange-soft": "#3A2B17",
    "--sp-teal-soft": "#1A2230",
    "--sp-teal-text": "#F5F5F7",
    "--sp-wage-soft": "#172A43",
    "--sp-wage-text": "#7DB3FF",
    "--sp-tip-soft": "#1A2230",
    "--sp-tip-text": "#F5F5F7",
    "--sp-bonus-soft": "#1A2230",
    "--sp-bonus-text": "#F5F5F7",
    "--sp-deduction-soft": "#1A2230",
    "--sp-deduction-text": "#FF7A7A",
    "--sp-total-soft": "#0A6FE6",
    "--sp-total-text": "#FFFFFF",
    "--sp-loss-soft": "#3B2021",
    "--sp-loss-text": "#FF6675",
    "--sp-trend": "#2A3546",
    "--sp-blue-panel": "#172335",
    "--sp-blue-border": "#29466D",
    "--sp-shadow": "0 1px 0 rgba(255,255,255,0.03), 0 6px 20px rgba(0,0,0,0.28)",
    "--sp-pos-text": "#4ADE80",
    "--sp-warn-text": "#F5B04A",
    "--sp-chip-text": "#8CBDFF",
    "--sp-focus": "#5AA2FF",
  } : {
    "--sp-bg": "#F4F8FF",
    "--sp-card": "#FFFFFF",
    "--sp-ink": "#0B2A5B",
    "--sp-sub": "#5A6B86",
    "--sp-line": "#DCE6F5",
    "--sp-control": "#EAF2FF",
    "--sp-muted-card": "#F4F8FF",
    "--sp-bar": "rgba(244,248,255,0.88)",
    "--sp-bar-strong": "rgba(255,255,255,0.96)",
    "--sp-blue-soft": "#EAF2FF",
    "--sp-mascot-bg": "#E9F2FD",
    "--sp-green-soft": "#E9F8EE",
    "--sp-red-soft": "#FFE9EC",
    "--sp-purple-soft": "#F0EAFF",
    "--sp-orange-soft": "#FFF3DD",
    "--sp-teal-soft": "#F4F8FF",
    "--sp-teal-text": "#0B2A5B",
    "--sp-wage-soft": "#EAF2FF",
    "--sp-wage-text": "#0A6FE6",
    "--sp-tip-soft": "#F4F8FF",
    "--sp-tip-text": "#0B2A5B",
    "--sp-bonus-soft": "#F4F8FF",
    "--sp-bonus-text": "#0B2A5B",
    "--sp-deduction-soft": "#F4F8FF",
    "--sp-deduction-text": "#D64545",
    "--sp-total-soft": "#0B2A5B",
    "--sp-total-text": "#FFFFFF",
    "--sp-loss-soft": "#FDF0F0",
    "--sp-loss-text": "#D64545",
    "--sp-trend": "#EAF2FF",
    "--sp-blue-panel": "#F4F8FF",
    "--sp-blue-border": "#DCE6F5",
    "--sp-shadow": "0 4px 18px rgba(11,42,91,0.06)",
    "--sp-pos-text": "#1A7F43",
    "--sp-warn-text": "#A35F00",
    "--sp-chip-text": "#0A5FC4",
    "--sp-focus": "#0A6FE6",
  };

  const userId = session?.user?.id;
  const userName = displayName(session);
  const avatarId = session?.user?.user_metadata?.avatar || defaultAvatar();
  MASCOT_PREFIX = avatarId.startsWith("h_") ? "h_" : "";
  const { employers, shiftTypes, shifts, loading, refresh } = useShiftPayData(userId);
  const savingGoal = session?.user?.user_metadata?.saving_goal || null;
  const goalInfo = React.useMemo(() => goalStats(savingGoal, shifts, employers, shiftTypes), [savingGoal, shifts, employers, shiftTypes]);
  const goalCard = <GoalCard goal={savingGoal} stats={goalInfo} onEdit={() => setSheet("goal")} />;
  const liveShift = shifts.find((s) => isLiveShift(s));
  const liveEmployer = liveShift ? employers.find((e) => e.id === liveShift.employer_id) : null;
  const liveShiftType = liveShift ? shiftTypes.find((t) => t.id === liveShift.shift_type_id) : null;

  const stopLiveShift = async () => {
    if (!liveShift) return;
    await supabase.from("shifts").update({ ended_at: new Date().toISOString() }).eq("id", liveShift.id);
    refresh();
  };

  if (session === undefined) return <SplashScreen themeVars={themeVars} />;
  if (passwordRecovery && !session) {
    return (
      <div style={{ ...themeVars, minHeight: "100vh", background: C.bg, color: C.ink, fontFamily: FONT, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div style={{ width: "100%", maxWidth: 380, textAlign: "center" }}>
          <div style={{ width: 150, height: 170, borderRadius: 26, background: "var(--sp-mascot-bg, #E9F2FD)", overflow: "hidden", margin: "0 auto" }}>
            <img src={`/maskot/${visitorPrefix()}nevi.webp`} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom", padding: "6px 4px 2px", boxSizing: "border-box" }} />
          </div>
          <p style={{ fontSize: 26, fontWeight: 800, margin: "22px 0 8px", letterSpacing: "-0.02em" }}>Odkaz už neplatí</p>
          <p style={{ fontSize: 15, color: C.sub, lineHeight: 1.5, margin: "0 0 22px" }}>Odkaz pro změnu hesla vypršel nebo už byl použitý. Některé pracovní e-maily odkazy předem otevírají kvůli kontrole bezpečnosti. Pošli si nový a otevři ho hned po doručení.</p>
          <PrimaryButton onClick={() => { window.history.replaceState({}, document.title, window.location.pathname); setPasswordRecovery(false); setAuthMode("forgot"); }}>Poslat nový odkaz</PrimaryButton>
        </div>
      </div>
    );
  }
  if (!session) {
    if (!authMode) {
      return <Landing onLogin={() => setAuthMode("signIn")} onSignUp={() => setAuthMode("signUp")} />;
    }
    return (
      <div style={{ ...themeVars, minHeight: "100vh", background: "#fff", color: "var(--sp-ink)" }}>
        <Login key={authMode} initialMode={authMode} onBack={() => setAuthMode(null)} />
      </div>
    );
  }

  if (passwordRecovery) {
    return (
      <div style={{ ...themeVars, paddingTop: "env(safe-area-inset-top)" }}>
        <PasswordResetScreen onDone={() => setPasswordRecovery(false)} />
      </div>
    );
  }

  const onboardingCompleted = session?.user?.user_metadata?.onboarding_completed === true;
  const freshAccountWithoutData = !loading && employers.length === 0 && shifts.length === 0;
  const needsOnboarding =
    !onboardingCompleted &&
    (
      session?.user?.user_metadata?.onboarding_completed === false ||
      freshAccountWithoutData
    );

  if (needsOnboarding) {
    return (
      <div style={{ ...themeVars, paddingTop: "env(safe-area-inset-top)" }}>
        <OnboardingScreen
          session={session}
          userId={userId}
          shiftTypes={shiftTypes}
          refresh={refresh}
          onComplete={(user) => {
            setSession((prev) => prev ? { ...prev, user } : prev);
            setActive("overview");
          }}
        />
      </div>
    );
  }

  return (
    <div className="spay-root" style={{ ...themeVars, minHeight: "100vh", background: C.bg, color: C.ink, fontFamily: FONT, display: "flex", flexDirection: "column", paddingTop: "calc(env(safe-area-inset-top) + 10px)" }}>
      <style>{`
        /*
          Compact desktop / tablet:
          Mac Retina screenshots can be ~2x the CSS viewport width,
          so the desktop layout starts earlier than 900px.
        */
        @media (min-width: 680px) {
          .spay-overview {
            width: calc(100% - 48px) !important;
            max-width: 920px !important;
            padding-bottom: 92px !important;
          }

          .spay-overview-header {
            margin: 24px 0 4px !important;
          }

          .spay-overview-header > div:first-child > p:first-child {
            font-size: 42px !important;
          }

          .spay-overview-forecast {
            margin: 22px 0 0 !important;
            border-radius: 24px !important;
            padding: 24px 26px 22px !important;
          }

          .spay-overview-summary,
          .spay-overview-limit,
          .spay-overview-trends {
            margin: 18px 0 0 !important;
            border-radius: 22px !important;
            padding: 20px !important;
          }

          .spay-shifts-page,
          .spay-calendar-page {
            width: calc(100% - 48px) !important;
            max-width: 920px !important;
            padding-bottom: 92px !important;
          }

          .spay-settings-page {
            width: calc(100% - 48px) !important;
            max-width: 760px !important;
            padding-bottom: 92px !important;
          }

          .spay-live-banner {
            width: calc(100% - 48px) !important;
            max-width: 680px !important;
            box-sizing: border-box;
            margin-top: 18px !important;
          }

          .spay-tabbar {
            width: min(430px, calc(100% - 48px));
            margin: 0 auto 16px;
            bottom: 16px !important;
            border: 0.5px solid var(--sp-line) !important;
            border-radius: 20px;
            overflow: hidden;
            box-shadow: 0 10px 28px rgba(0,0,0,0.10);
            padding: 9px 6px !important;
            z-index: 10;
          }
        }

        .spay-sidenav { display: none; }
        .spay-cal-chips { display: none; }
        .spay-shifts-month, .spay-settings-tip { display: none; }
        @keyframes spayPop { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        /* Pohyb – sjednocené křivky a délky */
        @keyframes spaySheetIn { from { transform: translateY(28px); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes spayFade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes spayToastIn { from { transform: translate(-50%, 14px) scale(.98); opacity: 0 } to { transform: translate(-50%, 0); opacity: 1 } }
        @keyframes spayGrow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
        @keyframes spayRise { from { transform: scaleY(0) } to { transform: scaleY(1) } }
        .spay-sheet-backdrop { animation: spayFade .2s ease-out both; }
        .spay-sheet { animation: spaySheetIn .28s cubic-bezier(.2,.8,.2,1) both; max-height: 90vh; max-height: 90dvh; }
        .spay-toast { animation: spayToastIn .3s cubic-bezier(.2,.8,.2,1) both; }
        .spay-bar-fill { transform-origin: left center; animation: spayGrow .7s cubic-bezier(.2,.8,.2,1) both; transition: width .6s cubic-bezier(.2,.8,.2,1), background-color .3s ease; }
        .spay-trend-bar { transform-origin: center bottom; animation: spayRise .6s cubic-bezier(.2,.8,.2,1) both; transition: height .5s cubic-bezier(.2,.8,.2,1), background-color .2s ease, filter .15s ease !important; }
        .spay-mascot-img { animation: spayPop .35s ease-out both; }
        @media (min-width: 1050px) { .spay-toast { bottom: 28px !important; } }
        .spay-row-chip-inline { display: none; }
        .spay-cal-buddy { display: none; }
        @media (min-width: 1050px) { .spay-goal-mobile { display: none !important; } }
        .spay-goal-card:hover { filter: brightness(0.985); }
        .spay-root input, .spay-root select, .spay-root textarea { min-width: 0; }
        @media (max-width: 480px) {
          .spay-row-chip { display: none !important; }
          .spay-row-chip-inline { display: flex; }
          .spay-trend-val:not(.on) { visibility: hidden; }
        }
        @media (max-width: 380px) {
          .spay-summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .spay-time-grid { grid-template-columns: minmax(0,1fr) minmax(0,1fr) !important; }
          .spay-time-grid > :last-child { grid-column: 1 / -1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .spay-root *, .spay-root *::before, .spay-root *::after, .spay-toast { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
        }
        .spay-sidenav-logout:hover { background: var(--sp-blue-soft) !important; color: var(--sp-ink) !important; }
        /* Jednotné stavy ovládacích prvků */
        .spay-root button, .spay-root a, .spay-root select { transition: background-color .15s ease, color .15s ease, box-shadow .15s ease, transform .1s ease, opacity .15s ease; }
        .spay-root button:not(:disabled):active { transform: scale(0.98); }
        .spay-root button:focus-visible, .spay-root a:focus-visible, .spay-root select:focus-visible, .spay-root input:focus-visible, .spay-root textarea:focus-visible, .spay-root [role="button"]:focus-visible { outline: 2px solid var(--sp-focus); outline-offset: 2px; }
        .spay-root button:disabled { cursor: not-allowed; }
        .spay-link-btn:hover { filter: brightness(0.96); }
        .spay-trend-bar:hover { filter: brightness(0.93); }
        .spay-trend-chart { background-image: linear-gradient(to top, var(--sp-line) 1px, transparent 1px); background-size: 100% 100%; background-repeat: no-repeat; background-position: 0 calc(100% - 20px); }
        .spay-overview-limit .spay-limit-row:first-of-type { border-top: none !important; padding-top: 0 !important; }

        @media (min-width: 1050px) {
          .spay-avatar-btn { display: none !important; }
          .spay-root { padding-left: 264px; }
          .spay-tabbar { display: none !important; }
          .spay-sidenav {
            display: flex; flex-direction: column;
            position: fixed; left: 0; top: 0; bottom: 0; width: 240px;
            box-sizing: border-box; padding: 26px 16px 18px;
            background: var(--sp-card); border-right: 1px solid var(--sp-line);
            overflow-y: auto; z-index: 20;
          }
          .spay-live-banner { max-width: 1180px !important; width: calc(100% - 56px) !important; }

          .spay-overview, .spay-shifts-page, .spay-calendar-page, .spay-settings-page {
            width: calc(100% - 56px) !important;
            max-width: 1240px !important;
            margin: 0 auto !important;
            padding-bottom: 48px !important;
          }

          .spay-overview {
            display: grid !important;
            grid-template-columns: minmax(0, 1.05fr) minmax(0, 1.25fr) minmax(0, 0.95fr);
            grid-template-areas:
              "header header header"
              "forecast forecast mascot"
              "summary trends upcoming"
              "summary trends limit";
            grid-template-rows: auto auto min-content 1fr;
            gap: 20px;
            align-items: start;
          }
          .spay-overview.has-pending {
            grid-template-areas:
              "header header header"
              "pending pending pending"
              "fixfuture fixfuture fixfuture"
              "forecast forecast mascot"
              "summary trends upcoming"
              "summary trends limit";
            grid-template-rows: auto auto auto auto min-content 1fr;
          }
          .spay-overview-pending { grid-area: pending; }
          .spay-overview-fixfuture { grid-area: fixfuture; }
          .spay-overview > * { margin: 0 !important; }
          .spay-overview-header { grid-area: header; margin-top: 26px !important; }
          .spay-overview-header > div:first-child > p:first-child { font-size: 44px !important; }
          .spay-overview-forecast { grid-area: forecast; padding: 26px 30px 24px !important; align-self: stretch; }
          .spay-overview-forecast .spay-forecast-value { font-size: 44px !important; }
          .spay-overview-mascot { grid-area: mascot; align-self: stretch; display: flex; }
          .spay-overview-mascot .spay-mascot-card { margin: 0 !important; flex: 1; }
          .spay-overview-mascot .spay-mascot-img { width: 118px !important; height: 140px !important; }
          .spay-overview-summary { grid-area: summary; }
          .spay-overview-summary > div:nth-of-type(1) { grid-template-columns: repeat(2, 1fr) !important; }
          .spay-overview-limit { grid-area: limit; }
          .spay-overview-trends { grid-area: trends; }
          .spay-overview-upcoming { grid-area: upcoming; }

          .spay-shifts-page {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) 340px;
            grid-template-areas: "top side" "list side";
            column-gap: 24px;
            align-items: start;
          }
          .spay-shifts-top { grid-area: top; margin-top: 14px; }
          .spay-shifts-side { grid-area: side; margin-top: 26px; position: sticky; top: 20px; }
          .spay-shifts-side > * { margin-left: 0 !important; margin-right: 0 !important; width: 100% !important; box-sizing: border-box; }
          .spay-shifts-side .spay-mascot-card { margin-left: 0 !important; margin-right: 0 !important; }
          .spay-shifts-month { display: block; }
          .spay-shifts-list { grid-area: list; }

          .spay-calendar-page {
            display: grid !important;
            grid-template-columns: minmax(0, 1.65fr) minmax(300px, 1fr);
            grid-template-areas: "head head" "grid day" "grid actions";
            grid-template-rows: auto auto 1fr;
            column-gap: 24px;
            align-items: start;
          }
          .spay-cal-head { grid-area: head; margin: 26px 0 0 !important; }
          .spay-cal-grid { grid-area: grid; margin: 18px 0 0 !important; padding: 18px 16px 16px !important; }
          /* Maskot „drží“ kalendář zespodu – jen na počítači */
          .spay-cal-grid { position: relative; z-index: 1; }
          .spay-calendar-page { padding-bottom: 410px !important; }
          .spay-cal-buddy { display: block !important; grid-area: grid; align-self: end; justify-self: start; width: min(640px, 88%); height: auto; margin-left: 5%; transform: translateY(calc(100% + 34px)); z-index: 2; filter: drop-shadow(0 6px 10px rgba(11,42,91,0.12)); pointer-events: none; user-select: none; animation: spayBuddyIn .6s .15s cubic-bezier(.2,.8,.2,1) both; }
          @keyframes spayBuddyIn { from { opacity: 0; transform: translateY(calc(100% + 10px)); } to { opacity: 1; transform: translateY(calc(100% + 34px)); } }
          .spay-cal-day { grid-area: day; margin: 18px 0 0 !important; }
          .spay-cal-day > div:last-child { margin-left: 0 !important; margin-right: 0 !important; }
          .spay-cal-day .spay-mascot-card { margin: 0 !important; }
          .spay-cal-actions { grid-area: actions; }
          .spay-cal-actions > div { margin: 16px 0 0 !important; }
          .spay-cal-cell { aspect-ratio: auto !important; height: 86px; align-items: stretch !important; justify-content: flex-start !important; gap: 4px; padding: 6px !important; text-align: left; }
          .spay-cal-cell > span { align-self: flex-start; }
          .spay-cal-dots { display: none !important; }
          .spay-cal-chips { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
          .spay-cal-chips span { font-size: 11px; font-weight: 700; border-radius: 6px; padding: 2px 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .spay-cal-chips em { font-style: normal; font-size: 11px; color: var(--sp-sub); }

          .spay-settings-page > p:first-child { margin-left: 0 !important; margin-top: 26px !important; }
          .spay-settings-grid {
            display: grid;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
            grid-template-areas: "a b" "c b";
            grid-template-rows: min-content 1fr;
            column-gap: 24px;
            align-items: start;
          }
          .spay-settings-a { grid-area: a; }
          .spay-settings-b { grid-area: b; }
          .spay-settings-c { grid-area: c; }
          .spay-settings-grid > div > div, .spay-settings-grid > div > button { margin-left: 0 !important; margin-right: 0 !important; width: 100% !important; box-sizing: border-box; }
          .spay-settings-grid > div > p { margin-left: 4px !important; }
          .spay-settings-tip { display: block; }
          .spay-settings-tip .spay-mascot-card { margin: 0 0 4px !important; }
        }
      `}</style>
      <TopBrandBar />
      <SideNav active={active} setActive={setActive} avatar={avatarId} userName={userName} live={!!liveShift} onAdd={() => { setNewShiftDate(null); setSheet("shift"); }} onStart={() => setSheet("start")} onLogout={() => supabase.auth.signOut()} goalSlot={goalCard} />
      {liveShift && <LiveShiftBanner shift={liveShift} employer={liveEmployer} shiftType={liveShiftType} onStop={stopLiveShift} />}
      <div style={{ flex: 1 }}>
        {loading ? (
          <div style={{ position: "fixed", inset: 0, zIndex: 40 }}><SplashScreen themeVars={themeVars} /></div>
        ) : (
          <>
            {active === "overview" && <OverviewScreen goalSlot={goalCard} onSetStatus={setShiftsStatus} onEditShift={(shift) => { setSelectedShift(shift); setSheet("editShift"); }} employers={employers} shiftTypes={shiftTypes} shifts={shifts} userName={userName} avatar={avatarId} onOpenSettings={() => setActive("settings")} />}
            {active === "shifts" && <ShiftsScreen notify={notify} employers={employers} shiftTypes={shiftTypes} shifts={shifts} onAdd={() => { setNewShiftDate(null); setSheet("shift"); }} onStart={() => setSheet("start")} onEdit={(shift) => { setSelectedShift(shift); setSheet("editShift"); }} refresh={refresh} onOpenSettings={() => setActive("settings")} />}
            {active === "calendar" && <CalendarScreen employers={employers} shiftTypes={shiftTypes} shifts={shifts} userName={userName} onEdit={(shift) => { setSelectedShift(shift); setSheet("editShift"); }} onAddShift={(date) => { setNewShiftDate(date); setSheet("shift"); }} onImportShifts={(key) => { setImportMonthKey(key); setSheet("importShifts"); }} onOpenSettings={() => setActive("settings")} />}
            {active === "settings" && <SettingsScreen employers={employers} shiftTypes={shiftTypes} onAddShiftType={() => { setSelectedShiftType(null); setSheet("shiftType"); }} onEditShiftType={(shiftType) => { setSelectedShiftType(shiftType); setSheet("shiftType"); }} onAddEmployer={() => { setSelectedEmployer(null); setSheet("employer"); }} onEditEmployer={(employer) => { setSelectedEmployer(employer); setSheet("employer"); }} onLogout={() => supabase.auth.signOut()} refresh={refresh} session={session} onProfileUpdated={(user) => setSession((prev) => prev ? { ...prev, user } : prev)} darkMode={darkMode} onToggleDarkMode={() => setDarkMode((value) => !value)} />}
          </>
        )}
      </div>
      <TabBar active={active} setActive={setActive} avatar={avatarId} onAdd={() => { setNewShiftDate(null); setSheet("shift"); }} />
      {sheet === "shift" && <AddShiftSheet userId={userId} employers={employers} shiftTypes={shiftTypes} shifts={shifts} initialDate={newShiftDate} onClose={() => { setSheet(null); setNewShiftDate(null); }} onSaved={afterShiftSaved} />}
      {sheet === "editShift" && selectedShift && <EditShiftSheet shift={selectedShift} userId={userId} employers={employers} shiftTypes={shiftTypes} onClose={() => { setSheet(null); setSelectedShift(null); }} onSaved={afterShiftSaved} />}
      {sheet === "start" && <StartShiftSheet userId={userId} employers={employers} shiftTypes={shiftTypes} onClose={() => setSheet(null)} onSaved={refresh} />}
      {sheet === "employer" && <AddEmployerSheet userId={userId} employer={selectedEmployer} onClose={() => { setSheet(null); setSelectedEmployer(null); }} onSaved={refresh} />}
      {sheet === "shiftType" && <AddShiftTypeSheet userId={userId} shiftType={selectedShiftType} onClose={() => { setSheet(null); setSelectedShiftType(null); }} onSaved={refresh} />}
      {sheet === "importShifts" && <ImportShiftsSheet userId={userId} employers={employers} shiftTypes={shiftTypes} shifts={shifts} initialMonthKey={importMonthKey} onClose={() => setSheet(null)} onSaved={refresh} />}
      {sheet === "goal" && <GoalSheet goal={savingGoal} onClose={() => setSheet(null)} onSave={saveGoal} />}
      <Toast toast={toast} />
    </div>
  );
}
