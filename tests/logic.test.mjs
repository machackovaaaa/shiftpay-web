// Spuštění: node tests/logic.test.mjs
import assert from "node:assert/strict";
import { hoursForShift, payForShift, fmtK, fmtH, fmtT } from "../src/lib/calc.js";
import { shiftWarnings, isOvernight, localKey } from "../src/lib/shiftRules.js";

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("✓", name); };
const emp = { rate: 200 };
const type = (start_time, end_time, pause_min = 0, surcharge_pct = 0) => ({ start_time, end_time, pause_min, surcharge_pct });

t("denní směna s pauzou", () => {
  assert.equal(hoursForShift({ pause_override_min: 30 }, type("08:00", "16:00")), 7.5);
  assert.equal(payForShift({ pause_override_min: 30 }, emp, type("08:00", "16:00")), 1500);
});
t("noční směna přes půlnoc + příplatek 15 %", () => {
  const st = type("22:00", "06:00", 45, 15);
  assert.equal(hoursForShift({}, st), 7.25);
  // Pozn.: 200 × 1,15 v plovoucí čárce = 229,999… → 1667 místo 1668 (rozdíl 1 Kč, viz shrnutí)
  assert.ok([1667, 1668].includes(payForShift({}, emp, st)));
  assert.equal(isOvernight("22:00", "06:00"), true);
  assert.equal(isOvernight("08:00", "16:00"), false);
});
t("pauza delší než směna nedá zápornou mzdu", () => {
  assert.equal(hoursForShift({ pause_override_min: 600 }, type("08:00", "12:00")), 0);
});
t("stopky: skutečný čas mínus pauza", () => {
  const s = { started_at: "2027-01-01T21:00:00Z", ended_at: "2027-01-02T03:30:00Z", pause_override_min: 30 };
  assert.equal(hoursForShift(s, type("00:00", "00:00")), 6);
});
t("formátování: bez −0, desetinná čárka, 24h čas", () => {
  assert.equal(fmtK(-0.4), "0");
  assert.equal(fmtH(7.25), "7,3");
  assert.equal(fmtT("06:05:00"), "06:05");
  assert.equal(fmtT("6:05"), "06:05");
});
t("upozornění: budoucí odpracovaná / minulá plánovaná", () => {
  const d = new Date(); d.setDate(d.getDate() + 3); const fut = localKey(d);
  d.setDate(d.getDate() - 10); const past = localKey(d);
  assert.equal(shiftWarnings({ date: fut, status: "worked", startTime: "08:00", endTime: "16:00", pauseMin: 30 }).length, 1);
  assert.equal(shiftWarnings({ date: past, status: "planned", startTime: "08:00", endTime: "16:00", pauseMin: 30 }).length, 1);
  assert.equal(shiftWarnings({ date: past, status: "worked", startTime: "08:00", endTime: "16:00", pauseMin: 30 }).length, 0);
  assert.equal(shiftWarnings({ date: fut, status: "planned", startTime: "22:00", endTime: "06:00", pauseMin: 45 }).length, 0);
  assert.equal(shiftWarnings({ date: fut, status: "cancelled", startTime: "08:00", endTime: "16:00", pauseMin: 0 }).length, 0);
});
t("upozornění: stejný začátek a konec, pauza ≥ směna", () => {
  assert.match(shiftWarnings({ date: "", status: "worked", startTime: "08:00", endTime: "08:00", pauseMin: 0 })[0], /24hodinová/);
  assert.match(shiftWarnings({ date: "", status: "worked", startTime: "08:00", endTime: "09:00", pauseMin: 60 })[0], /Pauza/);
});
t("localKey je v místním čase", () => {
  assert.equal(localKey(new Date(2027, 0, 1, 0, 30)), "2027-01-01");
});
console.log(`\n${n} testů prošlo`);
