-- A rate-limit window that has ended is of no further use, so its scrambled address code goes with the
-- next sweep. Waiting another day kept some of them longer than the two days the privacy page promises.
create or replace function public.sweep_expired() returns void
language sql security invoker set search_path = '' as $$
  delete from public.rooms where expires_at < now();
  delete from public.rate_limits where resets_at < now();
$$;
