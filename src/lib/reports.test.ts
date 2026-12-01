import { describe, expect, it } from "vitest";
import { DIRECTORY_FILTERS } from "@/lib/directory-filters";

describe("DIRECTORY_FILTERS", () => {
  it("treats empty age boxes from the form as no limit", () => {
    const f = DIRECTORY_FILTERS.parse({ q: "", umin: "", umax: "", status: "semua", waktu: "semua", urut: "terbaru" });
    expect(f.umin).toBeUndefined();
    expect(f.umax).toBeUndefined();
  });

  it("keeps a typed age and drops one out of range", () => {
    expect(DIRECTORY_FILTERS.parse({ umin: "60" }).umin).toBe(60);
    expect(DIRECTORY_FILTERS.parse({ umax: "500" }).umax).toBeUndefined();
  });
});
