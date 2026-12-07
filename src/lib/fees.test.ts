import { describe, expect, it } from "vitest";
import { computeFees, formatRupiah, MANUAL_REFUND_NOTE, refundAmount, refundSummary } from "@/lib/fees";

describe("computeFees", () => {
  it("charges nothing when no gift of thanks is offered", () => {
    expect(computeFees({ bountyIdr: 0 })).toEqual({ bountyIdr: 0, commissionIdr: 0, totalIdr: 0 });
  });

  it("adds the 10% commission to a 5.000.000 gift and nothing else", () => {
    expect(computeFees({ bountyIdr: 5_000_000 })).toEqual({ bountyIdr: 5_000_000, commissionIdr: 500_000, totalIdr: 5_500_000 });
  });

  it("rejects fractional or negative rupiah", () => {
    expect(() => computeFees({ bountyIdr: 100.5 })).toThrow(RangeError);
    expect(() => computeFees({ bountyIdr: -1 })).toThrow(RangeError);
  });
});

describe("formatRupiah", () => {
  it("uses Indonesian thousand separators", () => {
    expect(formatRupiah(5_650_000)).toBe("Rp 5.650.000");
  });
});

describe("refundAmount", () => {
  const paid = { bounty_idr: 5_000_000, commission_idr: 500_000, post_fee_idr: 150_000 };

  it("returns everything when moderation rejects the report", () => {
    expect(refundAmount(paid, "full")).toBe(5_650_000);
  });

  it("keeps the posting fee for a hoax takedown", () => {
    expect(refundAmount(paid, "bounty_and_commission")).toBe(5_500_000);
  });

  it("returns only the bounty when a case closes without a finder", () => {
    expect(refundAmount(paid, "bounty_only")).toBe(5_000_000);
    expect(refundAmount({ ...paid, bounty_idr: 0, commission_idr: 0 }, "bounty_only")).toBe(0);
  });
});

describe("refundSummary", () => {
  it("keeps money the gateway could not return apart from money that went back", () => {
    expect(
      refundSummary([
        { status: "refunded", refund_idr: 100, refund_reason: "Laporan ditolak" },
        { status: "refunded", refund_idr: 200, refund_reason: `Laporan ditolak (${MANUAL_REFUND_NOTE})` },
        { status: "paid", refund_idr: 0, refund_reason: null },
      ]),
    ).toEqual({ sent: 100, manual: 200 });
  });
});
