-- TOOFY SANTACON: run this entire script in Supabase > SQL Editor.
-- Before using the site, enable Anonymous Sign-Ins:
-- Authentication > Providers (or Sign In / Providers) > Anonymous.

create table if not exists public.participants (
  id uuid primary key references auth.users (id) on delete cascade,
  name varchar(15) not null,
  score integer not null default 0,
  created_at timestamptz not null default now(),
  constraint participants_name_not_blank check (length(btrim(name)) between 1 and 15)
);

-- Names are unique regardless of capitalization or leading/trailing spaces.
create unique index if not exists participants_name_unique_ci
  on public.participants (lower(btrim(name)));

alter table public.participants enable row level security;

-- Everyone can see the list, but each anonymous user can add/delete only their own row.
drop policy if exists "Anyone can view participants" on public.participants;
create policy "Anyone can view participants"
  on public.participants for select
  to anon, authenticated
  using (true);

drop policy if exists "Users can add their own participant row" on public.participants;
create policy "Users can add their own participant row"
  on public.participants for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "Users can remove their own participant row" on public.participants;
create policy "Users can remove their own participant row"
  on public.participants for delete
  to authenticated
  using (id = auth.uid());

-- Intentionally no direct UPDATE policy. Scores change through this function,
-- which always applies the action to the currently signed-in anonymous user.
create or replace function public.apply_action(p_action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_delta integer;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'You must be signed in to score an action.';
  end if;

  v_delta := case p_action
    when 'finish_drink' then 2
    when 'split_g' then 1
    when 'take_shot' then 3
    when 'buy_drink' then 2
    when 'smoke_cig' then 1
    when 'phone_number' then 6
    when 'make_out' then 8
    when 'drunk_text' then 4
    when 'let_snow' then 7
    when 'puke' then -5
    when 'slip_trip_fall' then -3
    when 'altercation' then -7
    else null
  end;

  if v_delta is null then
    raise exception 'Unknown action.';
  end if;

  update public.participants
     set score = score + v_delta
   where id = v_user_id;

  if not found then
    raise exception 'Add your name to Santa''s list before scoring.';
  end if;
end;
$$;

revoke all on function public.apply_action(text) from public;
grant execute on function public.apply_action(text) to authenticated;

grant select, insert, delete on public.participants to anon, authenticated;

-- Enable live updates for the participant list. This block is safe to rerun.
do $$
begin
  if not exists (
    select 1
      from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'participants'
  ) then
    alter publication supabase_realtime add table public.participants;
  end if;
end
$$;
