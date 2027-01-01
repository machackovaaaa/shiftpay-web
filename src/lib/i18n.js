// Jednoduchá slovenská mutace: překládá hotové texty v DOM podle slovníku (cs → sk).
// Jazyk se přepíná přepínačem a pamatuje v prohlížeči; při změně se stránka znovu načte.
import SK from "./i18n-sk.json";

const KEY = "spay-lang";
export const LANG = (() => { try { return localStorage.getItem(KEY) === "sk" ? "sk" : "cs"; } catch { return "cs"; } })();
export const LOCALE = LANG === "sk" ? "sk-SK" : "cs-CZ";
export function setLang(lang) {
  try { localStorage.setItem(KEY, lang === "sk" ? "sk" : "cs"); } catch {}
  window.location.reload();
}

const norm = (t) => t.replace(/\s+/g, " ").trim();
// Jednopísmenné předložky a spojky nesmí zůstat na konci řádku
const nbsp = (t) => t.replace(/(^|[\s(„])([vVaAkKsSzZoOuUiI]) /g, "$1$2\u00a0");

const exact = new Map();
const templates = [];
for (const [cz, sk] of Object.entries(SK)) {
  const k = norm(cz);
  if (k.includes("{}")) {
    const re = new RegExp("^" + k.split("{}").map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)") + "$");
    templates.push([re, sk]);
  } else exact.set(k, sk);
}
templates.sort((a, b) => b[0].source.length - a[0].source.length);

export function translate(text) {
  if (LANG !== "sk" || !text) return text;
  const k = norm(text);
  if (!k || !/[A-Za-zÀ-ž]/.test(k)) return text;
  let out = exact.get(k);
  if (out == null) {
    for (const [re, sk] of templates) {
      const m = k.match(re);
      if (m) {
        let i = 1;
        out = sk.replace(/\{\}/g, () => { const g = m[i++] || ""; const gt = g.trim(); const tr = exact.get(gt) ?? translate(gt); return g.replace(gt, tr); });
        break;
      }
    }
  }
  if (out == null) return text;
  const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
  return lead + nbsp(out) + trail;
}

const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const done = new WeakMap();
function doText(node) {
  const v = node.nodeValue;
  if (done.get(node) === v) return;
  const p = node.parentNode;
  if (!p || p.nodeName === "SCRIPT" || p.nodeName === "STYLE" || p.closest?.("[data-no-i18n]")) return;
  const t = translate(v);
  if (t !== v) node.nodeValue = t;
  done.set(node, t);
}
function doEl(el) {
  if (el.nodeType !== 1 || el.closest?.("[data-no-i18n]")) return;
  for (const a of ATTRS) {
    const v = el.getAttribute?.(a);
    if (v) { const t = translate(v); if (t !== v) el.setAttribute(a, t); }
  }
}
function walk(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1) return;
  doEl(root);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = it.nextNode())) n.nodeType === 3 ? doText(n) : doEl(n);
}

export function startI18n() {
  if (LANG !== "sk" || typeof document === "undefined") return;
  document.documentElement.lang = "sk";
  const fixTitle = () => { const t = translate(document.title); if (t !== document.title) document.title = t; };
  walk(document.body); fixTitle();
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === "characterData") doText(m.target);
      else if (m.type === "attributes") doEl(m.target);
      else m.addedNodes.forEach(walk);
    }
    fixTitle();
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  new MutationObserver(fixTitle).observe(document.head, { subtree: true, childList: true, characterData: true });
}
