-- =====================================================================
-- StudyQuest schema. Run once in the Supabase SQL editor.
-- Game days are IST calendar dates. A day closes at 05:30 IST (00:00 UTC).
-- =====================================================================

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  avatar_seed text not null,
  total_exp int not null default 0 check (total_exp >= 0),
  current_streak int not null default 0 check (current_streak >= 0),
  longest_streak int not null default 0 check (longest_streak >= 0),
  streak_shields int not null default 0 check (streak_shields between 0 and 2),
  last_log_date date,
  -- Bookkeeping: last missed day already settled (shield spent or streak broken).
  -- Guarantees the cron job and the log endpoint never penalise the same day twice.
  penalized_through date,
  created_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[A-Za-z0-9_]{3,20}$')
);
create unique index if not exists profiles_username_lower_idx on public.profiles (lower(username));

create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  log_date date not null,
  study_hours numeric(4, 2) not null check (study_hours >= 0 and study_hours <= 24),
  entertainment_hours numeric(4, 2) not null check (entertainment_hours >= 0 and entertainment_hours <= 24),
  exp_delta int not null,
  streak_after int not null default 0,
  note text check (note is null or char_length(note) <= 280),
  created_at timestamptz not null default now(),
  unique (user_id, log_date)
);
create index if not exists daily_logs_date_idx on public.daily_logs (log_date);

-- System events: shields spent and streaks broken (by the daily job or a low-study log).
create table if not exists public.system_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_date date not null,
  kind text not null check (kind in ('shield_used', 'streak_broken')),
  exp_delta int not null default 0,
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists system_events_user_idx on public.system_events (user_id, created_at);

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.daily_logs enable row level security;
alter table public.system_events enable row level security;

drop policy if exists "profiles_read_all" on public.profiles;
create policy "profiles_read_all" on public.profiles for select to authenticated using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "logs_read_all" on public.daily_logs;
create policy "logs_read_all" on public.daily_logs for select to authenticated using (true);

drop policy if exists "logs_update_own_note" on public.daily_logs;
create policy "logs_update_own_note" on public.daily_logs for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "events_read_all" on public.system_events;
create policy "events_read_all" on public.system_events for select to authenticated using (true);

-- Column-level privileges. Players may edit their own username/avatar and the note on their own logs.
-- EXP, streaks, shields and log rows can only be written by the server (service role) through
-- apply_daily_log(), so nobody can cheat through the public API.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (username, avatar_seed) on public.profiles to authenticated;

revoke all on public.daily_logs from anon, authenticated;
grant select on public.daily_logs to authenticated;
grant update (note) on public.daily_logs to authenticated;

revoke all on public.system_events from anon, authenticated;
grant select on public.system_events to authenticated;

-- ---------- Profile creation on sign-up ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_fallback text := 'player_' || substr(replace(new.id::text, '-', ''), 1, 8);
begin
  v_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'username', '')), '');
  if v_name is null or v_name !~ '^[A-Za-z0-9_]{3,20}$' then
    v_name := v_fallback;
  end if;
  begin
    insert into public.profiles (id, username, avatar_seed) values (new.id, v_name, v_name);
  exception when unique_violation then
    insert into public.profiles (id, username, avatar_seed) values (new.id, v_fallback, v_fallback);
  end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.username_available(p_username text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(p_username));
$$;
grant execute on function public.username_available(text) to anon, authenticated;

-- ---------- Game logic ----------

-- Settles every unlogged day up to and including p_upto: spends a Streak Shield if the player
-- has one, otherwise resets the streak and deducts 150 EXP (floored at 0).
create or replace function public.settle_missed_days(p_user_id uuid, p_upto date)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.profiles%rowtype;
  v_day date;
  v_streak int;
  v_shields int;
  v_total int;
  v_count int := 0;
begin
  select * into p from public.profiles where id = p_user_id for update;
  if not found or p.last_log_date is null then
    return 0;
  end if;

  v_day := greatest(p.last_log_date, coalesce(p.penalized_through, p.last_log_date)) + 1;
  if v_day > p_upto then
    return 0;
  end if;

  v_streak := p.current_streak;
  v_shields := p.streak_shields;
  v_total := p.total_exp;

  while v_day <= p_upto loop
    if v_shields > 0 then
      v_shields := v_shields - 1;
      insert into public.system_events (user_id, event_date, kind, exp_delta, message)
      values (p_user_id, v_day, 'shield_used', 0,
        'No log for ' || to_char(v_day, 'Mon DD') || '. A Streak Shield protected your streak.');
      v_count := v_count + 1;
    elsif v_streak > 0 or v_total > 0 then
      insert into public.system_events (user_id, event_date, kind, exp_delta, message)
      values (p_user_id, v_day, 'streak_broken', -150,
        'No log for ' || to_char(v_day, 'Mon DD') || '. Streak reset and 150 EXP lost.');
      v_streak := 0;
      v_total := greatest(0, v_total - 150);
      v_count := v_count + 1;
    end if;
    v_day := v_day + 1;
  end loop;

  update public.profiles
     set current_streak = v_streak,
         streak_shields = v_shields,
         total_exp = v_total,
         penalized_through = p_upto
   where id = p_user_id;

  return v_count;
end;
$$;

-- Atomic daily log submission. Locks the profile row, validates the date window,
-- settles skipped days, applies the EXP/streak/shield formulas and writes everything in one transaction.
create or replace function public.apply_daily_log(
  p_user_id uuid,
  p_log_date date,
  p_study numeric,
  p_ent numeric,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_today date := (v_now at time zone 'Asia/Kolkata')::date;
  v_utc_today date := (v_now at time zone 'UTC')::date;
  p public.profiles%rowtype;
  v_study numeric;
  v_ent numeric;
  v_qualified boolean;
  v_streak int;
  v_shields int;
  v_longest int;
  v_total int;
  v_mult numeric := 1;
  v_study_exp numeric;
  v_ent_penalty numeric;
  v_break_penalty numeric := 0;
  v_delta int;
  v_shield_used boolean := false;
  v_shield_earned boolean := false;
  v_broken boolean := false;
  v_note text := nullif(left(trim(coalesce(p_note, '')), 280), '');
begin
  if p_study is null or p_ent is null or p_study < 0 or p_study > 24 or p_ent < 0 or p_ent > 24 then
    raise exception 'INVALID_HOURS';
  end if;
  v_study := round(p_study, 2);
  v_ent := round(p_ent, 2);

  -- Today (IST), or yesterday while it is still before 05:30 IST (00:00 UTC).
  if p_log_date is null
     or not (p_log_date = v_today or (p_log_date = v_today - 1 and p_log_date >= v_utc_today)) then
    raise exception 'DATE_NOT_ALLOWED';
  end if;

  select * into p from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  if exists (select 1 from public.daily_logs where user_id = p_user_id and log_date = p_log_date) then
    raise exception 'DUPLICATE_LOG';
  end if;
  if p.last_log_date is not null and p_log_date < p.last_log_date then
    raise exception 'OUT_OF_ORDER';
  end if;

  -- Any day skipped before this one is settled first (shield or streak break).
  perform public.settle_missed_days(p_user_id, p_log_date - 1);
  select * into p from public.profiles where id = p_user_id;

  v_streak := p.current_streak;
  v_shields := p.streak_shields;
  v_longest := p.longest_streak;
  v_qualified := v_study >= 2.0;

  if v_qualified then
    v_streak := v_streak + 1;
    v_mult := 1 + least(v_streak * 0.05, 0.50);
    v_study_exp := v_study * 100 * v_mult;
    v_longest := greatest(v_longest, v_streak);
    if v_streak % 7 = 0 and v_shields < 2 then
      v_shields := v_shields + 1;
      v_shield_earned := true;
    end if;
  else
    v_study_exp := v_study * 100;
    if v_shields > 0 then
      v_shields := v_shields - 1;
      v_shield_used := true;
    else
      v_streak := 0;
      v_break_penalty := 150;
      v_broken := true;
    end if;
  end if;

  v_ent_penalty := greatest(0, (v_ent - 2.0) * 75);
  v_delta := round(v_study_exp - v_ent_penalty - v_break_penalty)::int;
  v_total := greatest(0, p.total_exp + v_delta);

  insert into public.daily_logs (user_id, log_date, study_hours, entertainment_hours, exp_delta, streak_after, note)
  values (p_user_id, p_log_date, v_study, v_ent, v_delta, v_streak, v_note);

  -- Informational events. Their exp_delta is 0 because the log row already carries the penalty.
  if v_shield_used then
    insert into public.system_events (user_id, event_date, kind, exp_delta, message)
    values (p_user_id, p_log_date, 'shield_used', 0,
      'Under 2h of study on ' || to_char(p_log_date, 'Mon DD') || '. A Streak Shield protected your streak.');
  elsif v_broken then
    insert into public.system_events (user_id, event_date, kind, exp_delta, message)
    values (p_user_id, p_log_date, 'streak_broken', 0,
      'Under 2h of study on ' || to_char(p_log_date, 'Mon DD') || '. Streak reset and 150 EXP lost.');
  end if;

  update public.profiles
     set total_exp = v_total,
         current_streak = v_streak,
         longest_streak = v_longest,
         streak_shields = v_shields,
         last_log_date = p_log_date
   where id = p_user_id;

  return jsonb_build_object(
    'exp_delta', v_delta,
    'total_exp', v_total,
    'current_streak', v_streak,
    'longest_streak', v_longest,
    'streak_shields', v_shields,
    'qualified', v_qualified,
    'multiplier', v_mult,
    'study_exp', round(v_study_exp),
    'entertainment_penalty', round(v_ent_penalty),
    'break_penalty', v_break_penalty,
    'shield_used', v_shield_used,
    'shield_earned', v_shield_earned,
    'streak_broken', v_broken
  );
end;
$$;

-- Daily job: settles every closed day that has no log, for every player.
create or replace function public.run_daily_reset()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_closed date := (now() at time zone 'UTC')::date - 1;
  r record;
  v_players int := 0;
  v_events int := 0;
begin
  for r in
    select id from public.profiles
     where last_log_date is not null
       and greatest(last_log_date, coalesce(penalized_through, last_log_date)) < v_closed
     order by id
  loop
    v_events := v_events + public.settle_missed_days(r.id, v_closed);
    v_players := v_players + 1;
  end loop;
  return jsonb_build_object('closed_through', v_closed, 'players_checked', v_players, 'events', v_events);
end;
$$;

revoke all on function public.settle_missed_days(uuid, date) from public, anon, authenticated;
revoke all on function public.apply_daily_log(uuid, date, numeric, numeric, text) from public, anon, authenticated;
revoke all on function public.run_daily_reset() from public, anon, authenticated;
grant execute on function public.settle_missed_days(uuid, date) to service_role;
grant execute on function public.apply_daily_log(uuid, date, numeric, numeric, text) to service_role;
grant execute on function public.run_daily_reset() to service_role;

-- ---------- Leaderboard / analytics view ----------
create or replace view public.player_stats
with (security_invoker = true) as
select
  p.id,
  p.username,
  p.avatar_seed,
  p.total_exp,
  p.current_streak,
  p.longest_streak,
  p.streak_shields,
  p.last_log_date,
  coalesce(sum(l.study_hours), 0)::numeric as total_study_hours,
  coalesce(sum(l.entertainment_hours), 0)::numeric as total_entertainment_hours,
  count(l.id)::int as days_logged,
  coalesce(avg(l.study_hours), 0)::numeric as avg_study_hours,
  coalesce(avg(l.entertainment_hours), 0)::numeric as avg_entertainment_hours,
  coalesce(
    sum(l.study_hours) filter (where l.log_date >= ((now() at time zone 'Asia/Kolkata')::date - 6)),
    0
  )::numeric as study_hours_7d
from public.profiles p
left join public.daily_logs l on l.user_id = p.id
group by p.id;

revoke all on public.player_stats from anon;
grant select on public.player_stats to authenticated;
