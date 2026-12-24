begin;
select plan(28);

-- 1. Closed to the browser's roles
select ok((select relrowsecurity from pg_class where oid = format('public.%I', t)::regclass), t || ' has RLS on')
  from unnest(array['trials', 'rooms', 'rate_limits']) t;
select policies_are('public', 'rooms', array[]::name[], 'rooms has no policies');
select policies_are('public', 'trials', array[]::name[], 'trials has no policies');
select policies_are('public', 'rate_limits', array[]::name[], 'rate_limits has no policies');
select table_privs_are('public', 'rooms', 'anon', array[]::text[], 'anon has no rights on rooms');
select table_privs_are('public', 'rooms', 'authenticated', array[]::text[], 'authenticated has no rights on rooms');
select table_privs_are('public', 'trials', 'anon', array[]::text[], 'anon has no rights on trials');
select table_privs_are('public', 'rate_limits', 'anon', array[]::text[], 'anon has no rights on rate_limits');
select function_privs_are('public', 'sweep_expired', array[]::text[], 'anon', array[]::text[], 'anon cannot sweep');
select function_privs_are('public', 'hit_rate_limit', array['text', 'integer', 'integer'], 'anon', array[]::text[], 'anon cannot touch the limits');

set local role anon;
select throws_ok('select * from public.rooms', '42501', null, 'anon cannot read rooms');
select throws_ok('select * from public.trials', '42501', null, 'anon cannot read trials');
select throws_ok('select public.sweep_expired()', '42501', null, 'anon cannot call sweep_expired');
reset role;

-- 2. Only the first of two writers wins
set local role service_role;
insert into public.rooms (id, state) values (repeat('a', 32), '{"phase":"waiting"}');
select results_eq(
  $$ with w as (update public.rooms set version = 1 where id = repeat('a', 32) and version = 0 returning 1)
     select count(*) from w $$,
  array[1::bigint], 'the first writer wins');
select results_eq(
  $$ with w as (update public.rooms set version = 1 where id = repeat('a', 32) and version = 0 returning 1)
     select count(*) from w $$,
  array[0::bigint], 'a stale version writes nothing');
reset role;

-- 3. The bell. realtime.send only warns when today's partition is missing, so skip instead of failing.
select case when to_regclass('realtime.messages_' || to_char(now(), 'YYYY_MM_DD')) is null
  then skip('no realtime partition for today, connect one client first', 1)
  else is(
    (select count(*) from realtime.messages m join public.rooms r on m.topic = 'room:' || r.topic::text
      where r.id = repeat('a', 32) and m.event = 'changed' and not m.private and m.payload ->> 'version' = '1'),
    1::bigint, 'one public bell with the new version')
end;

-- 4. Rate limit
select ok(public.hit_rate_limit('k', 2, 60), 'hit 1 of 2 is allowed');
select ok(public.hit_rate_limit('k', 2, 60), 'hit 2 of 2 is allowed');
select ok(not public.hit_rate_limit('k', 2, 60), 'hit 3 of 2 is refused');
update public.rate_limits set resets_at = now() - interval '1 second' where key = 'k';
select ok(public.hit_rate_limit('k', 2, 60), 'a new window starts again');

-- 5. Answers: one row per round and position, only valid values
insert into public.trials (session, delete_hash, round, position, stimulus, fairness, guess, confidence, ms, data_version)
  values ('00000000-0000-4000-8000-000000000001', repeat('b', 64), 1, 1, 's', 4, 'small', 2, 3000, 'v');
select throws_ok(
  $$ insert into public.trials (session, delete_hash, round, position, stimulus, fairness, guess, confidence, ms, data_version)
     values ('00000000-0000-4000-8000-000000000001', repeat('b', 64), 1, 1, 's', 4, 'small', 2, 3000, 'v') $$,
  '23505', null, 'the same answer cannot be sent twice');
select throws_ok(
  $$ insert into public.trials (session, delete_hash, round, position, stimulus, fairness, guess, confidence, ms, data_version)
     values ('00000000-0000-4000-8000-000000000001', repeat('b', 64), 1, 2, 's', 8, 'small', 2, 3000, 'v') $$,
  '23514', null, 'fairness stops at 7');
select is(public.trial_session_count('v'), 1::bigint, 'one session counted');

-- 6. Sweep
update public.rooms set expires_at = now() - interval '1 minute' where id = repeat('a', 32);
update public.rate_limits set resets_at = now() - interval '1 second' where key = 'k';
select lives_ok('select public.sweep_expired()', 'the sweep runs');
select is_empty('select 1 from public.rooms where id = repeat(''a'', 32)', 'expired rooms are gone');
select is_empty('select 1 from public.rate_limits where key = ''k''', 'address codes go as soon as their window has ended');

select * from finish();
rollback;
