// Na veřejných stránkách (úvod, přihlášení) se náhodně střídá kluk a holka.
// Volba platí po dobu návštěvy, aby se postavička neměnila při každém kliknutí.
let prefix = null;
export function visitorPrefix() {
  if (prefix !== null) return prefix;
  try {
    const saved = sessionStorage.getItem("spay-mascot");
    if (saved === "h_" || saved === "") return (prefix = saved);
  } catch {}
  prefix = Math.random() < 0.5 ? "h_" : "";
  try { sessionStorage.setItem("spay-mascot", prefix); } catch {}
  return prefix;
}
