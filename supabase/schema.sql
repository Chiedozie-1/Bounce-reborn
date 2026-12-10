-- =====================================================================
--  Bounce Reborn: analytics database (Supabase / PostgreSQL)
--  Paste this whole file into Supabase > SQL Editor > New query > Run.
--  It is safe to run more than once (it will not delete your data).
-- =====================================================================

-- ---------- 1. TABLES ------------------------------------------------

-- One row per player (anonymous random ID created on the player's device).
create table if not exists public.players (
  id                uuid primary key,
  name              text,
  created_at        timestamptz not null default now(),
  first_seen_day    date        not null default (timezone('utc', now()))::date,
  last_seen_at      timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  country           text,
  device            text,          -- mobile / tablet / desktop
  os                text,
  browser           text,
  is_pwa            boolean     not null default false,   -- opened as an installed app
  app_version       text,
  lang              text,
  screen            text,
  sessions_count    int         not null default 0,
  play_seconds      bigint      not null default 0,       -- total active play time
  worlds_cleared    int         not null default 0,
  stars             int         not null default 0,
  rings             int         not null default 0,
  kills             int         not null default 0,
  deaths            int         not null default 0,
  wins              int         not null default 0,
  flawless          int         not null default 0,
  boxes_opened      int         not null default 0,
  trophies_claimed  int         not null default 0,
  journey_claimed   int         not null default 0,
  daily_done        int         not null default 0,
  balance           bigint      not null default 0,
  spent             bigint      not null default 0,
  login_streak      int         not null default 0,
  best_streak       int         not null default 0,
  rank_index        int         not null default 0,
  owned_count       int         not null default 0
);

-- One row per play session (a visit; a new one starts after 30 min away).
create table if not exists public.sessions (
  id            uuid primary key,
  player_id     uuid not null references public.players(id) on delete cascade,
  started_at    timestamptz not null default now(),
  day           date        not null default (timezone('utc', now()))::date,
  last_ping_at  timestamptz not null default now(),
  seconds       int         not null default 0,           -- active seconds in this session
  is_pwa        boolean     not null default false
);

-- One row per game event (level won, trophy claimed, purchase, error ...).
create table if not exists public.events (
  id          bigint generated always as identity primary key,
  player_id   uuid not null references public.players(id) on delete cascade,
  eid         text not null,                                -- id made by the game (stops duplicates)
  type        text not null,
  level       int,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  unique (player_id, eid)
);

create index if not exists players_last_seen_idx  on public.players (last_seen_at desc);
create index if not exists players_first_day_idx  on public.players (first_seen_day);
create index if not exists sessions_day_idx       on public.sessions (day);
create index if not exists sessions_player_day_idx on public.sessions (player_id, day);
create index if not exists events_type_time_idx   on public.events (type, created_at desc);
create index if not exists events_level_idx       on public.events (level, type) where level is not null;
create index if not exists events_player_time_idx on public.events (player_id, created_at desc);

-- ---------- 2. SECURITY ----------------------------------------------
-- Lock the tables down: nobody can read or write them with the public
-- (anon) key. Only your Vercel server, using the secret service key, can.
alter table public.players  enable row level security;
alter table public.sessions enable row level security;
alter table public.events   enable row level security;
revoke all on public.players, public.sessions, public.events from anon, authenticated;
-- Newer Supabase projects do not give your server key access to new tables automatically,
-- so grant it explicitly (this is what the admin portal's Players list needs).
grant usage on schema public to service_role;
grant select, insert, update, delete on public.players, public.sessions, public.events to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------- 3. INGEST: called by /api/track every time the game reports ----
create or replace function public.ingest(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pid   uuid  := (p->>'pid')::uuid;
  v_sid   uuid  := nullif(p->>'sid', '')::uuid;
  pr      jsonb := coalesce(p->'profile', '{}'::jsonb);
  v_secs  int   := least(greatest(coalesce((p #>> '{session,s}')::int, 0), 0), 86400);
  v_pwa   boolean := coalesce((p->>'pwa')::boolean, false);
  v_start timestamptz;
  old_secs int;
  new_secs int;
  v_exists boolean;
  e       jsonb;
  ts      timestamptz;
begin
  -- 3a. player row (create or refresh)
  insert into players as pl (
    id, name, country, device, os, browser, is_pwa, app_version, lang, screen,
    worlds_cleared, stars, rings, kills, deaths, wins, flawless, boxes_opened,
    trophies_claimed, journey_claimed, daily_done, balance, spent,
    login_streak, best_streak, rank_index, owned_count
  ) values (
    v_pid, nullif(left(pr->>'name', 24), ''), p->>'country', p->>'device', p->>'os', p->>'browser',
    v_pwa, left(p->>'v', 16), left(p->>'lang', 16), left(p->>'screen', 16),
    coalesce((pr->>'worlds')::int, 0), coalesce((pr->>'stars')::int, 0), coalesce((pr->>'rings')::int, 0),
    coalesce((pr->>'kills')::int, 0), coalesce((pr->>'deaths')::int, 0), coalesce((pr->>'wins')::int, 0),
    coalesce((pr->>'flawless')::int, 0), coalesce((pr->>'boxes')::int, 0),
    coalesce((pr->>'trophies')::int, 0), coalesce((pr->>'journey')::int, 0), coalesce((pr->>'daily')::int, 0),
    coalesce((pr->>'balance')::bigint, 0), coalesce((pr->>'spent')::bigint, 0),
    coalesce((pr->>'streak')::int, 0), coalesce((pr->>'best')::int, 0),
    coalesce((pr->>'rank')::int, 0), coalesce((pr->>'owned')::int, 0)
  )
  on conflict (id) do update set
    name             = coalesce(excluded.name, pl.name),
    country          = coalesce(excluded.country, pl.country),
    device           = coalesce(excluded.device, pl.device),
    os               = coalesce(excluded.os, pl.os),
    browser          = coalesce(excluded.browser, pl.browser),
    is_pwa           = pl.is_pwa or excluded.is_pwa,
    app_version      = coalesce(excluded.app_version, pl.app_version),
    lang             = coalesce(excluded.lang, pl.lang),
    screen           = coalesce(excluded.screen, pl.screen),
    worlds_cleared   = case when pr ? 'worlds'   then excluded.worlds_cleared   else pl.worlds_cleared   end,
    stars            = case when pr ? 'stars'    then excluded.stars            else pl.stars            end,
    rings            = case when pr ? 'rings'    then excluded.rings            else pl.rings            end,
    kills            = case when pr ? 'kills'    then excluded.kills            else pl.kills            end,
    deaths           = case when pr ? 'deaths'   then excluded.deaths           else pl.deaths           end,
    wins             = case when pr ? 'wins'     then excluded.wins             else pl.wins             end,
    flawless         = case when pr ? 'flawless' then excluded.flawless         else pl.flawless         end,
    boxes_opened     = case when pr ? 'boxes'    then excluded.boxes_opened     else pl.boxes_opened     end,
    trophies_claimed = case when pr ? 'trophies' then excluded.trophies_claimed else pl.trophies_claimed end,
    journey_claimed  = case when pr ? 'journey'  then excluded.journey_claimed  else pl.journey_claimed  end,
    daily_done       = case when pr ? 'daily'    then excluded.daily_done       else pl.daily_done       end,
    balance          = case when pr ? 'balance'  then excluded.balance          else pl.balance          end,
    spent            = case when pr ? 'spent'    then excluded.spent            else pl.spent            end,
    login_streak     = case when pr ? 'streak'   then excluded.login_streak     else pl.login_streak     end,
    best_streak      = case when pr ? 'best'     then excluded.best_streak      else pl.best_streak      end,
    rank_index       = case when pr ? 'rank'     then excluded.rank_index       else pl.rank_index       end,
    owned_count      = case when pr ? 'owned'    then excluded.owned_count      else pl.owned_count      end,
    last_seen_at     = now(),
    updated_at       = now();

  -- 3b. session row (active seconds only ever go up)
  if v_sid is not null then
    v_start := least(now(), greatest(now() - interval '2 days',
                 to_timestamp(coalesce((p #>> '{session,st}')::numeric, 0) / 1000.0)));
    if (p #>> '{session,st}') is null then v_start := now(); end if;

    select seconds into old_secs from sessions where id = v_sid and player_id = v_pid;
    v_exists := found;
    -- a session cannot have more active seconds than the time that has passed (+2 min grace)
    new_secs := least(v_secs, greatest(0, extract(epoch from (now() - coalesce(
                  (select started_at from sessions where id = v_sid), v_start)))::int + 120));
    if not v_exists then
      insert into sessions (id, player_id, started_at, day, last_ping_at, seconds, is_pwa)
      values (v_sid, v_pid, v_start, (timezone('utc', v_start))::date, now(), new_secs, v_pwa)
      on conflict (id) do nothing;
      if found then
        update players set sessions_count = sessions_count + 1,
                           play_seconds = play_seconds + new_secs
         where id = v_pid;
      end if;
    elsif new_secs > old_secs then
      update sessions set seconds = new_secs, last_ping_at = now(), is_pwa = is_pwa or v_pwa where id = v_sid;
      update players set play_seconds = play_seconds + (new_secs - old_secs) where id = v_pid;
    else
      update sessions set last_ping_at = now() where id = v_sid;
    end if;
  end if;

  -- 3c. events (duplicates are ignored)
  for e in select * from jsonb_array_elements(coalesce(p->'events', '[]'::jsonb)) loop
    if (e->>'ts') is null then ts := now();
    else ts := least(now(), greatest(now() - interval '3 days', to_timestamp((e->>'ts')::numeric / 1000.0)));
    end if;
    insert into events (player_id, eid, type, level, data, created_at)
    values (v_pid, left(e->>'id', 40), left(e->>'t', 32), nullif(e #>> '{d,l}', '')::int,
            coalesce(e->'d', '{}'::jsonb), ts)
    on conflict (player_id, eid) do nothing;
  end loop;
end;
$$;

-- ---------- 4. ADMIN REPORTS ------------------------------------------
-- All dates are UTC days.
create or replace function public.admin_overview(p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  n      int  := least(greatest(coalesce(p_days, 30), 1), 365);
  today  date := (timezone('utc', now()))::date;
  d0     date := (timezone('utc', now()))::date - (least(greatest(coalesce(p_days, 30), 1), 365) - 1);
  res    jsonb;
begin
  res := jsonb_build_object(
    'generated_at', now(),
    'range_days', n,

    'totals', (select jsonb_build_object(
        'players',           count(*),
        'named',             count(*) filter (where name is not null),
        'new_today',         count(*) filter (where first_seen_day = today),
        'new_7d',            count(*) filter (where first_seen_day > today - 7),
        'new_30d',           count(*) filter (where first_seen_day > today - 30),
        'online_now',        count(*) filter (where last_seen_at > now() - interval '5 minutes'),
        'pwa_players',       count(*) filter (where is_pwa),
        'total_play_hours',  round(coalesce(sum(play_seconds), 0) / 3600.0, 1),
        'avg_play_minutes',  round(coalesce(avg(play_seconds), 0) / 60.0, 1),
        'avg_sessions',      round(coalesce(avg(sessions_count), 0), 1),
        'avg_worlds',        round(coalesce(avg(worlds_cleared), 0), 1),
        'completed_game',    count(*) filter (where worlds_cleared >= 30)
      ) from players),

    'active', jsonb_build_object(
        'dau', (select count(distinct player_id) from sessions where day = today),
        'dau_yesterday', (select count(distinct player_id) from sessions where day = today - 1),
        'wau', (select count(distinct player_id) from sessions where day > today - 7),
        'mau', (select count(distinct player_id) from sessions where day > today - 30)),

    'daily', (select coalesce(jsonb_agg(jsonb_build_object(
          'day', g.day::date,
          'dau', coalesce(s.dau, 0),
          'sessions', coalesce(s.sessions, 0),
          'minutes', coalesce(s.minutes, 0),
          'avg_session_min', coalesce(s.avg_session_min, 0),
          'avg_min_per_player', case when coalesce(s.dau, 0) > 0 then round(s.minutes / s.dau, 1) else 0 end,
          'new_players', coalesce(np.c, 0)) order by g.day), '[]'::jsonb)
        from generate_series(d0::timestamp, today::timestamp, interval '1 day') as g(day)
        left join (select day, count(distinct player_id) dau, count(*) sessions,
                          round(sum(seconds) / 60.0, 1) minutes,
                          round(coalesce(avg(seconds) filter (where seconds >= 5), 0) / 60.0, 2) avg_session_min
                     from sessions where day between d0 and today group by day) s on s.day = g.day::date
        left join (select first_seen_day d, count(*) c from players
                    where first_seen_day between d0 and today group by 1) np on np.d = g.day::date),

    'session', (select jsonb_build_object(
          'count', count(*),
          'avg_seconds', round(coalesce(avg(seconds) filter (where seconds >= 5), 0)),
          'median_seconds', round(coalesce(percentile_cont(0.5) within group (order by seconds) filter (where seconds >= 5), 0)::numeric),
          'p90_seconds', round(coalesce(percentile_cont(0.9) within group (order by seconds) filter (where seconds >= 5), 0)::numeric))
        from sessions where day between d0 and today),

    'avg_daily_minutes', (select round(coalesce(avg(s), 0) / 60.0, 1) from (
          select sum(seconds) s from sessions where day between d0 and today group by player_id, day) x),

    'retention', (select coalesce(jsonb_object_agg('d' || k, jsonb_build_object(
          'cohort', c.cohort, 'retained', c.ret,
          'pct', case when c.cohort > 0 then round(100.0 * c.ret / c.cohort, 1) end)), '{}'::jsonb)
        from unnest(array[1, 3, 7, 14, 30]) as k,
        lateral (select count(*) cohort,
                        count(*) filter (where exists (select 1 from sessions s
                                          where s.player_id = p.id and s.day = p.first_seen_day + k)) ret
                   from players p where p.first_seen_day <= today - k) c),

    'returning_pct', (select case when count(*) > 0
          then round(100.0 * count(*) filter (where sessions_count > 1) / count(*), 1) end from players),

    'cohorts', (with c as materialized (
                     select first_seen_day as cday, count(*) as size
                       from players where first_seen_day >= today - 9 group by 1),
                   r as materialized (
                     select p.first_seen_day as cday, (s.day - p.first_seen_day) as k, count(distinct s.player_id) as cnt
                       from players p join sessions s on s.player_id = p.id
                      where p.first_seen_day >= today - 9
                        and s.day between p.first_seen_day + 1 and p.first_seen_day + 7
                      group by 1, 2)
                 select coalesce(jsonb_agg(jsonb_build_object(
                          'day', g.day::date,
                          'size', coalesce(c.size, 0),
                          'retention', (select jsonb_agg(case when g.day::date + ks.k <= today
                                                         then round(100.0 * coalesce(r.cnt, 0) / nullif(c.size, 0)) end order by ks.k)
                                          from generate_series(1, 7) as ks(k)
                                          left join r on r.cday = g.day::date and r.k = ks.k))
                          order by g.day desc), '[]'::jsonb)
                   from generate_series((today - 9)::timestamp, today::timestamp, interval '1 day') as g(day)
                   left join c on c.cday = g.day::date),

    'funnel', (select jsonb_build_array(
          jsonb_build_object('step', 'Opened the game',     'n', count(*)),
          jsonb_build_object('step', 'Entered a name',      'n', count(*) filter (where name is not null)),
          jsonb_build_object('step', 'Started World 1',     'n', (select count(distinct player_id) from events where type = 'level_start' and level = 1 and not (data ? 'dy'))),
          jsonb_build_object('step', 'Cleared World 1',     'n', count(*) filter (where worlds_cleared >= 1)),
          jsonb_build_object('step', 'Came back (2+ visits)', 'n', count(*) filter (where sessions_count > 1)),
          jsonb_build_object('step', 'Cleared 5 worlds',    'n', count(*) filter (where worlds_cleared >= 5)),
          jsonb_build_object('step', 'Cleared 10 worlds',   'n', count(*) filter (where worlds_cleared >= 10)),
          jsonb_build_object('step', 'Cleared 20 worlds',   'n', count(*) filter (where worlds_cleared >= 20)),
          jsonb_build_object('step', 'Finished all 30',     'n', count(*) filter (where worlds_cleared >= 30)))
        from players),

    'levels', (select coalesce(jsonb_agg(row_to_json(r) order by r.level), '[]'::jsonb) from (
          select level,
                 count(*) filter (where type = 'level_start') as starts,
                 count(*) filter (where type = 'level_win')   as wins,
                 count(*) filter (where type = 'level_death') as deaths,
                 count(distinct player_id) filter (where type = 'level_start') as players,
                 count(distinct player_id) filter (where type = 'level_win')   as winners,
                 round(avg((data->>'t')::numeric) filter (where type = 'level_win'), 1) as avg_time,
                 round(avg((data->>'st')::numeric) filter (where type = 'level_win'), 2) as avg_stars,
                 round(avg((data->>'d')::numeric) filter (where type = 'level_win'), 2) as avg_falls_in_win
            from events
           where level between 1 and 30 and type in ('level_start', 'level_win', 'level_death') and not (data ? 'dy')
           group by level) r),

    'world_distribution', (select coalesce(jsonb_agg(jsonb_build_object('worlds', worlds_cleared, 'players', c) order by worlds_cleared), '[]'::jsonb)
          from (select worlds_cleared, count(*) c from players group by 1) x),

    'ranks', (select coalesce(jsonb_agg(jsonb_build_object('rank', rank_index, 'players', c) order by rank_index), '[]'::jsonb)
          from (select rank_index, count(*) c from players group by 1) x),

    'events', (select coalesce(jsonb_object_agg(type, c), '{}'::jsonb)
          from (select type, count(*) c from events where created_at >= d0::timestamptz group by type) x),

    'events_daily', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'type', type, 'n', c) order by day), '[]'::jsonb)
          from (select (timezone('utc', created_at))::date as day, type, count(*) c
                  from events where created_at >= d0::timestamptz
                   and type in ('login_claim', 'trophy_claim', 'journey_claim', 'box_open', 'purchase', 'daily_complete')
                 group by 1, 2) x),

    'login_days', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'n', c) order by d), '[]'::jsonb)
          from (select (data->>'day')::int d, count(*) c from events
                 where type = 'login_claim' and data ? 'day' group by 1) x),

    'top_trophies', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'n', c) order by c desc), '[]'::jsonb)
          from (select data->>'id' id, count(*) c from events where type = 'trophy_claim' group by 1 order by 2 desc limit 50) x),

    'top_purchases', (select coalesce(jsonb_agg(jsonb_build_object('item', item, 'n', c, 'bc', bc) order by c desc), '[]'::jsonb)
          from (select data->>'item' item, count(*) c, coalesce(sum((data->>'price')::bigint), 0) bc
                  from events where type = 'purchase' group by 1 order by 2 desc limit 30) x),

    'streaks', (select coalesce(jsonb_agg(jsonb_build_object('streak', login_streak, 'players', c) order by login_streak), '[]'::jsonb)
          from (select login_streak, count(*) c from players group by 1) x),

    'economy', (select jsonb_build_object(
          'total_balance', coalesce(sum(balance), 0),
          'avg_balance', round(coalesce(avg(balance), 0)),
          'median_balance', round(coalesce(percentile_cont(0.5) within group (order by balance), 0)::numeric),
          'total_spent', coalesce(sum(spent), 0),
          'boxes_opened', coalesce(sum(boxes_opened), 0),
          'avg_trophies', round(coalesce(avg(trophies_claimed), 0), 1)) from players),

    'devices',   (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', c) order by c desc), '[]'::jsonb)
          from (select coalesce(device, 'unknown') k, count(*) c from players group by 1) x),
    'os',        (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', c) order by c desc), '[]'::jsonb)
          from (select coalesce(os, 'unknown') k, count(*) c from players group by 1) x),
    'browsers',  (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', c) order by c desc), '[]'::jsonb)
          from (select coalesce(browser, 'unknown') k, count(*) c from players group by 1) x),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', c) order by c desc), '[]'::jsonb)
          from (select coalesce(country, '??') k, count(*) c from players group by 1 order by 2 desc limit 20) x),
    'versions',  (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', c) order by c desc), '[]'::jsonb)
          from (select coalesce(app_version, 'unknown') k, count(*) c from players group by 1 order by 2 desc limit 10) x),

    'errors', (select coalesce(jsonb_agg(jsonb_build_object('msg', m, 'n', c, 'last', last_at) order by c desc), '[]'::jsonb)
          from (select data->>'m' m, count(*) c, max(created_at) last_at from events
                 where type = 'error' and created_at >= d0::timestamptz group by 1 order by 2 desc limit 15) x)
  );
  return res;
end;
$$;

-- Where do players fall in one level? (counts per 100-pixel stretch)
create or replace function public.admin_level(p_level int)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'level', p_level,
    'death_buckets', (select coalesce(jsonb_agg(jsonb_build_object('b', b, 'n', c) order by b), '[]'::jsonb)
        from (select ((data->>'x')::int / 100) b, count(*) c from events
               where type = 'level_death' and level = p_level and data ? 'x' and not (data ? 'dy')
               group by 1) x),
    'quit_count', (select count(*) from events where type = 'level_quit' and level = p_level and not (data ? 'dy')),
    'fastest', (select min((data->>'t')::numeric) from events where type = 'level_win' and level = p_level and not (data ? 'dy')),
    'median_time', (select round(percentile_cont(0.5) within group (order by (data->>'t')::numeric)::numeric, 1)
                      from events where type = 'level_win' and level = p_level and not (data ? 'dy'))
  );
$$;

-- Only your server (service key) may run these functions
revoke execute on function public.ingest(jsonb)        from public, anon, authenticated;
revoke execute on function public.admin_overview(int)  from public, anon, authenticated;
revoke execute on function public.admin_level(int)     from public, anon, authenticated;
grant  execute on function public.ingest(jsonb)        to service_role;
grant  execute on function public.admin_overview(int)  to service_role;
grant  execute on function public.admin_level(int)     to service_role;
