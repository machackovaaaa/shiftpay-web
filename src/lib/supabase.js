import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  console.warn("Chybí VITE_SUPABASE_URL nebo VITE_SUPABASE_ANON_KEY v .env souboru.");
}

// „Zůstat přihlášen/a“: když je vypnuto, relace se drží jen do zavření prohlížeče (sessionStorage).
const REMEMBER_KEY = "spay-remember";
const remember = () => { try { return localStorage.getItem(REMEMBER_KEY) !== "0"; } catch { return true; } };
export const setRemember = (on) => { try { localStorage.setItem(REMEMBER_KEY, on ? "1" : "0"); } catch {} };
const storage = {
  getItem: (k) => { try { return localStorage.getItem(k) ?? sessionStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => {
    try {
      if (remember()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
      else { sessionStorage.setItem(k, v); localStorage.removeItem(k); }
    } catch {}
  },
  removeItem: (k) => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch {} },
};

export const supabase = createClient(url, anonKey, {
  auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
