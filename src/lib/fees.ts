import { PRICING } from "@/config/pricing";

export type FeeInput = {
  bountyIdr: number;
  postFeePaid?: boolean;
  postFeeIdr?: number;
  commissionRate?: number;
};

export type FeeBreakdown = {
  bountyIdr: number;
  commissionIdr: number;
  postFeeIdr: number;
  postFeeDueIdr: number;
  totalIdr: number;
};

function assertRupiah(name: string, value: number) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative whole number of rupiah, got ${value}`);
  }
}

// The poster pays bounty + commission + posting fee; the finder later receives the full bounty.
// When the posting fee was already paid with the report, it is shown but not charged again.
export function computeFees({
  bountyIdr,
  postFeePaid = false,
  postFeeIdr = PRICING.POST_FEE_IDR,
  commissionRate = PRICING.COMMISSION_RATE,
}: FeeInput): FeeBreakdown {
  assertRupiah("bountyIdr", bountyIdr);
  assertRupiah("postFeeIdr", postFeeIdr);
  if (!(commissionRate >= 0 && commissionRate < 1)) {
    throw new RangeError(`commissionRate must be in [0, 1), got ${commissionRate}`);
  }

  const commissionIdr = Math.round(bountyIdr * commissionRate);
  const postFeeDueIdr = postFeePaid ? 0 : postFeeIdr;

  return {
    bountyIdr,
    commissionIdr,
    postFeeIdr,
    postFeeDueIdr,
    totalIdr: bountyIdr + commissionIdr + postFeeDueIdr,
  };
}

export function formatRupiah(value: number) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

// What goes back to the payer, by why the report ended:
// - "full": rejected by moderation, the service was never delivered.
// - "bounty_and_commission": taken down as a hoax; the posting fee covered the review.
// - "bounty_only": withdrawn or closed with no finder to pay; posting fee and commission were earned.
export type RefundPolicy = "full" | "bounty_and_commission" | "bounty_only";

export function refundAmount(
  paid: { bounty_idr: number; commission_idr: number; post_fee_idr: number },
  policy: RefundPolicy,
) {
  const commission = policy === "bounty_only" ? 0 : paid.commission_idr;
  const postFee = policy === "full" ? paid.post_fee_idr : 0;
  return paid.bounty_idr + commission + postFee;
}
