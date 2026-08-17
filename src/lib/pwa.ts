// Guarded PWA registration. Only registers in production and outside preview/iframe contexts.
// Supports ?sw=off to unregister.
const SW_URL = "/sw.js";

function shouldSkip(): boolean {
  if (typeof window === "undefined") return true;
  if (!import.meta.env.PROD) return true;
  if (window.self !== window.top) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

async function unregisterMatching() {
  if (!("serviceWorker" in navigator)) return;
  const regs = await navigator.serviceWorker.getRegistrations();
  for (const r of regs) {
    if (r.active?.scriptURL.endsWith(SW_URL)) await r.unregister();
  }
}

export async function registerPWA() {
  if (shouldSkip()) {
    await unregisterMatching().catch(() => {});
    return;
  }
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register(SW_URL, { scope: "/" });
  } catch (err) {
    console.warn("[pwa] register failed", err);
  }
}
