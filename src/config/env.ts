import { z } from "zod";

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
});

const serverSchema = publicSchema
  .extend({
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
    APP_URL: z.string().url(),
    ADMIN_EMAILS: z.string().default(""),
    PAYMENT_PROVIDER: z.enum(["SIMULATOR", "MIDTRANS"]).default("SIMULATOR"),
    PAYMENT_WEBHOOK_SECRET: z.string().min(16),
    // Midtrans dashboard > Settings > Access Keys. Sandbox keys start with "SB-Mid-server-".
    MIDTRANS_SERVER_KEY: z.string().min(10).optional(),
    // Accounts with named server keys sign notifications with a separate "signature secret key"
    // (Settings > Access Keys). Older accounts sign with the server key, so it is the fallback.
    MIDTRANS_SIGNATURE_KEY: z.string().min(10).optional(),
    MIDTRANS_IS_PRODUCTION: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
  })
  .refine((e) => e.PAYMENT_PROVIDER !== "MIDTRANS" || e.MIDTRANS_SERVER_KEY, {
    message: "PAYMENT_PROVIDER=MIDTRANS needs MIDTRANS_SERVER_KEY",
    path: ["MIDTRANS_SERVER_KEY"],
  });

export function publicEnv() {
  return publicSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}

export function serverEnv() {
  return serverSchema.parse(process.env);
}

export function isAdminEmail(email: string | undefined | null) {
  if (!email) return false;
  return serverEnv()
    .ADMIN_EMAILS.split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}
