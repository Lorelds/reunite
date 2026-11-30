// One spelling per Indonesian mobile number, so 0812…, +62812… and 62812… match.
export function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}
