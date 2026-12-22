-- Security hardening (December 2026). Run once in the Supabase SQL Editor.
-- Safe to run more than once. It changes permissions only: no content is changed.
--
-- Problem found in the audit: Supabase grants EXECUTE on new functions to the
-- public "anon" and "authenticated" roles by default, and `revoke ... from public`
-- does not remove those grants. The internal helper megabio_capture_items is
-- SECURITY DEFINER and writes to site_trash and site_activity without checking
-- the caller, so any visitor could create fake trash items and fake activity.
-- These helpers are only meant to run inside the content triggers, which keep
-- working after this change (they run as the table owner).
begin;
revoke execute on function public.megabio_capture_items(jsonb,jsonb,text,text,text) from public, anon, authenticated;
revoke execute on function public.megabio_normalize_items(jsonb) from public, anon, authenticated;
revoke execute on function public.megabio_normalize_content(jsonb) from public, anon, authenticated;
revoke execute on function public.megabio_prepare_content() from public, anon, authenticated;
revoke execute on function public.megabio_audit_content() from public, anon, authenticated;
revoke execute on function public.megabio_audit_members() from public, anon, authenticated;

-- Panel-only functions: they already refuse visitors, now they are also closed
-- to the anonymous role entirely (logged-in panel users keep their access).
revoke execute on function public.save_site_sections(jsonb,timestamptz) from anon;
revoke execute on function public.list_site_members() from anon;
revoke execute on function public.update_site_member(uuid,text[],boolean) from anon;
revoke execute on function public.trash_site_item(text,text,timestamptz) from anon;
revoke execute on function public.restore_site_item(bigint,timestamptz) from anon;
revoke execute on function public.record_site_access() from anon;
revoke execute on function public.save_premium_media(jsonb,timestamptz) from anon;
commit;

-- Review: items that reached the trash or the activity log without an author.
-- Changes made in the panel always record who made them. Anything listed here
-- (for example, created through the gap above) should be checked before it is
-- restored. Changes made directly in the SQL Editor also appear without an author.
select 'trash' as source, id, section, coalesce(payload->>'title', payload->>'label') as item, deleted_at as at
  from public.site_trash where deleted_by is null and deleted_by_email is null
union all
select 'activity', id, section, item_label, created_at
  from public.site_activity where actor_id is null and actor_email is null
order by at desc
limit 100;
