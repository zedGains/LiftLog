-- LiftLog reminders. Paste this whole file into Supabase → SQL Editor → Run. Safe to run more than once.
-- Then create the Edge Function "reminder" (see README → Reminders).
-- Updated version: adds the timer pass key, one-send-per-reminder claims, safer sign-up of devices. Re-running is fine.

-- One row per phone/browser that turned on notifications.
create table if not exists public.push_subs (
  endpoint    text primary key,
  sub         jsonb not null,
  tz          text not null default 'UTC',
  reminders   jsonb not null default '[]',
  sent        jsonb not null default '{}',
  logged_on   text,
  weighed_on  text,
  owner       uuid default auth.uid(),
  updated_at  timestamptz not null default now()
);
alter table public.push_subs add column if not exists fails int not null default 0;
-- deleting an account deletes its devices too
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'push_subs_owner_fk') then
    delete from public.push_subs where owner is not null and owner not in (select id from auth.users);
    alter table public.push_subs add constraint push_subs_owner_fk foreign key (owner) references auth.users(id) on delete cascade;
  end if;
end $$;
alter table public.push_subs enable row level security;   -- no policies: only the functions below and the server can touch it

-- The notification keys. Made by the reminder server the first time it runs. Nobody can read the private key.
create table if not exists public.push_config (
  id          int primary key check (id = 1),
  public_key  text,
  private_key text
);
alter table public.push_config add column if not exists cron_key text;
alter table public.push_config enable row level security;

create or replace function public.push_public_key() returns text
language sql stable security definer set search_path = public as
$$ select public_key from public.push_config where id = 1 $$;

create or replace function public.push_save(p_sub jsonb, p_tz text, p_rem jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_sub->>'endpoint','') !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|googleapis\.com|mozilla\.com|windows\.com)/' or length(p_sub->>'endpoint') > 800
     or jsonb_typeof(p_rem) <> 'array' or jsonb_array_length(p_rem) > 40 or length(p_rem::text) > 20000 then
    raise exception 'invalid reminder data';
  end if;
  insert into public.push_subs (endpoint, sub, tz, reminders, owner)
  values (p_sub->>'endpoint', p_sub, left(coalesce(p_tz,'UTC'), 60), p_rem, auth.uid())
  on conflict (endpoint) do update
    set sub = excluded.sub, tz = excluded.tz, reminders = excluded.reminders,
        sent = case when public.push_subs.reminders is distinct from excluded.reminders then '{}'::jsonb else public.push_subs.sent end,
        owner = coalesce(excluded.owner, public.push_subs.owner), updated_at = now();
end $$;

-- "Already did it today": skip today's workout or weigh-in reminder.
create or replace function public.push_mark(p_endpoint text, p_kind text, p_day text) returns void
language sql security definer set search_path = public as $$
  update public.push_subs set
    logged_on  = case when p_kind = 'workout' then p_day else logged_on end,
    weighed_on = case when p_kind = 'weigh' then p_day when p_kind = 'unweigh' and weighed_on = p_day then null else weighed_on end
  where endpoint = p_endpoint and p_day ~ '^\d{4}-\d{2}-\d{2}$'
$$;

-- the server claims each reminder before sending it, so two runs can't both send it
create or replace function public.push_claim(p_endpoint text, p_id text, p_date text) returns boolean
language sql security definer set search_path = public as $$
  with u as (
    update public.push_subs set sent = coalesce(sent, '{}'::jsonb) || jsonb_build_object(p_id, p_date)
    where endpoint = p_endpoint and coalesce(sent->>p_id, '') <> p_date
    returning 1)
  select exists (select 1 from u)
$$;
revoke all on function public.push_claim(text, text, text) from public, anon, authenticated;
grant execute on function public.push_claim(text, text, text) to service_role;

create or replace function public.push_remove(p_endpoint text) returns void
language sql security definer set search_path = public as
$$ delete from public.push_subs where endpoint = p_endpoint $$;

revoke all on function public.push_public_key() from public;
revoke all on function public.push_save(jsonb, text, jsonb) from public;
revoke all on function public.push_mark(text, text, text) from public;
revoke all on function public.push_remove(text) from public;
grant execute on function public.push_public_key() to anon, authenticated;
grant execute on function public.push_save(jsonb, text, jsonb) to anon, authenticated;
grant execute on function public.push_mark(text, text, text) to anon, authenticated;
grant execute on function public.push_remove(text) to anon, authenticated;

-- Run the reminder server every 5 minutes.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('liftlog-reminders') where exists (select 1 from cron.job where jobname = 'liftlog-reminders');
select cron.schedule('liftlog-reminders', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://rdjkwsuhmsxytmkaspjb.supabase.co/functions/v1/reminder',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', coalesce((select cron_key from public.push_config where id = 1), '')),
    body := '{}'::jsonb
  )
$$);
