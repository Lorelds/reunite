import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { midtransOutcome, snapItems, verifyMidtransSignature } from "@/lib/midtrans";

const KEY = "SB-Mid-server-test";
const sign = (order: string, code: string, gross: string) => createHash("sha512").update(order + code + gross + KEY).digest("hex");

describe("verifyMidtransSignature", () => {
  const n = { order_id: "8f1e…", status_code: "200", gross_amount: "150000.00", transaction_status: "settlement", signature_key: "" };

  it("accepts a notification signed with the server key", () => {
    expect(verifyMidtransSignature({ ...n, signature_key: sign(n.order_id, "200", "150000.00") }, KEY)).toBe(true);
  });

  it("rejects a changed amount or another key", () => {
    expect(verifyMidtransSignature({ ...n, gross_amount: "1.00", signature_key: sign(n.order_id, "200", "150000.00") }, KEY)).toBe(false);
    expect(verifyMidtransSignature({ ...n, signature_key: sign(n.order_id, "200", "150000.00") }, "other")).toBe(false);
    expect(verifyMidtransSignature({ ...n, signature_key: "" }, KEY)).toBe(false);
  });
});

describe("midtransOutcome", () => {
  it("maps Midtrans statuses to paid, failed or nothing", () => {
    expect(midtransOutcome({ transaction_status: "settlement" })).toBe("paid");
    expect(midtransOutcome({ transaction_status: "capture", fraud_status: "accept" })).toBe("paid");
    expect(midtransOutcome({ transaction_status: "capture", fraud_status: "challenge" })).toBeNull();
    expect(midtransOutcome({ transaction_status: "pending" })).toBeNull();
    for (const s of ["deny", "cancel", "expire", "failure"]) expect(midtransOutcome({ transaction_status: s })).toBe("failed");
  });
});

describe("snapItems", () => {
  it("lists only charged lines, summing to the total", () => {
    const items = snapItems({ bounty_idr: 5_000_000, commission_idr: 500_000, post_fee_idr: 0 });
    expect(items.map((i) => i.id)).toEqual(["bounty", "commission"]);
    expect(items.reduce((s, i) => s + i.price * i.quantity, 0)).toBe(5_500_000);
  });
});
