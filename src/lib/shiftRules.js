// Čistá pravidla pro směny (bez Reactu) – kvůli testům sdílené s App.jsx
// Datum v místním čase (toISOString by kolem půlnoci vrátil předchozí den v UTC)
export function localKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Upozornění na neobvyklé kombinace – nic automaticky nepřepisuje.
export function shiftWarnings({ date, status, startTime, endTime, pauseMin }) {
  const out = [];
  const today = localKey();
  if (date && status === "worked" && date > today) out.push("Směna je v budoucnu, ale je označená jako odpracovaná. Je to správně?");
  if (date && status === "planned" && date < today) out.push("Datum už proběhlo a směna je pořád plánovaná. Nezapomeň ji označit jako odpracovanou nebo zrušenou.");
  const toMin = (t) => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const a = toMin(startTime), b = toMin(endTime);
  if (a != null && b != null) {
    const len = (b <= a ? b + 1440 : b) - a;
    if (a === b) out.push("Začátek a konec jsou stejné – počítá se to jako 24hodinová směna.");
    else if ((Number(pauseMin) || 0) >= len) out.push("Pauza je delší než celá směna – výdělek vyjde 0 Kč.");
  }
  return out;
}
export function isOvernight(startTime, endTime) {
  return !!startTime && !!endTime && endTime < startTime;
}
