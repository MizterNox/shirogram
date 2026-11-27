begin;
create index media_profile_created on private.media(profile_id,created_at desc);
create index moderation_staff on public.moderation_log(staff_id);
create index comments_profile on public.post_comments(profile_id);
create index likes_profile on public.post_likes(profile_id);
create index reports_post on public.reports(post_id);
commit;
