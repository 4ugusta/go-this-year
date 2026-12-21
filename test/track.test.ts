import { describe, expect, it } from "vitest";
import { strip } from "../src/ui/track";

describe("analytics never carries the part after #", () => {
  it("strips fragments from every address, however deep", () => {
    const e = { event: "$pageview", properties: { $current_url: "https://gothisyear.com/#t=SECRETTRIP", nested: { list: ["https://gothisyear.com/#trip=abc", "plain #hashtag text"] }, $elements_chain: 'a:attr__href="https://gothisyear.com/#t=XYZ";text="Share"' } };
    const out = JSON.stringify(strip(e));
    expect(out).not.toContain("SECRETTRIP");
    expect(out).not.toContain("trip=abc");
    expect(out).not.toContain("XYZ");
    expect(out).toContain("plain #hashtag text");
  });
});
