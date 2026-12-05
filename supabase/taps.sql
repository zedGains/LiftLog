-- Anonymous tap counts: which buttons get used on which screen, per day.
-- No user id, no device id, no text people typed. Run this once in the Supabase SQL editor.
create table if not exists public.ui_taps (
  day date not null,
  screen text not null,
  item text not null,
  taps bigint not null default 0,
  people bigint not null default 0,   -- devices that tapped it at least once that day
  primary key (day, screen, item)
);
alter table public.ui_taps enable row level security;   -- no policies: nobody reads it directly

create or replace function public.ui_tap_add(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare r jsonb; k int := 0; n int; f int;
begin
  if p is null or jsonb_typeof(p) <> 'array' then return; end if;
  for r in select * from jsonb_array_elements(p) loop
    k := k + 1; exit when k > 300;
    if jsonb_typeof(r) <> 'object'
       or coalesce(r->>'s','') !~ '^[a-z0-9:_-]{1,40}$'
       or coalesce(r->>'i','') !~ '^[#@.][A-Za-z0-9_-]{1,60}$'
       or coalesce(r->>'n','') !~ '^[0-9]{1,4}$' then continue; end if;
    n := least(greatest((r->>'n')::int, 1), 500);
    f := case when r->>'f' = '1' then 1 else 0 end;
    insert into public.ui_taps(day, screen, item, taps, people)
      values (current_date, r->>'s', r->>'i', n, f)
      on conflict (day, screen, item) do update
        set taps = ui_taps.taps + excluded.taps, people = ui_taps.people + excluded.people;
  end loop;
end $$;
revoke all on function public.ui_tap_add(jsonb) from public;
grant execute on function public.ui_tap_add(jsonb) to anon, authenticated;

-- Owner only: totals for the last N days, most used first.
create or replace function public.admin_taps(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('s', screen, 'i', item, 'taps', t, 'people', pp) order by t desc), '[]'::jsonb)
    into r
    from (select screen, item, sum(taps) t, sum(people) pp from public.ui_taps
          where day > current_date - greatest(1, least(coalesce(p_days, 30), 400))
          group by screen, item) x;
  return r;
end $$;
revoke all on function public.admin_taps(int) from public, anon;
grant execute on function public.admin_taps(int) to authenticated;
