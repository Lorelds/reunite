import { createHash, timingSafeEqual } from "node:crypto";

// Midtrans Snap (sandbox or production). Pure helpers live here so they can be unit
// tested; the calls that need the server key are made from payments.ts.

export function midtransBase(isProduction: boolean) {
  return {
    snap: isProduction ? "https://app.midtrans.com/snap/v1" : "https://app.sandbox.midtrans.com/snap/v1",
    api: isProduction ? "https://api.midtrans.com/v2" : "https://api.sandbox.midtrans.com/v2",
  };
}

export function basicAuth(serverKey: string) {
  return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}

export type MidtransNotification = {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  fraud_status?: string;
};

// signature_key = SHA512(order_id + status_code + gross_amount + key), using the strings
// exactly as sent (gross_amount arrives as "150000.00"). The key is the signature secret key
// on accounts that have one, otherwise the server key.
export function verifyMidtransSignature(n: MidtransNotification, signingKey: string) {
  const expected = createHash("sha512").update(n.order_id + n.status_code + n.gross_amount + signingKey).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(n.signature_key ?? ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

// Our two outcomes; "pending" and unknown statuses change nothing.
export function midtransOutcome(n: Pick<MidtransNotification, "transaction_status" | "fraud_status">): "paid" | "failed" | null {
  switch (n.transaction_status) {
    case "settlement":
      return "paid";
    case "capture":
      return n.fraud_status === "accept" || n.fraud_status === undefined ? "paid" : null;
    case "deny":
    case "cancel":
    case "expire":
    case "failure":
      return "failed";
    default:
      return null;
  }
}

export function snapItems(p: { bounty_idr: number; commission_idr: number; post_fee_idr: number }) {
  const items = [
    { id: "post-fee", name: "Biaya posting laporan", price: p.post_fee_idr, quantity: 1 },
    { id: "bounty", name: "Tanda kasih (ditahan)", price: p.bounty_idr, quantity: 1 },
    { id: "commission", name: "Komisi platform 10%", price: p.commission_idr, quantity: 1 },
  ];
  return items.filter((i) => i.price > 0);
}
