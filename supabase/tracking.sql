-- Run after schema.sql (and access.sql). Hardens anonymous analytics.
-- 1. Visitors no longer write to site_events directly with the public key:
--    events arrive through /api/track (Vercel), which calls record_site_event.
-- 2. A shared limit of 60 events per minute per visitor (keyed hash, kept 1 hour).
-- 3. Optional retention: events older than 13 months are removed daily (pg_cron).
-- Existing events and reports are preserved. Deploy the site BEFORE running this.
begin;
create table if not exists public.site_event_rate (
  client text not null check (char_length(client) between 8 and 64),
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (client, window_start)
);
alter table public.site_event_rate enable row level security;
revoke all on public.site_event_rate from anon, authenticated;
grant all on public.site_event_rate to service_role;

create or replace function public.record_site_event(p_kind text, p_link_id text, p_label text, p_lat numeric, p_lon numeric, p_client text)
returns boolean language plpgsql security definer set search_path = public as $$
declare current_window timestamptz := date_trunc('minute', now()); used integer;
begin
  if p_client is null or char_length(p_client) not between 8 and 64 then raise exception 'Invalid client' using errcode = '22023'; end if;
  if p_kind not in ('visit','click','section','location') or char_length(coalesce(p_link_id,'')) > 80 or char_length(coalesce(p_label,'')) > 120 then
    raise exception 'Invalid event' using errcode = '22023';
  end if;
  insert into public.site_event_rate(client, window_start, hits) values (p_client, current_window, 1)
    on conflict (client, window_start) do update set hits = public.site_event_rate.hits + 1
    returning hits into used;
  if random() < 0.01 then delete from public.site_event_rate where window_start < now() - interval '1 hour'; end if;
  if used > 60 then return false; end if;
  insert into public.site_events(kind, link_id, label, lat, lon)
    values (p_kind, coalesce(p_link_id, ''), coalesce(p_label, ''), case when p_kind = 'location' then round(p_lat, 1) end, case when p_kind = 'location' then round(p_lon, 1) end);
  return true;
end;
$$;
revoke all on function public.record_site_event(text,text,text,numeric,numeric,text) from public, anon, authenticated;
grant execute on function public.record_site_event(text,text,text,numeric,numeric,text) to service_role;

-- Close the public write path (existing rows are untouched).
drop policy if exists "Visitors can add anonymous events" on public.site_events;
revoke insert on public.site_events from anon, authenticated;
revoke usage, select on sequence public.site_events_id_seq from anon, authenticated;
grant insert on public.site_events to service_role;
grant usage, select on sequence public.site_events_id_seq to service_role;

create or replace function public.purge_old_site_events(keep interval default interval '13 months')
returns bigint language plpgsql security definer set search_path = public as $$
declare removed bigint;
begin
  delete from public.site_events where created_at < now() - keep;
  get diagnostics removed = row_count;
  delete from public.site_event_rate where window_start < now() - interval '1 hour';
  return removed;
end;
$$;
revoke all on function public.purge_old_site_events(interval) from public, anon, authenticated;
commit;

-- Optional: schedule the daily cleanup (03:17 UTC) when pg_cron is enabled
-- (Supabase: Database → Extensions → pg_cron). Safe to skip.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'casalnomundo-purge-events';
    perform cron.schedule('casalnomundo-purge-events', '17 3 * * *', 'select public.purge_old_site_events()');
  end if;
end;
$$;
