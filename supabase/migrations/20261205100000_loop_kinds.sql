-- =============================================================================
-- IIUC Connect — notification kinds for verification, admins and sessions (D-062)
-- On their own: a new enum value cannot be used in the transaction that adds it.
-- =============================================================================
alter type public.notification_kind add value 'verification_approved';
alter type public.notification_kind add value 'verification_rejected';
alter type public.notification_kind add value 'verification_waiting';
alter type public.notification_kind add value 'event_waiting';
alter type public.notification_kind add value 'session_reminder';
alter type public.notification_kind add value 'session_soon';
alter type public.notification_kind add value 'session_ended';
