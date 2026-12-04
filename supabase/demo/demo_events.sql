-- Made-up events for testers (D-061). NOT a migration. Run after demo_directory.sql.
-- Days count from when it is run, so run it again (after the first line of demo_cleanup.sql) when they have passed.
-- The audience is copied from the organiser, as create_event does.
insert into public.events (id, organiser_id, type, title, description, topic, speaker, starts_at, ends_at,
                           place, online, seats, audience, department, batch, section_letter, section_gender, status, approved_at)
select ('d5000000-0000-4000-8000-00000000000' || v.n)::uuid, p.id, v.type::public.event_type, v.title, v.description, v.topic, v.speaker,
       d.start_at, d.start_at + v.length, v.place, v.online, v.seats, v.audience::public.audience_kind,
       case when v.audience <> 'community' then p.department end, case when v.audience <> 'community' then p.batch end,
       case when v.audience = 'section' then ms.section_letter end, case when v.audience = 'section' then ms.section_gender end,
       'approved', now()
  from (values
    (1, 'd3000000-0000-4000-8000-000000000005', 'gathering', 'CSE alumni and students evening',
     'Meet graduates who work in software, over tea. Short introductions first, then open talk. No presentation and no fee.',
     null, null, 9, time '17:30', interval '2 hours 30 minutes', 'Central auditorium lobby, Kumira campus', false, 120, 'community'),
    (2, 'd3000000-0000-4000-8000-000000000001', 'workshop', 'Your first backend interview',
     'What interviewers ask for a junior backend job, with two live practice rounds. Bring a question you could not answer before.',
     'Backend interviews', 'Rahim Chowdhury', 6, time '20:00', interval '1 hour 30 minutes', null, true, 40, 'community'),
    (3, 'd3000000-0000-4000-8000-000000000002', 'workshop', 'How a phone call crosses a network',
     'A walk through a mobile core network with simple diagrams. Useful if you liked the networking course or wonder about telecom jobs.',
     'Mobile networks', 'Nusrat Jahan', 13, time '15:00', interval '2 hours', 'Networking lab, 3rd floor', true, 8, 'community'),
    (4, 'd3000000-0000-4000-8000-000000000003', 'other', 'Product quiz night',
     'Teams of three guess why well-known apps work the way they do. Small prizes, no preparation needed.',
     null, null, 16, time '19:00', interval '2 hours', null, true, null, 'community'),
    (5, 'd3000000-0000-4000-8000-000000000004', 'gathering', 'Batch breakfast before finals',
     'Breakfast together and a last look at the routine. Pay for what you eat.',
     null, null, 4, time '08:30', interval '1 hour 30 minutes', 'Cafeteria, ground floor', false, null, 'batch'),
    (6, 'd4000000-0000-4000-8000-000000000007', 'gathering', 'Section study circle',
     'We solve last year''s database questions together. Bring your notes and one question you are stuck on.',
     null, null, 7, time '14:00', interval '2 hours', 'Library, group room 2', false, 15, 'section')
  ) v(n, organiser, type, title, description, topic, speaker, days, at, length, place, online, seats, audience)
  join public.profiles p on p.id = v.organiser::uuid
  left join public.member_sections ms on ms.user_id = p.id
  cross join lateral (
    select ((now() at time zone 'Asia/Dhaka')::date + v.days + v.at) at time zone 'Asia/Dhaka' as start_at
  ) d;

insert into public.event_links (event_id, url)
select id, 'https://example.com/demo-meeting' from public.events where id::text like 'd5000000-%' and online;

-- Some demo members are going; the third event is full and has a waiting list.
insert into public.event_attendees (event_id, user_id, state, joined_at)
select x.event_id, x.user_id,
       case when x.seats is null or x.place <= x.seats then 'going' else 'waiting' end::public.attendance_state,
       now() + x.place * interval '1 second'
  from (
    select e.id as event_id, p.id as user_id, e.seats,
           row_number() over (partition by e.id order by md5(p.id::text || e.id::text)) as place
      from public.events e
      join public.profiles p on p.id::text ~ '^d[34]000000-' and p.id <> e.organiser_id and private.in_event_audience(p.id, e)
     where e.id::text like 'd5000000-%'
  ) x
 where x.place <= 11;
update public.events e
   set going_count = (select count(*) from public.event_attendees a where a.event_id = e.id and a.state = 'going')
 where e.id::text like 'd5000000-%';

select title, audience, batch, going_count, seats from public.events where id::text like 'd5000000-%' order by id;
