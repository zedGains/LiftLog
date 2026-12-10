-- LiftLog Coach: a daily question limit for each signed-in person.
-- Run this once in the Supabase SQL editor. It is safe to run again.
create table if not exists public.coach_usage (
  user_id uuid not null,
  day date not null,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.coach_usage enable row level security;   -- no policies: phones can never read or change it

-- Counts one question for this person today. Returns how many are left today, or -1 if they are out.
-- Only the coach function (service role) may call it. The day rolls over at midnight UTC.
create or replace function public.coach_take(p_user uuid, p_limit int)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into public.coach_usage (user_id, day, n) values (p_user, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set n = public.coach_usage.n + 1 where public.coach_usage.n < p_limit
  returning n into v;
  if v is null then return -1; end if;
  return p_limit - v;
end $$;

-- Gives a question back when the AI could not answer (so a failure does not use up a question).
create or replace function public.coach_refund(p_user uuid)
returns void language sql security definer set search_path = public as $$
  update public.coach_usage set n = greatest(n - 1, 0) where user_id = p_user and day = (now() at time zone 'utc')::date;
$$;

revoke all on function public.coach_take(uuid, int) from public, anon, authenticated;
revoke all on function public.coach_refund(uuid) from public, anon, authenticated;
grant execute on function public.coach_take(uuid, int) to service_role;
grant execute on function public.coach_refund(uuid) to service_role;

-- Old rows are not needed; this keeps the table tiny (optional, run by hand now and then):
-- delete from public.coach_usage where day < (now() at time zone 'utc')::date - 30;
