-- Existing installations: run after access.sql to enable Sites for active members.
begin;
alter table public.site_members drop constraint if exists site_members_permissions_check;
alter table public.site_members add constraint site_members_permissions_check
  check (permissions <@ array['profile','stay','destinations','products','highlights','socials','reports','users','website']::text[]);

create or replace function public.save_site_sections(patch jsonb, expected_updated_at timestamptz)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  current_row public.site_content%rowtype;
  section_key text;
  permission_name text;
  native boolean := public.is_site_admin();
begin
  if auth.uid() is null then raise exception 'Access denied' using errcode = '42501'; end if;
  if jsonb_typeof(patch) is distinct from 'object' or patch = '{}'::jsonb then
    raise exception 'Invalid content patch' using errcode = '22023';
  end if;
  for section_key in select jsonb_object_keys(patch) loop
    permission_name := case section_key
      when 'profile' then 'profile' when 'stays' then 'stay'
      when 'destinations' then 'destinations' when 'products' then 'products'
      when 'highlights' then 'highlights' when 'socials' then 'socials'
      when 'contact' then 'socials' when 'website' then 'website' else null end;
    if not native and (permission_name is null or not public.has_site_permission(permission_name)) then
      raise exception 'Section access denied' using errcode = '42501';
    end if;
  end loop;
  select * into current_row from public.site_content where id = 1 for update;
  if not found then
    if not native then raise exception 'Content is not initialized' using errcode = '42501'; end if;
    insert into public.site_content(id, payload) values (1, patch) returning * into current_row;
  else
    if expected_updated_at is distinct from current_row.updated_at then
      raise exception 'Content changed. Reload before saving.' using errcode = '40001';
    end if;
    update public.site_content set payload = current_row.payload || patch, updated_at = clock_timestamp()
      where id = 1 returning * into current_row;
  end if;
  return jsonb_build_object('payload', current_row.payload, 'updated_at', current_row.updated_at);
end;
$$;
revoke all on function public.save_site_sections(jsonb,timestamptz) from public;
grant execute on function public.save_site_sections(jsonb,timestamptz) to authenticated;
drop policy if exists "Site admins can upload images" on storage.objects;
drop policy if exists "Permitted members can upload images" on storage.objects;
create policy "Permitted members can upload images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'site-images' and (storage.foldername(name))[1] = 'images'
    and (public.is_site_admin() or (
      (storage.foldername(name))[2] = any(array['profile','stay','destinations','products','highlights','website'])
      and public.has_site_permission((storage.foldername(name))[2])
    ))
  );

-- Preserve inactive accounts and every existing permission.
update public.site_members set permissions = array_append(permissions, 'website')
where active and not ('website' = any(permissions));
commit;
