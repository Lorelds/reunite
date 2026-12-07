// R-11 acceptance check: with the public anon key, contact_phone and ktp_path must be unreadable
// while the public columns still work. Reads NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
// from the environment, so the same script runs against local Supabase and the cloud project:
//   node --env-file=.env.local scripts/check-anon-privacy.mjs
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  process.exit(2);
}

async function select(columns) {
  const res = await fetch(`${url}/rest/v1/reports?select=${columns}&limit=5`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  return { status: res.status, body: await res.json() };
}

let failed = false;
for (const column of ["contact_phone", "ktp_path", "photo_private_path", "*"]) {
  const r = await select(column);
  const leaked = r.status === 200 && Array.isArray(r.body) && r.body.some((row) => row.contact_phone || row.ktp_path || row.photo_private_path);
  const ok = r.status !== 200 || !leaked;
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"}  select=${column}  -> HTTP ${r.status}${leaked ? " (private data returned)" : ""}`);
}

// 20261210000000: that a gift exists is public, its amount is not.
const gift = await fetch(`${url}/rest/v1/bounties?select=amount_idr&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
const giftOk = gift.status !== 200;
if (!giftOk) failed = true;
console.log(`${giftOk ? "PASS" : "FAIL"}  gift amount hidden  -> HTTP ${gift.status}`);

// 20261211000000: nobody but the server learns which account filed a report.
const owner = await select("reporter_id");
const ownerOk = owner.status !== 200;
if (!ownerOk) failed = true;
console.log(`${ownerOk ? "PASS" : "FAIL"}  reporter account hidden  -> HTTP ${owner.status}`);

const pub = await select("case_code,full_name,city,lat,lng");
const pubOk = pub.status === 200 && Array.isArray(pub.body);
if (!pubOk) failed = true;
console.log(`${pubOk ? "PASS" : "FAIL"}  public columns still readable -> HTTP ${pub.status}, ${Array.isArray(pub.body) ? pub.body.length : 0} rows`);

process.exit(failed ? 1 : 0);
