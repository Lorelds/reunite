import { PRICING } from "@/config/pricing";

export type FeeInput = {
  bountyIdr: number;
  commissionRate?: number;
};

export type FeeBreakdown = {
  bountyIdr: number;
  commissionIdr: number;
  totalIdr: number;
};

function assertRupiah(name: string, value: number) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative whole number of rupiah, got ${value}`);
  }
}

// Filing a report is free. A reporter who offers a gift of thanks (tanda kasih) pays it
// plus the platform commission; the finder later receives the full gift.
export function computeFees({ bountyIdr, commissionRate = PRICING.COMMISSION_RATE }: FeeInput): FeeBreakdown {
  assertRupiah("bountyIdr", bountyIdr);
  if (!(commissionRate >= 0 && commissionRate < 1)) {
    throw new RangeError(`commissionRate must be in [0, 1), got ${commissionRate}`);
  }
  const commissionIdr = Math.round(bountyIdr * commissionRate);
  return { bountyIdr, commissionIdr, totalIdr: bountyIdr + commissionIdr };
}

export function formatRupiah(value: number) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

// What goes back to the payer, by why the report ended:
// - "full": rejected by moderation, the service was never delivered.
// - "bounty_and_commission": taken down as a hoax; a posting fee paid before reports were free is kept.
// - "bounty_only": withdrawn or closed with no finder to pay; the commission was earned.
// post_fee_idr is only above zero on payments made before reports became free.
export type RefundPolicy = "full" | "bounty_and_commission" | "bounty_only";

export function refundAmount(
  paid: { bounty_idr: number; commission_idr: number; post_fee_idr: number },
  policy: RefundPolicy,
) {
  const commission = policy === "bounty_only" ? 0 : paid.commission_idr;
  const postFee = policy === "full" ? paid.post_fee_idr : 0;
  return paid.bounty_idr + commission + postFee;
}

// Written into refund_reason when the gateway cannot send the money back itself.
export const MANUAL_REFUND_NOTE = "perlu diproses manual di dashboard Midtrans";

// Refunded money, split into what has gone back and what someone still has to transfer.
export function refundSummary(payments: { status: string; refund_idr: number; refund_reason: string | null }[]) {
  let sent = 0;
  let manual = 0;
  for (const p of payments) {
    if (p.status !== "refunded") continue;
    if (p.refund_reason?.includes(MANUAL_REFUND_NOTE)) manual += p.refund_idr;
    else sent += p.refund_idr;
  }
  return { sent, manual };
}
