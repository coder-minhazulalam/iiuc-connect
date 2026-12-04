-- =============================================================================
-- IIUC Connect — profiles are for verified members only (D-064)
--
-- "Everyone, even visitors who are not signed in" let anyone on the internet
-- read a student's name, batch and work details with the public key. No page
-- used it. Two choices stay: verified IIUC members, or only me.
--
-- The value 'public' stays in the type, because Postgres cannot drop one without
-- rebuilding the column and everything on it; the check below refuses it.
-- =============================================================================
update public.profiles set visibility = 'iiuc_community' where visibility = 'public';

alter table public.profiles add constraint profiles_not_public check (visibility <> 'public');

drop policy profiles_select_anon on public.profiles;
revoke select on public.profiles from anon;

alter policy profiles_select_authenticated on public.profiles
  using (
    id = (select auth.uid())
    or (select private.is_admin())
    or (
      verification_status in ('verified_student', 'verified_alumni', 'trusted_member')
      and visibility = 'iiuc_community'
      and (select private.is_verified())
    )
  );
