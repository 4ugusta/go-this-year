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
