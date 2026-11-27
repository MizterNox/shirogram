-- Run after the cleanup migration and media Edge Function deployment.
-- Replace the project hostname when installing a different environment.
-- cron.schedule updates the same named job on subsequent execution.
select cron.schedule(
 'shirogram-media-cleanup',
 '17 * * * *',
 $$select private.enqueue_media_cleanup('https://hfizymxlkyanxuhezpta.supabase.co/functions/v1/media');$$
);
