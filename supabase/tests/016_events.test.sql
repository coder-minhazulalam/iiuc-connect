-- =============================================================================
-- IIUC Connect — pgTAP tests: events and workshops (D-061)
--
-- What this proves:
--   * Only a section's own members (and admins) can see or join its events.
--   * Nothing is visible to its audience until an admin approves it.
--   * The link is for people going; the names are for the organiser and admins.
--   * Seats, the waiting list and the limits hold, and leaving a group frees the seat.
--   * Each notification reaches the right people.
--
-- Two people taking the last seat at once needs two connections: see
-- scripts/events-last-seat.mjs. Runs inside one transaction that is rolled back.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

create temp table _tap_out (seq serial primary key, line text not null);
grant all on _tap_out to public;
grant all on sequence _tap_out_seq_seq to public;
create temp table _ev (k text primary key, id uuid not null);
grant all on _ev to public;

insert into _tap_out (line) select extensions.plan(81);

-- Fixtures (fictional people)
--  1 admin, 2 second admin, 3 Esha 55 EF, 4 Emon 55 EM, 5 Dina 55 DF, 6 Older 45 EF,
--  7 Wait 55 (section waiting), 8 unverified, 9, 10 and 11 more of 55 EF, 12 a graduate with no batch
create function pg_temp.uid(n int) returns uuid language sql immutable as
  $$ select ('d1600000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.ev(p_k text) returns uuid language sql stable as $$ select id from _ev where k = p_k $$;
-- Person n creates an event and it is remembered as k.
create function pg_temp.make(n int, p_k text, p_audience public.audience_kind, p_seats int default null,
                             p_link text default null, p_in interval default '3 days')
returns void language plpgsql as $$
begin
  perform pg_temp.act(n);
  insert into _ev values (p_k, public.create_event(
    p_type => 'gathering', p_title => 'Event ' || p_k, p_description => 'A description that is long enough.',
    p_starts_at => now() + p_in, p_ends_at => now() + p_in + interval '2 hours',
    p_audience => p_audience, p_place => 'Central field', p_link => p_link, p_seats => p_seats));
end $$;
create function pg_temp.decide(n int, p_k text, p_yes boolean, p_note text default null) returns void language plpgsql as $$
begin
  perform pg_temp.act(n);
  perform public.decide_event(pg_temp.ev(p_k), p_yes, p_note);
end $$;
create function pg_temp.sees(n int, p_k text) returns boolean language plpgsql as $$
begin
  perform pg_temp.act(n);
  return exists (select 1 from public.events e where e.id = pg_temp.ev(p_k));
end $$;
create function pg_temp.link(n int, p_k text) returns text language plpgsql as $$
begin
  perform pg_temp.act(n);
  return (select l.url from public.event_links l where l.event_id = pg_temp.ev(p_k));
end $$;
create function pg_temp.joins(n int, p_k text) returns text language plpgsql as $$
begin
  perform pg_temp.act(n);
  return public.join_event(pg_temp.ev(p_k))::text;
end $$;
-- Read past row security: only called after "reset role".
create function pg_temp.told(p_kind public.notification_kind, p_k text) returns text language sql stable as $$
  select coalesce(string_agg(right(n.user_id::text, 2)::int::text, ',' order by n.user_id), '')
    from public.notifications n
   where n.kind = p_kind and n.link = '/events/' || pg_temp.ev(p_k)
     and n.user_id::text like 'd1600000-%' $$;
create function pg_temp.state(n int, p_k text) returns text language sql stable as $$
  select a.state::text from public.event_attendees a where a.event_id = pg_temp.ev(p_k) and a.user_id = pg_temp.uid(n) $$;

-- The organiser's change, as the person signed in.
create function pg_temp.change(n int, p_seats int, p_place text default 'Central field', p_in interval default '3 days') returns void language plpgsql as $$
begin
  perform pg_temp.act(n);
  perform public.update_event(pg_temp.ev('sec'), now() + p_in, now() + p_in + interval '2 hours', p_place, 'https://meet.example.com/sec', p_seats);
end $$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select pg_temp.uid(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'events' || n || '@test.invalid', now()
  from generate_series(1, 12) n;
select private.transition_verification(pg_temp.uid(n), 'verified_student', null, 'test', null)
  from unnest(array[3, 4, 5, 6, 7, 9, 10, 11]) n;
select private.transition_verification(pg_temp.uid(n), 'affiliation_pending', null, 'test', null) from unnest(array[1, 2, 12]) n;
select private.transition_verification(pg_temp.uid(n), 'verified_alumni', null, 'test', null) from unnest(array[1, 2, 12]) n;
update public.profiles set full_name = 'Person ' || right(id::text, 2), department = 'CSE',
       batch = case when id = pg_temp.uid(6) then '45' when id in (pg_temp.uid(1), pg_temp.uid(2)) then '30' else '55' end
 where id::text like 'd1600000-%' and id not in (pg_temp.uid(8), pg_temp.uid(12));
update public.profiles set role = 'admin' where id in (pg_temp.uid(1), pg_temp.uid(2));
insert into public.member_sections (user_id, section_letter, section_gender)
select pg_temp.uid(n), l, g
  from (values (3, 'E', 'F'), (4, 'E', 'M'), (5, 'D', 'F'), (6, 'E', 'F'), (9, 'E', 'F'), (10, 'E', 'F'), (11, 'E', 'F')) v(n, l, g);

-- -----------------------------------------------------------------------------
-- 1. Creating
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.make(3, 'sec', 'section', 1, 'https://meet.example.com/sec');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(
  (select concat_ws('/', status, audience, department, batch, section_letter, section_gender, online) from public.events where id = pg_temp.ev('sec')),
  'waiting/section/CSE/55/E/F/t', 'the audience is copied from the member''s own record and the event waits');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(8, 'x', 'community') $$, '42501', 'not verified', 'an unverified member cannot create');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(7, 'x', 'section') $$, '22023', 'no section', 'a waiting section cannot be chosen');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(12, 'x', 'batch') $$, '22023', 'no batch', 'nor a batch that is not set');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'batch', p_in => '23 hours') $$, '22023', 'starts too soon', 'a member gives 24 hours');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'batch', p_in => '181 days') $$, '22023', 'starts too late', 'at most 180 days ahead');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'batch', 0) $$, '23514', null, 'no seats is refused');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'batch', null, 'http://meet.example.com') $$, '23514', null, 'a link must use https');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.create_event('workshop', 'Git basics', 'A description that is long enough.', now() + interval '2 days',
            now() + interval '50 hours', 'community', p_place => 'Lab 1') $$, '23514', null, 'a workshop needs a topic and a speaker');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.create_event('other', 'Nowhere', 'A description that is long enough.', now() + interval '2 days',
            now() + interval '50 hours', 'community') $$, '23514', null, 'an event needs a place or a link');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.create_event('other', 'Too long', 'A description that is long enough.', now() + interval '2 days',
            now() + interval '10 days', 'community', p_place => 'Lab 1') $$, '23514', null, 'and lasts 7 days at most');
insert into _tap_out (line) select extensions.throws_ok(
  $$ insert into public.events (type, title) values ('other', 'Direct') $$, '42501', null, 'nobody writes the table directly');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.events set status = 'approved' $$, '42501', null, 'nor changes it');

select pg_temp.make(3, 'wait2', 'batch'), pg_temp.make(3, 'wait3', 'community');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(3, 'x', 'community') $$, '54000', 'too many events', 'a fourth event is refused');

-- -----------------------------------------------------------------------------
-- 2. Approval
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(9, 'sec'), 'a waiting event is hidden from its own section');
insert into _tap_out (line) select extensions.ok(pg_temp.sees(1, 'sec') and pg_temp.link(1, 'sec') is not null, 'an admin can read it, with the link');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.joins(9, 'sec') $$, '42501', 'not for you', 'nobody can join it yet');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(3, 'sec', true) $$, '42501', 'admins only', 'the organiser cannot approve it');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(1, 'wait2', false, ' no ') $$, '22023', 'give a reason', 'rejecting needs a reason');
insert into _tap_out (line) select extensions.lives_ok(
  $$ select pg_temp.decide(1, 'sec', true) $$, 'an admin approves');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(2, 'sec', false, 'Changed my mind') $$, '22023', 'already decided', 'a decision is final');
select pg_temp.decide(1, 'wait2', false, 'The place is not booked.');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(
  (select reason from public.event_decisions where event_id = pg_temp.ev('wait2')), 'The place is not booked.', 'the organiser reads the reason');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(4, 'wait2'), 'a rejected event stays hidden from its audience');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.told('event_approved', 'sec'), '3', 'the organiser is told of the approval');
insert into _tap_out (line) select extensions.is(pg_temp.told('event_rejected', 'wait2'), '3', 'and of the rejection');
insert into _tap_out (line) select extensions.is(pg_temp.told('event_new', 'sec'), '9,10,11', 'only the rest of the section hears about a section event');
set local role authenticated;

-- An admin's own event is published at once.
select pg_temp.make(1, 'adm', 'community', p_in => '2 hours');
insert into _tap_out (line) select extensions.ok(pg_temp.sees(4, 'adm'), 'an admin''s own event is visible at once');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.make(1, 'x', 'section') $$, '22023', 'no section', 'but an admin cannot choose a section they are not in');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.told('event_new', 'adm'), '', 'an event for all of CSE is not announced to everyone');

-- Started while waiting, and an organiser who has left the section
set local role authenticated;
select pg_temp.make(9, 'late', 'community'), pg_temp.make(10, 'left', 'section');
reset role;
update public.events set starts_at = now() - interval '1 minute', ends_at = now() + interval '1 hour' where id = pg_temp.ev('late');
update public.member_sections set section_gender = 'M' where user_id = pg_temp.uid(10);
set local role authenticated;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(1, 'late', true) $$, '22023', 'already started', 'a started event cannot be approved');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.decide(1, 'left', true) $$, '22023', 'organiser left the group', 'nor one whose organiser has left the group');
reset role;
update public.member_sections set section_gender = 'F' where user_id = pg_temp.uid(10);
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 3. Who sees and joins a section's event
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.ok(pg_temp.sees(9, 'sec'), 'the section sees its event');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(4, 'sec'), 'the other gender''s section does not');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(5, 'sec'), 'nor another letter');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(6, 'sec'), 'nor the same letter in another batch');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(7, 'sec'), 'nor a member whose section waits');
insert into _tap_out (line) select extensions.ok(not pg_temp.sees(8, 'adm'), 'an unverified member sees no event at all');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.joins(4, 'sec') $$, '42501', 'not for you', 'the other gender''s section cannot join');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.joins(8, 'adm') $$, '42501', 'not for you', 'nor can an unverified member');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.joins(3, 'sec') $$, '22023', 'your own event', 'the organiser does not take a seat');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select count(*) from public.events $$, '42501', null, 'a signed-out visitor cannot read events');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.join_event(pg_temp.ev('adm')) $$, '42501', null, 'nor join one');
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 4. Seats, the waiting list, the link and the names
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.is(pg_temp.joins(9, 'sec'), 'going', 'the first takes the only seat');
insert into _tap_out (line) select extensions.is(pg_temp.joins(9, 'sec'), 'going', 'asking twice changes nothing');
insert into _tap_out (line) select extensions.is(pg_temp.joins(10, 'sec'), 'waiting', 'the next one waits');
insert into _tap_out (line) select extensions.is(pg_temp.joins(11, 'sec'), 'waiting', 'and the next');
select pg_temp.act(11);
insert into _tap_out (line) select extensions.is(public.my_place_in_line(pg_temp.ev('sec')), 2, 'a waiting member knows their place');
select pg_temp.act(9);
insert into _tap_out (line) select extensions.ok(public.my_place_in_line(pg_temp.ev('sec')) is null, 'someone going has none');
insert into _tap_out (line) select extensions.is(
  (select going_count from public.events where id = pg_temp.ev('sec')), 1, 'the event counts who is going');
insert into _tap_out (line) select extensions.is(pg_temp.link(9, 'sec'), 'https://meet.example.com/sec', 'someone going reads the link');
insert into _tap_out (line) select extensions.ok(pg_temp.link(10, 'sec') is null, 'someone waiting does not');
insert into _tap_out (line) select extensions.is(pg_temp.link(3, 'sec'), 'https://meet.example.com/sec', 'the organiser does');
select pg_temp.act(9);
insert into _tap_out (line) select extensions.is(
  (select array_agg(user_id) from public.event_attendees), array[pg_temp.uid(9)], 'a member reads only their own place');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.event_people(pg_temp.ev('sec')) $$, '42501', null, 'and not the names');
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.event_attendees set state = 'going' $$, '42501', null, 'nobody moves themselves up');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.is(
  (select string_agg(full_name || ' ' || state, ', ') from public.event_people(pg_temp.ev('sec'))),
  'Person 09 going, Person 10 waiting, Person 11 waiting', 'the organiser reads the names in order');

select pg_temp.act(9);
select public.leave_event(pg_temp.ev('sec'));
insert into _tap_out (line) select extensions.ok(pg_temp.link(9, 'sec') is null, 'someone who left no longer reads the link');
reset role;
insert into _tap_out (line) select extensions.is(
  pg_temp.state(10, 'sec') || '/' || pg_temp.state(11, 'sec'), 'going/waiting', 'the first in line moves up');
insert into _tap_out (line) select extensions.is(pg_temp.told('event_place_free', 'sec'), '10', 'and only they are told');
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 5. Changing an approved event
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.change(9, 5) $$, '42501', 'not for you', 'only the organiser changes it');
select pg_temp.change(3, 2);
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.state(11, 'sec'), 'going', 'more seats move the line up');
insert into _tap_out (line) select extensions.is(pg_temp.told('event_changed', 'sec'), '', 'more seats alone is not news');
set local role authenticated;
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.change(3, 1) $$, '22023', 'seats below going', 'seats cannot go below those going');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select pg_temp.change(3, 2, p_in => '30 minutes') $$, '22023', 'starts too soon to change', 'a new start gives an hour');
select pg_temp.joins(9, 'sec');
select pg_temp.change(3, 2, 'Auditorium');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.told('event_changed', 'sec'), '9,10,11', 'a new place is told to those going and waiting');
set local role authenticated;

-- -----------------------------------------------------------------------------
-- 6. Leaving the group
-- -----------------------------------------------------------------------------
reset role;
update public.member_sections set section_gender = 'M' where user_id = pg_temp.uid(10);
insert into _tap_out (line) select extensions.ok(
  pg_temp.state(10, 'sec') is null and pg_temp.state(9, 'sec') = 'going', 'a corrected section frees the seat for the next in line');
select private.transition_verification(pg_temp.uid(11), 'email_verified', null, 'test', null);
insert into _tap_out (line) select extensions.ok(pg_temp.state(11, 'sec') is null, 'so does a withdrawn verification');
insert into _tap_out (line) select extensions.is(
  (select going_count from public.events where id = pg_temp.ev('sec')), 1, 'and the count follows');
update public.member_sections set section_gender = 'M' where user_id = pg_temp.uid(3);
set local role authenticated;
insert into _tap_out (line) select extensions.ok(pg_temp.link(3, 'sec') is null, 'an organiser who left no longer reads the link');
select pg_temp.act(3);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select * from public.event_people(pg_temp.ev('sec')) $$, '42501', null, 'nor the names');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.cancel_event(pg_temp.ev('sec')) $$, '42501', 'not for you', 'nor cancels it');

-- -----------------------------------------------------------------------------
-- 7. Cancelling
-- -----------------------------------------------------------------------------
select pg_temp.act(1);
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.cancel_event(pg_temp.ev('sec')) $$, '22023', 'give a reason', 'an admin gives a reason to cancel');
select public.cancel_event(pg_temp.ev('sec'), 'The organiser has left.');
insert into _tap_out (line) select extensions.throws_ok(
  $$ select public.cancel_event(pg_temp.ev('sec'), 'Once more please') $$, '22023', 'not open', 'cancelling is final');
insert into _tap_out (line) select extensions.ok(pg_temp.sees(9, 'sec') and not pg_temp.sees(4, 'sec'), 'its section still sees that it is cancelled, others nothing');
select pg_temp.act(9);
insert into _tap_out (line) select extensions.is(
  (select count(*)::int from public.event_decisions), 0, 'but not the admin''s reason');
reset role;
insert into _tap_out (line) select extensions.is(pg_temp.told('event_cancelled', 'sec'), '3,9', 'those going and the organiser are told');

-- -----------------------------------------------------------------------------
-- 8. The scheduled jobs
-- -----------------------------------------------------------------------------
select private.expire_events(), private.expire_events();
insert into _tap_out (line) select extensions.is(
  (select status::text from public.events where id = pg_temp.ev('late')) || '/' || pg_temp.told('event_expired', 'late'),
  'expired/9', 'a waiting event expires at its start and its organiser is told once');
set local role authenticated;
select pg_temp.joins(4, 'adm');
reset role;
select private.remind_events(), private.remind_events();
insert into _tap_out (line) select extensions.is(pg_temp.told('event_reminder', 'adm'), '1,4', 'those going and the organiser are reminded once');

-- -----------------------------------------------------------------------------
-- 9. The log, and deleted accounts
-- -----------------------------------------------------------------------------
insert into _tap_out (line) select extensions.throws_ok(
  $$ update public.event_decisions set reason = 'Something else' $$, '42501', null, 'the log cannot be edited');
insert into _tap_out (line) select extensions.lives_ok(
  $$ delete from auth.users where id = pg_temp.uid(1) $$, 'an admin who decided and organised can be deleted');
insert into _tap_out (line) select extensions.is(
  (select status::text from public.events where id = pg_temp.ev('adm')) || '/' || pg_temp.told('event_cancelled', 'adm'),
  'cancelled/4', 'their upcoming event is cancelled and those going are told');

insert into _tap_out (line) select * from extensions.finish();
select line from _tap_out order by seq;

rollback;
