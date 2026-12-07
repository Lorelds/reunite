-- The public may know a gift of thanks exists, not how much it is.
revoke select on bounties from anon, authenticated;
grant select (report_id, status) on bounties to anon, authenticated;
