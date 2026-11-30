import { describe, expect, it } from "vitest";
import { normalizePhone } from "@/lib/phone";

describe("normalizePhone", () => {
  it("maps every common spelling to the same value", () => {
    for (const v of ["0812 3456 7890", "+62 812-3456-7890", "6281234567890", "081234567890"]) {
      expect(normalizePhone(v)).toBe("6281234567890");
    }
  });
});
