-- Removes everything demo_data.sql and demo_data_more.sql created (and anything the demo members
-- collected: requests, sessions, notifications). Cascades from auth.users.
delete from auth.users where id::text like 'd3000000-%' or id::text like 'd4000000-%';
delete from public.student_directory where student_id like 'DEMO-%';
