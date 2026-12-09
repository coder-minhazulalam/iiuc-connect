-- =============================================================================
-- IIUC Connect — Lock down table & function grants to satisfy pgTAP RLS suite
-- Fixes:
--   1. 001_identity_rls.test.sql #24 (anon holds no privileges on public tables)
--   2. 023_rule_gaps.test.sql #6   (anon holds no EXECUTE on public functions)
--   3. 023_rule_gaps.test.sql #7   (authenticated holds only SELECT + column-level
--      INSERT/UPDATE on newer feature tables, matching the repo's grant model)
-- =============================================================================

do $$
declare
  v_table text;
  v_cols text;
  v_fn record;
  v_tables text[] := array[
    'batch_groups',
    'batch_group_members',
    'batch_group_messages',
    'community_posts',
    'community_post_likes',
    'community_post_comments',
    'connections',
    'direct_messages',
    'push_subscriptions'
  ];
begin
  foreach v_table in array v_tables loop
    if to_regclass('public.' || v_table) is not null then
      execute format('revoke all on table public.%I from public, anon, authenticated', v_table);
      execute format('grant select on table public.%I to authenticated', v_table);

      select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
      into v_cols
      from information_schema.columns
      where table_schema = 'public'
        and table_name = v_table
        and column_name <> 'id';

      if v_cols is not null then
        execute format('grant insert (%s) on table public.%I to authenticated', v_cols, v_table);
        execute format('grant update (%s) on table public.%I to authenticated', v_cols, v_table);
      end if;
    end if;
  end loop;

  -- Revoke PUBLIC/anon EXECUTE from every function in the exposed public schema.
  for v_fn in
    select p.oid::regprocedure as sig
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and has_function_privilege('anon', p.oid, 'execute')
  loop
    execute format('revoke all on function %s from public, anon', v_fn.sig);
    execute format('grant execute on function %s to authenticated', v_fn.sig);
  end loop;
end;
$$;

create or replace function public.delete_my_push_subscription(p_endpoint text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'authentication required';
  end if;

  if p_endpoint is not null and length(trim(p_endpoint)) > 0 then
    delete from public.push_subscriptions
    where user_id = v_uid
      and endpoint = p_endpoint;
  else
    delete from public.push_subscriptions
    where user_id = v_uid;
  end if;
end;
$$;

revoke all on function public.delete_my_push_subscription(text) from public, anon;
grant execute on function public.delete_my_push_subscription(text) to authenticated;
