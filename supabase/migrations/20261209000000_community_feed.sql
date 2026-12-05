-- =============================================================================
-- IIUC Connect — Facebook-style Community Feed (Posts, Likes, Comments)
-- =============================================================================

create table if not exists public.community_posts (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references public.profiles (id) on delete cascade,
  category   text not null default 'General',
  body       text not null check (char_length(trim(body)) between 1 and 4000),
  image_url  text,
  created_at timestamptz not null default now()
);

create index if not exists community_posts_created_idx
  on public.community_posts (created_at desc);

create table if not exists public.community_post_likes (
  post_id    uuid not null references public.community_posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.community_post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.community_posts (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists community_post_comments_post_idx
  on public.community_post_comments (post_id, created_at asc);

alter table public.community_posts         enable row level security;
alter table public.community_post_likes    enable row level security;
alter table public.community_post_comments enable row level security;

grant select, insert, delete on public.community_posts to authenticated;
grant select, insert, delete on public.community_post_likes to authenticated;
grant select, insert, delete on public.community_post_comments to authenticated;

drop policy if exists community_posts_select on public.community_posts;
create policy community_posts_select
  on public.community_posts for select
  to authenticated
  using (true);

drop policy if exists community_posts_insert on public.community_posts;
create policy community_posts_insert
  on public.community_posts for insert
  to authenticated
  with check (author_id = (select auth.uid()));

drop policy if exists community_posts_delete on public.community_posts;
create policy community_posts_delete
  on public.community_posts for delete
  to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists community_post_likes_select on public.community_post_likes;
create policy community_post_likes_select
  on public.community_post_likes for select
  to authenticated
  using (true);

drop policy if exists community_post_likes_insert on public.community_post_likes;
create policy community_post_likes_insert
  on public.community_post_likes for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists community_post_likes_delete on public.community_post_likes;
create policy community_post_likes_delete
  on public.community_post_likes for delete
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists community_post_comments_select on public.community_post_comments;
create policy community_post_comments_select
  on public.community_post_comments for select
  to authenticated
  using (true);

drop policy if exists community_post_comments_insert on public.community_post_comments;
create policy community_post_comments_insert
  on public.community_post_comments for insert
  to authenticated
  with check (author_id = (select auth.uid()));

drop policy if exists community_post_comments_delete on public.community_post_comments;
create policy community_post_comments_delete
  on public.community_post_comments for delete
  to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()));
