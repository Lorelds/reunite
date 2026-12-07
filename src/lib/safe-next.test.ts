import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/laporan/baru?x=1")).toBe("/laporan/baru?x=1");
  });
  it("refuses other sites however they are spelled", () => {
    for (const v of ["https://example.com", "//example.com", "/\\example.com", "/\t/example.com", "/..//example.com", "", null]) {
      expect(safeNext(v)).toBe("/laporan-saya");
    }
  });
});
