-- Acervo autoral (dez/2026): watermarked video previews and the MegaBio gallery.
-- Run after premium-media.sql. Originals stay private; nothing here exposes them.
-- Safe to run more than once.
begin;
-- Previews may now be a short, low-resolution, watermarked clip (no audio) next to the still image.
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg','video/webm','video/mp4']
 where id = 'premium-previews';

alter table public.premium_media add column if not exists preview_video_path text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'premium_media_preview_video_path_key') then
    alter table public.premium_media add constraint premium_media_preview_video_path_key unique (preview_video_path);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'premium_media_preview_video_path_check') then
    alter table public.premium_media add constraint premium_media_preview_video_path_check
      check (preview_video_path is null or preview_video_path ~ '^previews/[0-9a-f-]{36}\.(webm|mp4)$');
  end if;
end $$;

create or replace function public.save_premium_media(product jsonb,expected_updated_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare item_id uuid; previous public.premium_media%rowtype; saved public.premium_media%rowtype; original text; preview text; preview_video text; kind text;
begin
 if not public.is_site_admin() then raise exception 'Access denied' using errcode='42501';end if;
 item_id := (product->>'id')::uuid;
 perform pg_advisory_xact_lock(hashtext(item_id::text));
 select * into previous from public.premium_media where id=item_id for update;
 if found then
  if previous.updated_at is distinct from expected_updated_at then raise exception 'Content changed. Reload before saving.' using errcode='40001';end if;
  original:=previous.original_path;preview:=previous.preview_path;kind:=previous.media_type;preview_video:=previous.preview_video_path;
 else
  if expected_updated_at is not null then raise exception 'Item unavailable' using errcode='22023';end if;
  original:=product->>'original_path';preview:=product->>'preview_path';kind:=product->>'media_type';
  if original !~ ('^originals/'||item_id::text||'\.(jpg|png|webp|mp4|webm)$') or preview is distinct from 'previews/'||item_id::text||'.jpg' then raise exception 'Invalid asset paths' using errcode='22023';end if;
  if not exists(select 1 from storage.objects where bucket_id='premium-originals' and name=original) or not exists(select 1 from storage.objects where bucket_id='premium-previews' and name=preview) then raise exception 'Upload both files before saving' using errcode='22023';end if;
 end if;
 -- A video preview can be added at creation or later, only for videos, only at this item's own path.
 if nullif(product->>'preview_video_path','') is not null and product->>'preview_video_path' is distinct from preview_video then
  if kind <> 'video' or product->>'preview_video_path' !~ ('^previews/'||item_id::text||'\.(webm|mp4)$') then raise exception 'Invalid preview path' using errcode='22023';end if;
  if not exists(select 1 from storage.objects where bucket_id='premium-previews' and name=product->>'preview_video_path') then raise exception 'Upload the video preview before saving' using errcode='22023';end if;
  preview_video := product->>'preview_video_path';
 end if;
 insert into public.premium_media(id,title,description,location,media_type,price_cents,license,resolution,original_path,preview_path,preview_video_path,active)
 values(item_id,trim(product->>'title'),coalesce(product->>'description',''),coalesce(product->>'location',''),kind,coalesce((product->>'price_cents')::integer,0),coalesce(nullif(product->>'license',''),'Licenciamento a definir'),coalesce(product->>'resolution',''),original,preview,preview_video,coalesce((product->>'active')::boolean,false))
 on conflict(id) do update set title=excluded.title,description=excluded.description,location=excluded.location,price_cents=excluded.price_cents,license=excluded.license,resolution=excluded.resolution,preview_video_path=excluded.preview_video_path,active=excluded.active,updated_at=clock_timestamp()
 returning * into saved;
 if to_regclass('public.site_activity') is not null then
  insert into public.site_activity(actor_id,actor_email,action,section,item_label) values(auth.uid(),(select email::text from auth.users where id=auth.uid()),case when previous.id is null then 'create' else 'edit' end,'premium_media',saved.title);
 end if;
 return to_jsonb(saved);
end;$$;
revoke all on function public.save_premium_media(jsonb,timestamptz) from public, anon;
grant execute on function public.save_premium_media(jsonb,timestamptz) to authenticated;

-- Public catalog: previews only (never original paths). Shown when the gallery is
-- enabled, on the Site and on the MegaBio, even if the Site itself is unpublished.
drop function if exists public.list_premium_media();
create function public.list_premium_media()
returns table(id uuid,title text,description text,location text,media_type text,price_cents integer,license text,resolution text,preview_path text,preview_video_path text)
language sql stable security definer set search_path=public as $$
 select m.id,m.title,m.description,m.location,m.media_type,m.price_cents,m.license,m.resolution,m.preview_path,m.preview_video_path
 from public.premium_media m
 where m.active and exists(select 1 from public.site_content s where s.id=1 and s.payload#>'{website,galleryEnabled}'='true'::jsonb)
 order by m.created_at desc;
$$;
revoke all on function public.list_premium_media() from public;
grant execute on function public.list_premium_media() to anon,authenticated;
commit;
