import { describe, expect, it } from "vitest";
import { IDEAS, TREND } from "../src/ui/Home";
import { POSTCARD } from "../src/ui/art";

describe("trending trips", () => {
  it("every country list names known ideas, each with a postcard, and has a spare", () => {
    for (const [cc, ids] of Object.entries(TREND)) {
      expect(ids.length, cc).toBeGreaterThanOrEqual(4);
      for (const id of ids) { expect(IDEAS.some(x => x.id === id), `${cc}:${id}`).toBe(true); expect(POSTCARD[id], id).toBeTypeOf("function"); }
    }
  });
  it("every idea gives one night count per place plus the start", () => {
    for (const x of IDEAS) expect(x.n.length, x.id).toBe(x.s.length + 1);
  });
  it("the default three are the first three ideas", () => { expect(IDEAS.slice(0, 3).map(x => x.id)).toEqual(["japan", "europe", "india"]); });
});

import { execFileSync } from "node:child_process";
describe("translations", () => {
  it("every language file has every sentence with the same placeholders", () => {
    execFileSync("node", ["scripts/i18n-keys.mjs"]);
    expect(() => execFileSync("node", ["scripts/i18n-keys.mjs", "--check"])).not.toThrow();
  });
});
import { pick } from "../src/i18n";
describe("default language", () => {
  it("follows the country, prefers the browser when the country speaks it", () => {
    expect(pick("en-IN", ["en-IN"])).toBe("en");
    expect(pick("ar-AE", ["en-US"])).toBe("ar");
    expect(pick("de-CH", ["fr-CH", "de"])).toBe("de");
    expect(pick("nl-BE", ["fr-BE"], "BE")).toBe("fr");
    expect(pick("nl-BE", ["fr"], "BE")).toBe("nl");
    expect(pick("en-IN", ["hi-IN", "en"], "IN")).toBe("hi");
    expect(pick("sv-SE", ["sv", "de"])).toBe("de");
    expect(pick("sv-SE", ["sv"])).toBe("en");
  });
});
