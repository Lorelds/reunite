-- The account that filed a report is nobody else's business. The server reads it with the
-- service role, and so does everything a reporter sees about their own cases, so the
-- browser-side "own rows" policies that depended on this column are unused.
drop policy "reporters see their own reports" on reports;
drop policy "reporters see their own bounty" on bounties;
drop policy "reporters read sightings on their reports" on sightings;

revoke select (reporter_id) on reports from anon, authenticated;
