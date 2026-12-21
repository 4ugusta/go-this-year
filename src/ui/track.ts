/**
 * Product analytics with PostHog, loaded after the page has drawn so it never slows the globe.
 * No cookies: memory only persistence writes nothing to the device; each visit gets a random id that dies with the tab.
 * (PostHog's cookieless_mode cannot record sessions, so it is not used.)
 * Session replays mask every input. Events queue until the library arrives.
 */
type Props = Record<string, string | number | boolean | null | undefined>;
const KEY = "phc_xjfFgbjeTysXyepSi24E3uBJhkYgHqxqhkQe5GUDjziu";
const queue: [string, Props][] = [];
let started = false;
/** Every web address anywhere in an event loses its # part: a shared trip lives there and must never reach a server. */
export function strip<T>(v: T, depth = 0): T {
  if (typeof v === "string") return (/^https?:\/\/[^\s]*#/.test(v) ? v.split("#")[0] : v.replace(/(https?:\/\/[^\s"']*?)#[^\s"';]*/g, "$1")) as T;
  if (depth > 12 || !v || typeof v !== "object") return v;
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = strip(v[i], depth + 1); return v; }
  for (const k of Object.keys(v)) (v as Record<string, unknown>)[k] = strip((v as Record<string, unknown>)[k], depth + 1);
  return v;
}
let ph: { capture: (e: string, p?: Props) => void } | null = null;
const local = typeof location === "undefined" || /^(localhost|127\.|\[::1\])/.test(location.hostname);

export function track(event: string, props: Props = {}) { if (local) return; if (ph) ph.capture(event, props); else queue.push([event, props]); }

export function startAnalytics() {
  if (started) return;
  if (local || navigator.webdriver) return;
  if (location.hash.startsWith("#t=")) { addEventListener("hashchange", startAnalytics, { once: true }); setTimeout(() => { if (!location.hash.startsWith("#t=")) startAnalytics(); }, 4000); return; }
  started = true;
  const go = () => import("posthog-js").then(({ default: posthog }) => {
    posthog.init(KEY, {
      api_host: "https://us.i.posthog.com", defaults: "2025-11-30", persistence: "memory", person_profiles: "identified_only",
      capture_pageview: true, capture_pageleave: true, autocapture: true,
      session_recording: { maskAllInputs: true, maskTextSelector: "input,textarea,[data-private]", blockSelector: ".ph-no-capture" },
      // The part after # can hold a whole shared trip, and we promise it never reaches a server: drop it everywhere.
      before_send: e => (e ? strip(e) : e),
    });
    ph = posthog; queue.splice(0).forEach(([e, p]) => posthog.capture(e, p));
  });
  if ("requestIdleCallback" in window) requestIdleCallback(() => setTimeout(go, 1500), { timeout: 5000 }); else setTimeout(go, 3000);
}
