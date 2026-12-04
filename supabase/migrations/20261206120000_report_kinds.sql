-- =============================================================================
-- IIUC Connect — notices for reports and for a job an admin closed (D-064, D-066)
-- On their own: a new enum value cannot be used in the transaction that adds it.
-- =============================================================================
alter type public.notification_kind add value 'report_waiting';
alter type public.notification_kind add value 'report_closed';
alter type public.notification_kind add value 'job_closed';
