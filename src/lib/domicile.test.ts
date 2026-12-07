import { describe, expect, it } from "vitest";
import { DOMICILE, directoryCity, domicileOf } from "@/lib/domicile";

describe("DOMICILE", () => {
  it("accepts a listed city and refuses anything else", () => {
    expect(DOMICILE.parse("Surabaya")).toBe("Surabaya");
    expect(DOMICILE.safeParse("Atlantis").success).toBe(false);
    expect(DOMICILE.safeParse("").success).toBe(false);
  });
});

describe("domicileOf", () => {
  it("reads a valid domicile from the profile and ignores missing or invalid ones", () => {
    expect(domicileOf({ user_metadata: { domicile: "Malang" } })).toBe("Malang");
    expect(domicileOf({ user_metadata: {} })).toBeNull();
    expect(domicileOf({ user_metadata: { domicile: "Mars" } })).toBeNull();
    expect(domicileOf(null)).toBeNull();
  });
});

describe("directoryCity", () => {
  it("opens on the user's city when no city was chosen", () => {
    expect(directoryCity(undefined, "Surabaya")).toBe("Surabaya");
    expect(directoryCity(undefined, null)).toBeUndefined();
  });

  it("respects an explicit choice, including all locations", () => {
    expect(directoryCity("Malang", "Surabaya")).toBe("Malang");
    expect(directoryCity("semua", "Surabaya")).toBeUndefined();
    expect(directoryCity("", "Surabaya")).toBeUndefined();
  });
});
