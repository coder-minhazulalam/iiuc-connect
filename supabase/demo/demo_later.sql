-- Keeps the made-up data from running out before the pre-defense (early January 2027). NOT a migration.
-- Run after demo_events.sql. Safe to run again: it adds only what is missing and still ahead.
-- Open mentoring times need nothing here, because the nightly job makes them from the weekly rules.
-- The events have fixed dates up to 30 January 2027. If the defense moves later than that, add rows.
insert into public.events (id, organiser_id, type, title, description, topic, speaker, starts_at, ends_at,
                           place, online, seats, audience, department, batch, section_letter, section_gender, status, approved_at)
select ('d5000000-0000-4000-8000-000000000' || v.n)::uuid, p.id, v.type::public.event_type, v.title, v.description, v.topic, v.speaker,
       d.start_at, d.start_at + v.length, v.place, v.online, v.seats, v.audience::public.audience_kind,
       case when v.audience <> 'community' then p.department end, case when v.audience <> 'community' then p.batch end,
       case when v.audience = 'section' then ms.section_letter end, case when v.audience = 'section' then ms.section_gender end,
       'approved', now()
  from (values
    (101, 'd3000000-0000-4000-8000-000000000001', 'workshop', 'Reading a job post before you apply',
     'We take three real kinds of post apart and decide what to put in a first message. Bring one post you are unsure about.',
     'Applications', 'Rahim Chowdhury', date '2026-12-23', time '20:00', interval '1 hour', null, true, 40, 'community'),
    (102, 'd3000000-0000-4000-8000-000000000003', 'other', 'Show your semester project',
     'Five minutes each to show what you built and what broke. Questions after every talk.',
     null, null, date '2026-12-27', time '17:00', interval '2 hours', 'Seminar room, 2nd floor', false, 60, 'community'),
    (103, 'd3000000-0000-4000-8000-000000000002', 'gathering', 'New year catch-up online',
     'A relaxed hour for students and graduates. Say what you want to learn this year.',
     null, null, date '2027-01-02', time '20:30', interval '1 hour', null, true, null, 'community'),
    (104, 'd3000000-0000-4000-8000-000000000005', 'workshop', 'Git habits that teams expect',
     'Branches, small commits and reviews, practised on a shared repository. A laptop helps.',
     'Version control', 'Imran Hossain', date '2027-01-08', time '15:00', interval '2 hours', 'Software lab, 3rd floor', true, 30, 'community'),
    (105, 'd3000000-0000-4000-8000-000000000004', 'gathering', 'Batch tea after classes',
     'An hour with the batch to compare internship plans. Pay for what you drink.',
     null, null, date '2027-01-13', time '16:00', interval '1 hour', 'Cafeteria, ground floor', false, null, 'batch'),
    (106, 'd3000000-0000-4000-8000-000000000001', 'workshop', 'Databases beyond the course',
     'Indexes and slow queries on a small made-up shop database. Bring a query you could not speed up.',
     'Databases', 'Rahim Chowdhury', date '2027-01-18', time '20:00', interval '1 hour 30 minutes', null, true, 40, 'community'),
    (107, 'd4000000-0000-4000-8000-000000000007', 'gathering', 'Section revision evening',
     'We go through last term''s hardest topics together. Bring your notes.',
     null, null, date '2027-01-24', time '15:00', interval '2 hours', 'Library, group room 2', false, 15, 'section'),
    (108, 'd3000000-0000-4000-8000-000000000003', 'other', 'Product quiz night, second round',
     'Teams of three guess why well-known apps work the way they do. No preparation needed.',
     null, null, date '2027-01-30', time '19:00', interval '2 hours', null, true, null, 'community')
  ) v(n, organiser, type, title, description, topic, speaker, day, at, length, place, online, seats, audience)
  join public.profiles p on p.id = v.organiser::uuid
  left join public.member_sections ms on ms.user_id = p.id
  cross join lateral (select (v.day + v.at) at time zone 'Asia/Dhaka' as start_at) d
 where d.start_at > now()
on conflict (id) do nothing;

insert into public.event_links (event_id, url)
select id, 'https://example.com/demo-meeting' from public.events where id::text like 'd5000000-0000-4000-8000-0000000001%' and online
on conflict do nothing;

-- A few demo members are going to each, within the seats.
insert into public.event_attendees (event_id, user_id, state, joined_at)
select x.event_id, x.user_id, 'going'::public.attendance_state, now()
  from (
    select e.id as event_id, p.id as user_id, e.seats,
           row_number() over (partition by e.id order by md5(p.id::text || e.id::text)) as place
      from public.events e
      join public.profiles p on p.id::text ~ '^d[34]000000-' and p.id <> e.organiser_id and private.in_event_audience(p.id, e)
     where e.id::text like 'd5000000-0000-4000-8000-0000000001%'
       and not exists (select 1 from public.event_attendees a where a.event_id = e.id)
  ) x
 where x.place <= least(coalesce(x.seats, 7), 7);
update public.events e
   set going_count = (select count(*) from public.event_attendees a where a.event_id = e.id and a.state = 'going')
 where e.id::text like 'd5000000-0000-4000-8000-0000000001%';

-- Some made-up jobs get a last day to apply, all of them after the pre-defense. Skipped on a
-- database that does not have the closing date yet (migration 20261207100000).
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'jobs' and column_name = 'closes_on')
     and date '2027-01-31' >= (now() at time zone 'Asia/Dhaka')::date then
    update public.jobs j
       set closes_on = case when right(j.poster_id::text, 1) in ('1', '3', '5', '7', '9') then date '2027-01-31' else date '2027-02-28' end
     where j.status = 'active' and j.closes_on is null and j.poster_id::text ~ '^d[34]000000-' and j.job_type = 'internship';
  end if;
end $$;

select title, audience, to_char(starts_at at time zone 'Asia/Dhaka', 'DD Mon YYYY HH24:MI') as starts, going_count, seats
  from public.events where id::text like 'd5000000-0000-4000-8000-0000000001%' order by starts_at;
