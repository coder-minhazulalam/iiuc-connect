-- More demo data for manual testing, UAT, the defense demo and the semantic-search evaluation
-- (scripts/semantic-eval.mjs). NOT a migration. Run AFTER demo_data.sql (it reuses nothing from it, but
-- the demo jobs board reads better with both). Remove with demo_cleanup.sql.
--
-- 64 members in eight fields, eight each, in this id order (the evaluation relies on it):
--   1-8 law, 9-16 software, 17-24 medicine and health, 25-32 business, 33-40 civil,
--   41-48 teaching, 49-56 design, 57-64 telecom.
-- Within a field the first six are alumni and the last two are students. Names, employers and
-- bios are invented; employers are fictional. About a quarter of bios mention a word from another
-- field on purpose, so a keyword hit is not always a topic hit.
-- Everyone is CSE since D-060. The text stays as it was: it is what the evaluation is labelled by.
-- Every row hangs off an auth user whose id starts 'd4000000-', so cascade deletes it all.
-- They cannot sign in (@demo.invalid, no password). The embedding of each profile is filled by the
-- embed Edge Function (node scripts/embed-backfill.mjs stale, or on the next directory visit).

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
select ('d4000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'more' || n || '@demo.invalid', now()
  from generate_series(1, 64) n;

update public.profiles p set
  full_name = d.full_name, headline = d.headline, bio = d.bio, department = d.dept,
  job_title = d.job_title, company = d.company, location = d.loc, industry = d.industry,
  skills = d.skills, onboarded_at = now(),
  graduation_year = case when d.n % 8 in (7, 0) then null else 2016 + (d.n * 3 % 9) end,
  batch = case when d.n % 8 in (7, 0) then (52 + d.n % 5)::text else ((2016 + (d.n * 3 % 9)) - 1977)::text end
from (values
 -- law
 (1,'Arif Mahmud','Advocate practising in the district courts','Appears in civil and criminal matters before the Chattogram courts. Happy to talk about starting a practice after the bar exam.','CSE','Advocate','Chambers of A. Mahmud','Chattogram','Legal',array['Litigation','Drafting','Civil procedure']),
 (2,'Sabrina Rahman','In-house counsel at a shipping group','Reviews charter and shipping contracts. Moved from litigation to corporate work in 2021.','CSE','Legal Counsel','Harbour Line Ltd','Chattogram','Legal',array['Contracts','Admiralty','Compliance']),
 (3,'Tahmid Alam','Legal adviser to a commercial bank','Handles loan documentation and recovery suits. I worked in software for a year before law, so I read technology contracts too.','CSE','Senior Legal Officer','Meghna Trust Bank','Dhaka','Legal',array['Banking law','Loan recovery','Due diligence']),
 (4,'Mehnaz Chowdhury','Human rights lawyer and legal aid volunteer','Works on legal aid for women and garment workers. Glad to advise on public-interest careers.','CSE','Associate','Aalo Legal Aid Trust','Dhaka','Legal',array['Human rights','Legal aid','Research']),
 (5,'Shahriar Kabir','Company secretary and compliance officer','Keeps board papers, filings and licences in order for a textile exporter.','CSE','Company Secretary','Sonar Textiles','Chattogram','Legal',array['Corporate governance','Compliance','Company law']),
 (6,'Lutfun Nahar','Former paralegal preparing for the judicial service exam','Four years of drafting plaints and written statements for a busy chamber.','CSE','Paralegal','Dewan and Associates','Dhaka','Legal',array['Legal research','Drafting','Court procedure']),
 (7,'Ishrat Jahan','Law student and moot court captain','Captain of the university moot court team. Interested in constitutional and criminal law.','CSE',null,null,'Chattogram','Legal',array['Moot court','Legal writing','Debate']),
 (8,'Raihan Siddique','Final-year LLB student interested in cyber law','Writing my dissertation on data protection and online fraud.','CSE',null,null,'Chattogram','Legal',array['Cyber law','Research']),
 -- software
 (9,'Zubair Ahmed','Backend developer working with Go and PostgreSQL','Builds order and payment services. Happy to review a first-job CV.','CSE','Backend Engineer','Lalmati Systems','Dhaka','Software',array['Go','PostgreSQL','Docker']),
 (10,'Anika Tabassum','Frontend engineer building React dashboards','Design systems, accessibility and fast pages. Worked with designers every day for three years.','CSE','Frontend Developer','Pixelboat','Dhaka','Software',array['React','TypeScript','CSS']),
 (11,'Fahim Reza','Android and Flutter app developer','Ships mobile apps for small businesses in Chattogram.','CSE','Mobile Developer','Kheyal Apps','Chattogram','Software',array['Flutter','Kotlin','Firebase']),
 (12,'Maliha Karim','DevOps engineer, cloud and deployment','Pipelines, containers and keeping services up. Remote for two years.','CSE','DevOps Engineer','Nirapod Cloud','Remote','Software',array['AWS','Kubernetes','CI/CD']),
 (13,'Rafiul Islam','Machine learning engineer working on language models','Trains small models for Bangla text. Also mentors students on research internships.','CSE','ML Engineer','Banglatext Labs','Dhaka','Software',array['Python','PyTorch','NLP']),
 (14,'Tasnia Hoque','QA automation engineer','Writes browser tests and breaks things before customers do.','CSE','SDET','Bridgeway Software','Dhaka','Software',array['Playwright','Selenium','Testing']),
 (15,'Nayeem Uddin','CSE student building open-source tools','Contributes small fixes to open-source projects and is learning Rust.','CSE',null,null,'Chattogram','Software',array['Python','JavaScript','Git']),
 (16,'Samira Binte Nur','Final-year CSE student and competitive programmer','Regional contest finalist. Looking for a first software internship.','CSE',null,null,'Chattogram','Software',array['C++','Algorithms','Python']),
 -- medicine and health
 (17,'Rubina Akter','Hospital pharmacist at a private hospital','Counsels patients on medicines and checks prescriptions for interactions.','CSE','Clinical Pharmacist','Seaview Hospital','Chattogram','Healthcare',array['Pharmacology','Patient counselling','Dispensing']),
 (18,'Kamrul Hasan','Clinical research associate','Monitors clinical trial sites and keeps trial files audit-ready.','CSE','Clinical Research Associate','Careline Research','Dhaka','Healthcare',array['Clinical trials','GCP','Documentation']),
 (19,'Nadia Sultana','Drug regulatory affairs officer','Prepares registration files for new medicines and answers the drug authority.','CSE','Regulatory Affairs Officer','Medihope Pharmaceuticals','Dhaka','Pharmaceuticals',array['Regulatory','Quality','Documentation']),
 (20,'Jahid Hossain','Public health officer working on maternal health','Runs community surveys and health camps in coastal districts.','CSE','Programme Officer','Shasthya Foundation','Cox''s Bazar','Healthcare',array['Public health','Epidemiology','Surveys']),
 (21,'Sharmin Akhter','Medical laboratory scientist','Pathology and blood tests. I built a small spreadsheet tool to track our reagents.','CSE','Lab Scientist','Diagnostic Point','Chattogram','Healthcare',array['Pathology','Lab testing','Quality control']),
 (22,'Obaidul Karim','Hospital administrator and health informatics lead','Runs operations and the patient records system for a 150-bed hospital.','CSE','Hospital Administrator','Green Crescent Hospital','Chattogram','Healthcare',array['Hospital management','Health informatics','Operations']),
 (23,'Tania Parvin','Pharmacy student interested in patient care','Volunteers at a community clinic on weekends.','CSE',null,null,'Chattogram','Healthcare',array['Pharmacology','Biology','Counselling']),
 (24,'Mizanur Rahman','Final-year pharmacy student on a hospital placement','Rotating through the dispensary and the wards.','CSE',null,null,'Chattogram','Healthcare',array['Clinical rotation','Pharmacology']),
 -- business
 (25,'Farzana Yasmin','Chartered accountant in audit','Audits manufacturing clients. Ask me about the CA route after a BBA.','CSE','Audit Senior','Rahman Hasan and Co.','Dhaka','Finance',array['Audit','IFRS','Tax']),
 (26,'Mahbub Alam','Bank relationship manager, small business lending','Credit analysis and loans for small shops and workshops.','CSE','Relationship Manager','Padma Bank','Chattogram','Banking',array['Banking','SME lending','Credit analysis']),
 (27,'Sumaiya Khan','Digital marketing manager for a retail brand','Runs campaigns, search and social media. Uses some SQL for reporting.','CSE','Marketing Manager','Urbanwear BD','Dhaka','Retail',array['Marketing','SEO','Social media']),
 (28,'Arman Hossain','Founder of a small logistics start-up','Started in 2022 with two vans. Happy to talk about fundraising and first hires.','CSE','Founder','Kulbari Logistics','Chattogram','Logistics',array['Entrepreneurship','Operations','Fundraising']),
 (29,'Nilufar Yeasmin','HR business partner at a garment group','Hiring, payroll and staff relations for 2,000 people.','CSE','HR Manager','Sagar Garments','Chattogram','Manufacturing',array['Recruitment','HR','Payroll']),
 (30,'Habib Ullah','Supply chain and procurement analyst','Buys ingredients and packaging for a food manufacturer.','CSE','Procurement Analyst','Eastern Foods','Dhaka','Manufacturing',array['Procurement','Supply chain','Excel']),
 (31,'Rifat Chowdhury','BBA student, finance concentration','Treasurer of the business club.','CSE',null,null,'Chattogram','Finance',array['Accounting','Excel','Finance']),
 (32,'Mim Akter','BBA student running a small online shop','Sells handmade scarves on Facebook and learns marketing the hard way.','CSE',null,null,'Chattogram','Retail',array['Marketing','Sales']),
 -- civil
 (33,'Shakil Ahmed','Site engineer on highway projects','Supervises earthworks and paving on a district road upgrade.','CSE','Site Engineer','Karnaphuli Construction','Chattogram','Construction',array['AutoCAD','Site supervision','Road works']),
 (34,'Tahsin Ferdous','Structural design engineer','Designs reinforced concrete buildings up to twelve floors.','CSE','Structural Engineer','Pillar Consultants','Dhaka','Engineering',array['Structural analysis','ETABS','Reinforced concrete']),
 (35,'Rumana Sharif','Urban planner with a city development authority','Land-use plans and GIS maps for a growing port city.','CSE','Assistant Planner','Port City Development Authority','Chattogram','Government',array['Urban planning','GIS','Land use']),
 (36,'Anwar Hossain','Quantity surveyor on residential towers','Bills of quantities, rates and contractor payments.','CSE','Quantity Surveyor','Skyline Builders','Dhaka','Construction',array['Estimating','BOQ','Contracts']),
 (37,'Moshiur Rahman','Bridge and river-training engineer','Designs bridge foundations and bank protection on the big rivers.','CSE','Design Engineer','Water Resources Consult','Dhaka','Engineering',array['Bridge design','Hydrology','Geotechnics']),
 (38,'Jannatul Ferdous','Construction project manager','Schedules and site safety for mid-rise projects. Also manages a small software team for the firm''s portal.','CSE','Project Manager','Metro Developers','Chattogram','Construction',array['Project management','Scheduling','Site safety']),
 (39,'Asif Iqbal','Civil engineering student and concrete lab assistant','Tests cylinders and beams in the materials lab.','CSE',null,null,'Chattogram','Construction',array['Concrete','Surveying']),
 (40,'Lamia Tasnim','Final-year civil engineering student, structural thesis','Thesis on retrofitting old school buildings.','CSE',null,null,'Chattogram','Engineering',array['Structures','STAAD']),
 -- teaching
 (41,'Rezaul Karim','Assistant professor teaching computer science','Lectures on databases and algorithms; supervises final-year projects.','CSE','Assistant Professor','Private university, Chattogram','Chattogram','Education',array['Teaching','Research','Curriculum']),
 (42,'Salma Begum','English teacher at a secondary school','Nine years in the classroom. Glad to share lesson-planning tips.','CSE','Teacher','Kaptai Road Model School','Chattogram','Education',array['English','Classroom teaching','Lesson planning']),
 (43,'Imtiaz Ahmed','Private tutor and coaching centre founder','Maths and science coaching for SSC and HSC students.','CSE','Founder','Shikhon Coaching','Chattogram','Education',array['Tutoring','Maths','Exam preparation']),
 (44,'Nazneen Haque','Corporate trainer in communication skills','Workshops on presentations and workplace English.','CSE','Trainer','SkillBridge','Dhaka','Education',array['Training','Public speaking','Workshops']),
 (45,'Hafizur Rahman','Madrasa lecturer in Arabic and Islamic studies','Teaches Arabic grammar and tafsir to senior classes.','CSE','Lecturer','Al-Amin Alim Madrasa','Chattogram','Education',array['Arabic','Islamic studies','Teaching']),
 (46,'Shirin Akter','Curriculum developer at an education non-profit','Writes teacher guides and assessments for primary schools.','CSE','Curriculum Developer','Alokito Education','Dhaka','Education',array['Curriculum design','Teacher training','Assessment']),
 (47,'Tanvir Mahmud','Education student volunteering as a reading tutor','Helps primary pupils with reading after school.','CSE',null,null,'Chattogram','Education',array['Tutoring','Reading']),
 (48,'Farhana Sultana','English literature student and student teacher','Doing a teaching placement in a girls'' school.','CSE',null,null,'Chattogram','Education',array['English','Writing']),
 -- design
 (49,'Ayesha Siddika','UI and UX designer for mobile apps','Designs onboarding and payments flows; works closely with developers.','CSE','Product Designer','Pixelboat','Dhaka','Design',array['Figma','UX research','Prototyping']),
 (50,'Redwan Haque','Graphic designer and illustrator','Posters, book covers and brand marks.','CSE','Graphic Designer','Rongdhonu Studio','Chattogram','Design',array['Illustrator','Photoshop','Branding']),
 (51,'Sadman Sakib','Motion designer and video editor','Explainer videos and title sequences.','CSE','Motion Designer','Frame Works','Dhaka','Design',array['After Effects','Premiere','Animation']),
 (52,'Priyanka Das','Brand identity designer','Logos, colour and type for small companies.','CSE','Brand Designer','Logoghar','Chattogram','Design',array['Branding','Typography','Packaging']),
 (53,'Mashrur Alam','User researcher at a fintech company','Interviews users and tests product ideas before engineers build them.','CSE','UX Researcher','Taka Pay','Dhaka','Design',array['User research','Interviews','Usability testing']),
 (54,'Rafia Noor','Interior and architectural visualiser','Turns floor plans into realistic 3D renders.','CSE','3D Visualiser','Nakshi Interiors','Dhaka','Design',array['3D modelling','Blender','Rendering']),
 (55,'Tamim Iqbal','Student designing posters and logos for campus clubs','Draws on a tablet most evenings.','CSE',null,null,'Chattogram','Design',array['Drawing','Posters']),
 (56,'Jerin Tasnim','CSE student learning interface design','Redesigning the department website as a side project.','CSE',null,null,'Chattogram','Design',array['Figma','HTML']),
 -- telecom
 (57,'Ashraful Islam','RF planning engineer at a mobile operator','Plans cell sites and tunes coverage for 4G.','CSE','RF Engineer','Meghdoot Mobile','Dhaka','Telecom',array['RF planning','4G','Drive tests']),
 (58,'Sharif Ahmed','Fibre optic transmission engineer','Backbone links, splicing and fault restoration.','CSE','Transmission Engineer','Tarbarta Fibre','Chattogram','Telecom',array['Fibre optics','DWDM','Splicing']),
 (59,'Rokeya Sultana','Network operations centre engineer','Watches the network around the clock and escalates faults.','CSE','NOC Engineer','Meghdoot Mobile','Dhaka','Telecom',array['NOC','Monitoring','Troubleshooting']),
 (60,'Kawsar Ahmed','Core network and 5G engineer','Packet core and signalling. I also write Python tools for log analysis.','CSE','Core Network Engineer','Netra Telecom','Dhaka','Telecom',array['5G','Core network','Python']),
 (61,'Mahfuz Alam','Tower and site maintenance supervisor','Keeps rooftop and ground towers powered and safe.','CSE','Field Supervisor','Towerline BD','Chattogram','Telecom',array['Tower maintenance','Power systems','Safety']),
 (62,'Sultana Razia','VoIP and billing systems engineer','SIP trunks and call-rating systems for a carrier.','CSE','Systems Engineer','Voicegate','Dhaka','Telecom',array['VoIP','SIP','Billing']),
 (63,'Abir Hasan','EEE student working on signal processing','Final-year project on noise removal in radio signals.','CSE',null,null,'Chattogram','Telecom',array['Signal processing','MATLAB']),
 (64,'Nusaiba Karim','EEE student in the wireless communication lab','Builds antenna prototypes with a lab supervisor.','CSE',null,null,'Chattogram','Telecom',array['Wireless','Antennas'])
) as d(n, full_name, headline, bio, dept, job_title, company, loc, industry, skills)
where p.id = ('d4000000-0000-4000-8000-0000000000' || lpad(d.n::text, 2, '0'))::uuid;

select private.transition_verification(id, 'affiliation_pending', null, 'demo', null) from public.profiles where id::text like 'd4000000-%';
select private.transition_verification(id, case when right(id::text, 2)::int % 8 in (7, 0) then 'verified_student' else 'verified_alumni' end::public.verification_status, null, 'demo', null)
  from public.profiles where id::text like 'd4000000-%';
update public.profiles set affiliation = case when verification_status = 'verified_student' then 'student'::public.affiliation else 'alumni'::public.affiliation end
 where id::text like 'd4000000-%';

-- Ten mentors, three with weekly availability (slots for the next 14 days).
insert into public.mentor_profiles (id, expertise_areas, bio, max_sessions_per_week, accepting_requests)
select ('d4000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid, x.areas::text[], x.bio, 2, true
  from (values
   (1,'{"Bar exam","Starting a practice","Litigation"}','Practising advocate; I can talk about the first years at the bar.'),
   (3,'{"Banking law","Legal careers"}','Bank legal adviser, glad to help law students plan their first job.'),
   (9,'{"Backend","First job","Interviews"}','Backend engineer, five years in industry.'),
   (13,'{"Machine learning","Research internships"}','ML engineer; can review a research-internship application.'),
   (17,'{"Pharmacy careers","Hospital work"}','Hospital pharmacist; ask about clinical roles.'),
   (25,'{"Audit","CA route","Finance careers"}','Chartered accountant, happy to explain the CA path.'),
   (33,'{"Site work","Construction careers"}','Site engineer; what the first year on site is really like.'),
   (41,'{"Teaching","Higher studies","Research"}','University teacher; MSc and PhD application advice.'),
   (49,'{"Design portfolio","UX"}','Product designer; portfolio reviews for students.'),
   (57,'{"Telecom","RF","Networking"}','RF engineer; careers at mobile operators.')
  ) as x(n, areas, bio);
insert into public.mentor_availability_rules (mentor_id, weekday, start_time, end_time) values
 ('d4000000-0000-4000-8000-000000000009', 1, '20:00', '22:00'),
 ('d4000000-0000-4000-8000-000000000013', 3, '19:00', '21:00'),
 ('d4000000-0000-4000-8000-000000000049', 5, '18:00', '20:00'),
 ('d4000000-0000-4000-8000-000000000025', 0, '20:00', '21:30');
select private.generate_slots(id) from public.mentor_profiles where id::text like 'd4000000-%';

-- Fourteen more jobs across the types and both statuses.
insert into public.jobs (poster_id, title, company, location, job_type, description, status) values
 ('d4000000-0000-4000-8000-000000000009','Backend Engineer (Go)','Lalmati Systems','Dhaka','full_time','Build and run order and payment services in Go and PostgreSQL. Two years of experience preferred; strong fresh graduates considered.','active'),
 ('d4000000-0000-4000-8000-000000000010','Frontend Developer Intern','Pixelboat','Dhaka (hybrid)','internship','Three months on the dashboard team working in React and TypeScript, mentored by a senior developer. Portfolio or GitHub link needed.','active'),
 ('d4000000-0000-4000-8000-000000000012','Junior DevOps Engineer','Nirapod Cloud','Remote','full_time','Help run deployment pipelines and monitoring on AWS. Linux and Docker basics expected; we teach the rest.','active'),
 ('d4000000-0000-4000-8000-000000000013','NLP Research Intern','Banglatext Labs','Dhaka','internship','Work on Bangla text classification with our research team. Python required; a published or thesis project in NLP is a plus.','active'),
 ('d4000000-0000-4000-8000-000000000001','Junior Associate, Litigation','Chambers of A. Mahmud','Chattogram','full_time','Join a busy district-court practice: drafting, filing and court appearances under supervision. Bar enrolment required.','active'),
 ('d4000000-0000-4000-8000-000000000005','Compliance Assistant','Sonar Textiles','Chattogram','full_time','Keep licences, filings and audit records in order for an export company. Law or BBA graduates welcome.','active'),
 ('d4000000-0000-4000-8000-000000000017','Pharmacy Intern','Seaview Hospital','Chattogram','internship','Six months in the hospital dispensary and wards, with a certificate on completion. Final-year pharmacy students only.','active'),
 ('d4000000-0000-4000-8000-000000000025','Audit Trainee','Rahman Hasan and Co.','Dhaka','full_time','Two-year article-ship leading to CA qualification. BBA or accounting graduates.','active'),
 ('d4000000-0000-4000-8000-000000000028','Operations Associate','Kulbari Logistics','Chattogram','full_time','Plan routes and track deliveries for a growing logistics start-up. Spreadsheet skills matter more than experience.','active'),
 ('d4000000-0000-4000-8000-000000000033','Junior Site Engineer','Karnaphuli Construction','Chattogram','full_time','Site supervision on road and drainage projects. Civil engineering degree and willingness to work outdoors.','active'),
 ('d4000000-0000-4000-8000-000000000041','Part-time Lecturer, Computer Science','Private university, Chattogram','Chattogram','part_time','Teach two evening courses a week to undergraduates. MSc preferred; teaching experience is a plus.','active'),
 ('d4000000-0000-4000-8000-000000000049','Graphic Design Intern','Rongdhonu Studio','Chattogram','internship','Support the studio on posters, social media graphics and packaging. Bring a small portfolio.','active'),
 ('d4000000-0000-4000-8000-000000000057','RF Planning Trainee','Meghdoot Mobile','Dhaka','full_time','Learn cell planning and drive-test analysis on the 4G network. EEE or CSE graduates.','active'),
 ('d4000000-0000-4000-8000-000000000036','Contract Estimator','Skyline Builders','Dhaka','contract','Three-month contract preparing bills of quantities for two tower projects. This role has been filled.','closed');

-- Applications from students and recent graduates; some get a decision.
insert into public.job_applications (job_id, applicant_id, message)
select j.id, ('d4000000-0000-4000-8000-0000000000' || lpad(a.n::text, 2, '0'))::uuid, a.msg
  from (values
   ('Frontend Developer Intern', 16, 'I rebuilt my department website in React and would like to learn on a real team.'),
   ('Frontend Developer Intern', 56, 'I am learning interface design and have a small React project on GitHub.'),
   ('NLP Research Intern', 15, 'I have built a Bangla spell-checker as a course project and want research experience.'),
   ('NLP Research Intern', 16, 'Final-year CSE with Python and a classification project; available for three months.'),
   ('Pharmacy Intern', 23, 'I volunteer at a community clinic and would like hospital experience.'),
   ('Pharmacy Intern', 24, 'I am already on a placement and would like to stay on after it ends.'),
   ('Graphic Design Intern', 55, 'I design posters for four campus clubs; portfolio link attached in my profile.'),
   ('Audit Trainee', 31, 'Finance concentration with an Excel-heavy final project; I plan to take the CA route.'),
   ('Operations Associate', 32, 'I run a small online shop and deal with couriers every week.'),
   ('Junior Site Engineer', 40, 'My thesis is on retrofitting school buildings and I am comfortable on site.'),
   ('Junior Associate, Litigation', 8, 'I will enrol at the bar after my LLB and want to learn the courts.'),
   ('RF Planning Trainee', 64, 'My lab work is on antennas and I would like to move into radio planning.'),
   ('RF Planning Trainee', 63, 'I did signal-processing work for my final project and am keen on mobile networks.')
  ) as a(title, n, msg)
  join public.jobs j on j.title = a.title and j.poster_id::text like 'd4000000-%';

-- Mentorship requests: three pending, one accepted (the trigger creates the session and the
-- notifications), one declined. Decisions are made as the person who owns them, because the
-- triggers check auth.uid(); a do block sets the claim for each step.
insert into public.mentorship_requests (slot_id, mentee_id, mentor_id, duration_minutes, goal, question_1, question_2)
select (select s.id from public.mentor_slots s where s.mentor_id = r.mentor and s.status = 'open' order by s.starts_at offset r.off limit 1),
       r.mentee, r.mentor, r.dur, r.goal, r.q1, r.q2
  from (values
   ('d4000000-0000-4000-8000-000000000016'::uuid,'d4000000-0000-4000-8000-000000000009'::uuid,30,0,'Prepare for my first software internship interviews.','What should I put on a CV with no work experience?','How long should I spend on algorithms versus projects?'),
   ('d4000000-0000-4000-8000-000000000015'::uuid,'d4000000-0000-4000-8000-000000000013'::uuid,30,0,'Decide whether to do a research internship or a job after graduation.','What does a first research internship involve day to day?',null),
   ('d4000000-0000-4000-8000-000000000055'::uuid,'d4000000-0000-4000-8000-000000000049'::uuid,20,0,'Get feedback on my first design portfolio.','Which projects should a student portfolio show?',null),
   ('d4000000-0000-4000-8000-000000000031'::uuid,'d4000000-0000-4000-8000-000000000025'::uuid,30,0,'Understand the CA route after a BBA.','How long does articleship really take?','Can I work and study together?'),
   ('d4000000-0000-4000-8000-000000000056'::uuid,'d4000000-0000-4000-8000-000000000049'::uuid,15,1,'Move from CSE into interface design.','Do I need a design degree?',null)
  ) as r(mentee, mentor, dur, off, goal, q1, q2);

do $$
begin
  perform set_config('request.jwt.claims', '{"sub":"d4000000-0000-4000-8000-000000000009","role":"authenticated"}', true);
  update public.mentorship_requests set status='accepted', meeting_url='https://meet.example.com/demo-room-1', responded_at=now()
   where mentee_id='d4000000-0000-4000-8000-000000000016';
  perform set_config('request.jwt.claims', '{"sub":"d4000000-0000-4000-8000-000000000049","role":"authenticated"}', true);
  update public.mentorship_requests set status='declined', responded_at=now()
   where mentee_id='d4000000-0000-4000-8000-000000000056';
  -- one shortlisted, one rejected, one withdrawn application
  perform set_config('request.jwt.claims', '{"sub":"d4000000-0000-4000-8000-000000000013","role":"authenticated"}', true);
  update public.job_applications a set status='shortlisted' from public.jobs j where j.id=a.job_id and j.title='NLP Research Intern' and a.applicant_id='d4000000-0000-4000-8000-000000000016';
  perform set_config('request.jwt.claims', '{"sub":"d4000000-0000-4000-8000-000000000028","role":"authenticated"}', true);
  update public.job_applications a set status='rejected' from public.jobs j where j.id=a.job_id and j.title='Operations Associate' and a.applicant_id='d4000000-0000-4000-8000-000000000032';
  perform set_config('request.jwt.claims', '{"sub":"d4000000-0000-4000-8000-000000000024","role":"authenticated"}', true);
  update public.job_applications a set status='withdrawn' from public.jobs j where j.id=a.job_id and j.title='Pharmacy Intern' and a.applicant_id='d4000000-0000-4000-8000-000000000024';
end $$;
