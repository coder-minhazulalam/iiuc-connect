-- =============================================================================
-- IIUC Connect — values for suspending a member (D-064)
-- On their own: a new enum value cannot be used in the transaction that adds it.
-- =============================================================================
alter type public.verification_status add value 'suspended';
alter type public.notification_kind add value 'account_suspended';
alter type public.notification_kind add value 'account_restored';
