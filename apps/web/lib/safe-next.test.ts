import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/invite/abc?x=1#top")).toBe("/invite/abc?x=1#top");
    expect(safeNext(["/settings"])).toBe("/settings");
  });

  it("rejects anything that could leave the site", () => {
    for (const value of [undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/\n/evil.example", "\\\\evil.example", "javascript:alert(1)"]) {
      expect(safeNext(value), JSON.stringify(value)).toBe("/");
    }
  });
});
