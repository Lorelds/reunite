// Where to go after signing in. Only a path on this site: browsers read "/\host" and
// "//host" as another site, so the value is resolved and its origin compared.
export function safeNext(value: unknown, fallback = "/laporan-saya") {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  const url = new URL(value, "http://reunite.invalid");
  if (url.origin !== "http://reunite.invalid" || url.pathname.startsWith("//")) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
