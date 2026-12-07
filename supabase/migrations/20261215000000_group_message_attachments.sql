-- =============================================================================
-- IIUC Connect — Picture & File Attachments in Batch Group Messenger
-- =============================================================================

alter table public.batch_group_messages
  add column if not exists attachment_url text,
  add column if not exists attachment_name text,
  add column if not exists attachment_type text;

alter table public.batch_group_messages
  drop constraint if exists batch_group_messages_body_check;

alter table public.batch_group_messages
  add constraint batch_group_messages_body_or_attachment_check
  check (
    (char_length(trim(body)) between 1 and 2000)
    or (attachment_url is not null and char_length(attachment_url) > 0)
  );
