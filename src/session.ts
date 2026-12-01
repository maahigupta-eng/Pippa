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
