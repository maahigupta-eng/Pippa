// Account details other components need without prop drilling. Set once after /api/me.
export const session = { online: false, admin: false };

// Who is using Pippa, chosen on the start screen. Decides which screens they see.
const WHO_KEY = "pippa.who";
export function getWho(): string | null {
  try { return localStorage.getItem(WHO_KEY); } catch { return null; }
}
export function setWho(who: string) {
  try { localStorage.setItem(WHO_KEY, who); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event("pippa-who"));
}

/** The last result on a step, kept for this tab so Back returns to it. */
export function getLast<T>(key: string): T | null {
  try {
    const v = sessionStorage.getItem("pippa.last." + key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
export function setLast(key: string, v: unknown) {
  try {
    if (v == null) sessionStorage.removeItem("pippa.last." + key);
    else sessionStorage.setItem("pippa.last." + key, JSON.stringify(v));
  } catch {
    /* storage full or blocked */
  }
}
