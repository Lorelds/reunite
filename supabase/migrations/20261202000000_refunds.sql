-- R-22: money paid for a report goes back when the report is rejected or withdrawn.
alter type payment_status add value if not exists 'refunded';

alter table payments add column refund_idr bigint not null default 0 check (refund_idr >= 0);
alter table payments add column refunded_at timestamptz;
alter table payments add column refund_reason text;
alter table payments add constraint refund_not_more_than_paid check (refund_idr <= total_idr);
