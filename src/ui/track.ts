/**
 * Product analytics with PostHog, loaded after the page has drawn so it never slows the globe.
 * Cookieless: nothing is written to cookies or storage, visitors are counted with a daily server side hash.
 * Session replays mask every input. Events queue until the library arrives.
 */
type Props = Record<string, string | number | boolean | null | undefined>;
const KEY = "phc_xjfFgbjeTysXyepSi24E3uBJhkYgHqxqhkQe5GUDjziu";
const queue: [string, Props][] = [];
let started = false;
let ph: { capture: (e: string, p?: Props) => void } | null = null;
const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);

export function track(event: string, props: Props = {}) { if (local) return; if (ph) ph.capture(event, props); else queue.push([event, props]); }

export function startAnalytics() {
  if (started) return;
  if (local || navigator.webdriver) return;
  if (location.hash.startsWith("#t=")) { addEventListener("hashchange", startAnalytics, { once: true }); setTimeout(() => { if (!location.hash.startsWith("#t=")) startAnalytics(); }, 4000); return; }
  started = true;
  const go = () => import("posthog-js").then(({ default: posthog }) => {
    posthog.init(KEY, {
      api_host: "https://us.i.posthog.com", defaults: "2025-11-30", cookieless_mode: "always", person_profiles: "identified_only",
      capture_pageview: true, capture_pageleave: true, autocapture: true,
      session_recording: { maskAllInputs: true, maskTextSelector: "input,textarea,[data-private]" },
      // The part after # can hold a whole shared trip, and we promise it never reaches a server: drop it everywhere.
      before_send: e => { if (e?.properties) for (const k of Object.keys(e.properties)) { const v = e.properties[k]; if (typeof v === "string" && v.includes("#") && /url|href|referrer|pathname/i.test(k)) e.properties[k] = v.split("#")[0]; } return e; },
    });
    ph = posthog; queue.splice(0).forEach(([e, p]) => posthog.capture(e, p));
  });
  if ("requestIdleCallback" in window) requestIdleCallback(() => setTimeout(go, 1500), { timeout: 5000 }); else setTimeout(go, 3000);
}
