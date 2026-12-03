-- =============================================================================
-- IIUC Connect — notification kinds for events (D-061)
-- On their own: a new enum value cannot be used in the transaction that adds it.
-- =============================================================================
alter type public.notification_kind add value 'event_approved';
alter type public.notification_kind add value 'event_rejected';
alter type public.notification_kind add value 'event_expired';
alter type public.notification_kind add value 'event_changed';
alter type public.notification_kind add value 'event_cancelled';
alter type public.notification_kind add value 'event_place_free';
alter type public.notification_kind add value 'event_reminder';
alter type public.notification_kind add value 'event_new';
