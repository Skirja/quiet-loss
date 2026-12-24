create table public.trials (
  session uuid not null,
  delete_hash text not null check (delete_hash ~ '^[a-f0-9]{64}$'),
  round smallint not null check (round between 1 and 20),
  position smallint not null check (position between 1 and 5),
  stimulus text not null check (length(stimulus) between 1 and 40),
  fairness smallint not null check (fairness between 1 and 7),
  guess text not null check (guess in ('strong', 'small')),
  confidence smallint not null check (confidence between 1 and 3),
  ms integer not null check (ms between 0 and 3600000),
  data_version text not null,
  day date not null default current_date,
  primary key (session, round, position)
);

create table public.rooms (
  id text primary key check (id ~ '^[a-f0-9]{32}$'),
  topic uuid not null unique default gen_random_uuid(),
  version integer not null default 0,
  state jsonb not null,
  expires_at timestamptz not null default now() + interval '2 hours'
);
create index rooms_expires_at_idx on public.rooms (expires_at);

create table public.rate_limits (
  key text primary key,
  count integer not null,
  resets_at timestamptz not null
);

alter table public.trials enable row level security;
alter table public.rooms enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.trials, public.rooms, public.rate_limits from anon, authenticated;
grant select, insert, update, delete on public.trials, public.rooms, public.rate_limits to service_role;

create function public.notify_room() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(
    jsonb_build_object('version', new.version), 'changed', 'room:' || new.topic::text, false
  );
  return new;
end;
$$;

create trigger rooms_changed after update of version on public.rooms
  for each row when (old.version is distinct from new.version)
  execute function public.notify_room();

create function public.hit_rate_limit(p_key text, p_limit integer, p_seconds integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.rate_limits as r (key, count, resets_at)
  values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    count = case when r.resets_at <= now() then 1 else r.count + 1 end,
    resets_at = case when r.resets_at <= now() then excluded.resets_at else r.resets_at end
  returning r.count into v_count;
  return v_count <= p_limit;
end;
$$;

create function public.sweep_expired() returns void
language sql security invoker set search_path = '' as $$
  delete from public.rooms where expires_at < now();
  delete from public.rate_limits where resets_at < now() - interval '1 day';
$$;

create function public.trial_session_count(p_version text) returns bigint
language sql stable security invoker set search_path = '' as $$
  select count(distinct session) from public.trials where round = 1 and data_version = p_version;
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer), public.sweep_expired(),
  public.trial_session_count(text) to service_role;
