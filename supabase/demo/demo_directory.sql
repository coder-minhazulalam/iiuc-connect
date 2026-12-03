-- Made-up student IDs and directory rows for the demo students (D-060). NOT a migration.
-- Run after demo_data.sql and demo_data_more.sql. Remove with demo_cleanup.sql.
-- Every ID starts with DEMO-, so no real student can match one. Remove these before the real
-- directory is loaded. Two students are left out on purpose, so "waiting" can be shown.
with s(id, code, letter, gender) as (values
  ('d3000000-0000-4000-8000-000000000004'::uuid, 'DEMO-A04', 'E', 'F'),
  ('d3000000-0000-4000-8000-000000000006'::uuid, 'DEMO-A06', 'D', 'F'),
  ('d4000000-0000-4000-8000-000000000007'::uuid, 'DEMO-B07', 'E', 'F'),
  ('d4000000-0000-4000-8000-000000000008'::uuid, 'DEMO-B08', 'E', 'M'),
  ('d4000000-0000-4000-8000-000000000015'::uuid, 'DEMO-B15', 'D', 'M'),
  ('d4000000-0000-4000-8000-000000000016'::uuid, 'DEMO-B16', 'D', 'F'),
  ('d4000000-0000-4000-8000-000000000023'::uuid, 'DEMO-B23', 'E', 'F'),
  ('d4000000-0000-4000-8000-000000000024'::uuid, 'DEMO-B24', 'E', 'M'),
  ('d4000000-0000-4000-8000-000000000031'::uuid, 'DEMO-B31', 'D', 'M'),
  ('d4000000-0000-4000-8000-000000000032'::uuid, 'DEMO-B32', 'D', 'F'),
  ('d4000000-0000-4000-8000-000000000039'::uuid, 'DEMO-B39', 'E', 'M'),
  ('d4000000-0000-4000-8000-000000000040'::uuid, 'DEMO-B40', 'E', 'F'),
  ('d4000000-0000-4000-8000-000000000047'::uuid, 'DEMO-B47', 'D', 'M'),
  ('d4000000-0000-4000-8000-000000000048'::uuid, 'DEMO-B48', 'D', 'F'),
  ('d4000000-0000-4000-8000-000000000055'::uuid, 'DEMO-B55', 'E', 'M'),
  ('d4000000-0000-4000-8000-000000000056'::uuid, 'DEMO-B56', 'E', 'F'),
  ('d4000000-0000-4000-8000-000000000063'::uuid, 'DEMO-B63', null, null),
  ('d4000000-0000-4000-8000-000000000064'::uuid, 'DEMO-B64', null, null)
),
ids as (
  update public.profile_private pp set student_id = s.code from s where pp.user_id = s.id returning pp.user_id
)
insert into public.student_directory (student_id, full_name, batch, section_letter, section_gender)
select s.code, p.full_name, p.batch, s.letter, s.gender
  from s join public.profiles p on p.id = s.id
 where s.letter is not null
on conflict (student_id) do nothing;

select count(*) filter (where private.place_from_directory(pp.user_id, null, 'directory_import')) as confirmed
  from public.profile_private pp where pp.student_id like 'DEMO-%';
