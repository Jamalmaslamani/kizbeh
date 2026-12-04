-- =====================================================================
-- Kizbeh / كذبة — Supabase schema, security and game logic
-- Run this whole file once in the Supabase SQL editor, then seed.sql.
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists fuzzystrmatch with schema extensions;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  avatar text default 'wink',
  is_admin boolean not null default false,
  free_games_used int not null default 0,
  wallet numeric(8,2) not null default 0,
  notify_prompted boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id serial primary key,
  name text not null unique,
  is_free boolean not null default false,
  is_active boolean not null default true,
  sort int not null default 0
);

create table if not exists public.questions (
  id serial primary key,
  category_id int not null references public.categories(id) on delete cascade,
  text text not null,
  answer text not null,
  accepted text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists questions_category_idx on public.questions(category_id);

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  rounds int not null default 10,
  free_games int not null default 1,
  price_week numeric(6,2) not null default 2,
  price_weekend numeric(6,2) not null default 1.5,
  prize numeric(6,2) not null default 0.5,
  payments_enabled boolean not null default false,
  intro_seconds int not null default 3,
  category_seconds int not null default 20,
  answer_seconds int not null default 60,
  vote_seconds int not null default 30,
  results_seconds int not null default 25,
  max_players int not null default 10
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.offers (
  id serial primary key,
  title text not null,
  subtitle text,
  old_price numeric(6,2),
  new_price numeric(6,2),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  admin_id uuid not null references public.profiles(id) on delete cascade,
  phase text not null default 'lobby'
    check (phase in ('lobby','intro','category','answer','vote','results','final')),
  game_no int not null default 0,
  round int not null default 0,
  total_rounds int not null default 10,
  selected_categories int[] not null default '{}',
  round_category int,
  question_id int references public.questions(id) on delete set null,
  used_questions int[] not null default '{}',
  is_free boolean,
  phase_ends_at timestamptz,
  version int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score int not null default 0,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.round_answers (
  room_id uuid not null references public.rooms(id) on delete cascade,
  game_no int not null,
  round int not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  answer text not null,
  is_correct boolean not null,
  lie text,
  created_at timestamptz not null default now(),
  primary key (room_id, game_no, round, user_id)
);

create table if not exists public.votes (
  room_id uuid not null references public.rooms(id) on delete cascade,
  game_no int not null,
  round int not null,
  voter_id uuid not null references public.profiles(id) on delete cascade,
  option_key text not null,
  created_at timestamptz not null default now(),
  primary key (room_id, game_no, round, voter_id)
);

create table if not exists public.push_subscriptions (
  id serial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id serial primary key,
  title text not null,
  body text not null,
  link text not null default '/',
  audience text not null default 'all' check (audience in ('all','inactive_week','free_used')),
  channels text[] not null default '{push}',
  status text not null default 'draft' check (status in ('draft','scheduled','sent','failed')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  sent_count int not null default 0,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- New user -> profile
-- ---------------------------------------------------------------------

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, nullif(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_member(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.room_players where room_id = p_room and user_id = auth.uid());
$$;

-- Arabic-aware normalisation for comparing typed answers
create or replace function public.norm_ar(t text) returns text
language plpgsql immutable set search_path = pg_catalog as $$
declare s text;
begin
  s := lower(coalesce(t, ''));
  s := regexp_replace(s, '[ً-ٰٟـ]', '', 'g');      -- tashkeel + tatweel
  s := translate(s, 'أإآٱةىؤئ', 'اااايهيوي');
  s := regexp_replace(s, '[^[:alnum:][:space:]]', ' ', 'g');            -- punctuation
  s := regexp_replace(' ' || s || ' ', '\s(ال)', ' ', 'g');              -- leading "ال" of each word
  s := regexp_replace(s, '\s+', '', 'g');
  return s;
end $$;

create or replace function public.answer_matches(p_input text, p_question int) returns boolean
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  q record; inp text; cand text; tol int;
begin
  select answer, accepted into q from public.questions where id = p_question;
  inp := public.norm_ar(p_input);
  if inp = '' then return false; end if;
  foreach cand in array (array[q.answer] || q.accepted) loop
    cand := public.norm_ar(cand);
    if cand = '' then continue; end if;
    if inp = cand then return true; end if;
    tol := case when length(cand) >= 9 then 2 when length(cand) >= 5 then 1 else 0 end;
    if tol > 0 and extensions.levenshtein(left(inp, 250), left(cand, 250)) <= tol then return true; end if;
  end loop;
  return false;
end $$;

-- Current replay price (Jordan time): Thu/Fri weekend price, else weekday price
create or replace function public.current_price() returns numeric
language sql stable security definer set search_path = public as $$
  select case when extract(dow from (now() at time zone 'Asia/Amman')) in (4, 5)
              then price_weekend else price_week end
  from public.settings where id = 1;
$$;

-- Would this user's next game be free?
create or replace function public.next_game_free(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (select free_games_used from public.profiles where id = p_user)
       < (select free_games from public.settings where id = 1);
$$;

-- ---------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.questions enable row level security;
alter table public.settings enable row level security;
alter table public.offers enable row level security;
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.round_answers enable row level security;
alter table public.votes enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notifications enable row level security;

-- profiles: everyone signed in can see names/avatars; users edit only their own safe columns
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (true);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_admin on public.profiles;
create policy profiles_admin on public.profiles for update to authenticated using (public.is_admin());
revoke update on public.profiles from authenticated, anon;
grant update (name, avatar, notify_prompted) on public.profiles to authenticated;

-- categories / settings / offers: public read, admin write
drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select using (true);
drop policy if exists categories_admin on public.categories;
create policy categories_admin on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists offers_read on public.offers;
create policy offers_read on public.offers for select using (true);
drop policy if exists offers_admin on public.offers;
create policy offers_admin on public.offers for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- questions: answers are secret, admin only
drop policy if exists questions_admin on public.questions;
create policy questions_admin on public.questions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- rooms / players: members can read (needed for realtime); writes only through functions
drop policy if exists rooms_member_read on public.rooms;
create policy rooms_member_read on public.rooms for select to authenticated using (public.is_member(id));
drop policy if exists players_member_read on public.room_players;
create policy players_member_read on public.room_players for select to authenticated using (public.is_member(room_id));

-- round_answers / votes: no direct access (functions only)

-- push subscriptions: own rows
drop policy if exists push_own on public.push_subscriptions;
create policy push_own on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- notifications: admin only
drop policy if exists notifications_admin on public.notifications;
create policy notifications_admin on public.notifications for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Realtime: clients listen to room + player changes, then re-read state through get_room_state()
do $$ begin
  begin alter publication supabase_realtime add table public.rooms; exception when others then null; end;
  begin alter publication supabase_realtime add table public.room_players; exception when others then null; end;
end $$;

-- ---------------------------------------------------------------------
-- Game logic (all writes go through these functions)
-- ---------------------------------------------------------------------

create or replace function public._bump(p_room uuid) returns void
language sql security definer set search_path = public as $$
  update public.rooms set version = version + 1 where id = p_room;
$$;

-- Pick a fresh question for the round; returns false when nothing is left
create or replace function public._pick_question(p_room uuid, p_category int) returns boolean
language plpgsql security definer set search_path = public as $$
declare r record; qid int; cat int;
begin
  select * into r from public.rooms where id = p_room;
  select id, category_id into qid, cat from public.questions
   where is_active and category_id = p_category and not (id = any(r.used_questions))
   order by random() limit 1;
  if qid is null then
    select id, category_id into qid, cat from public.questions
     where is_active and category_id = any(r.selected_categories) and not (id = any(r.used_questions))
     order by random() limit 1;
  end if;
  if qid is null then return false; end if;
  update public.rooms set
    round_category = cat, question_id = qid, used_questions = used_questions || qid,
    phase = 'answer',
    phase_ends_at = now() + make_interval(secs => (select answer_seconds from public.settings where id = 1)),
    version = version + 1
  where id = p_room;
  return true;
end $$;

create or replace function public._finish_game(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare top int; prize numeric;
begin
  select max(score) into top from public.room_players where room_id = p_room;
  select s.prize into prize from public.settings s where id = 1;
  if top is not null and top > 0 then
    update public.profiles set wallet = wallet + prize
     where id in (select user_id from public.room_players where room_id = p_room and score = top);
  end if;
  update public.rooms set phase = 'final', phase_ends_at = null, version = version + 1 where id = p_room;
end $$;

create or replace function public._start_round(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.rooms set
    round = round + 1, phase = 'intro', question_id = null, round_category = null,
    phase_ends_at = now() + make_interval(secs => (select intro_seconds from public.settings where id = 1)),
    version = version + 1
  where id = p_room;
end $$;

create or replace function public._enter_category(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.rooms where id = p_room;
  if array_length(r.selected_categories, 1) = 1 then
    if not public._pick_question(p_room, r.selected_categories[1]) then perform public._finish_game(p_room); end if;
  else
    update public.rooms set phase = 'category',
      phase_ends_at = now() + make_interval(secs => (select category_seconds from public.settings where id = 1)),
      version = version + 1
    where id = p_room;
  end if;
end $$;

-- Options shown in the vote: the truth + every player's lie (or wrong answer), merged when identical
create or replace function public._options(p_room uuid) returns table(key text, text text, is_truth boolean, authors uuid[])
language sql stable security definer set search_path = public as $$
  with r as (select * from public.rooms where id = p_room),
  q as (select qq.answer from public.questions qq, r where qq.id = r.question_id),
  own as (
    select a.user_id, case when a.is_correct then a.lie else a.answer end as t, a.created_at
      from public.round_answers a, r
     where a.room_id = r.id and a.game_no = r.game_no and a.round = r.round
  ),
  lies as (
    select 'L:' || public.norm_ar(t) as key, (array_agg(t order by created_at))[1] as text,
           false as is_truth, array_agg(user_id) as authors
      from own where t is not null and public.norm_ar(t) <> ''
     group by public.norm_ar(t)
  )
  select 'T' as key, q.answer as text, true as is_truth, '{}'::uuid[] as authors from q
  union all
  select * from lies;
$$;

create or replace function public._answer_phase_done(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.room_players p
      join public.rooms r on r.id = p.room_id
      left join public.round_answers a
        on a.room_id = r.id and a.game_no = r.game_no and a.round = r.round and a.user_id = p.user_id
     where p.room_id = p_room
       and (a.user_id is null or (a.is_correct and a.lie is null))
  );
$$;

create or replace function public._enter_vote(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.rooms set phase = 'vote',
    phase_ends_at = now() + make_interval(secs => (select vote_seconds from public.settings where id = 1)),
    version = version + 1
  where id = p_room;
end $$;

create or replace function public._enter_results(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.rooms where id = p_room;
  -- +1 for each voter who found the truth
  update public.room_players p set score = score + 1
    from public.votes v
   where v.room_id = p_room and v.game_no = r.game_no and v.round = r.round
     and v.option_key = 'T' and p.room_id = p_room and p.user_id = v.voter_id;
  -- +1 to the author(s) of a lie for each player it fooled
  update public.room_players p set score = score + x.n
    from (
      select unnest(o.authors) as uid, count(v.*)::int as n
        from public._options(p_room) o
        join public.votes v on v.room_id = p_room and v.game_no = r.game_no and v.round = r.round and v.option_key = o.key
       where not o.is_truth
       group by 1
    ) x
   where p.room_id = p_room and p.user_id = x.uid;
  update public.rooms set phase = 'results',
    phase_ends_at = now() + make_interval(secs => (select results_seconds from public.settings where id = 1)),
    version = version + 1
  where id = p_room;
end $$;

create or replace function public._after_results(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.rooms where id = p_room;
  if r.round >= r.total_rounds then perform public._finish_game(p_room);
  else perform public._start_round(p_room); end if;
end $$;

-- ---- Public RPCs ------------------------------------------------------

create or replace function public.create_room() returns text
language plpgsql security definer set search_path = public as $$
declare c text; rid uuid; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if (select coalesce(name, '') from public.profiles where id = uid) = '' then raise exception 'no_name'; end if;
  loop
    c := lpad((floor(random() * 90000) + 10000)::int::text, 5, '0');
    exit when not exists (select 1 from public.rooms where code = c);
  end loop;
  insert into public.rooms (code, admin_id, total_rounds)
  values (c, uid, (select rounds from public.settings where id = 1)) returning id into rid;
  insert into public.room_players (room_id, user_id) values (rid, uid);
  return c;
end $$;

create or replace function public.join_room(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare r record; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if (select coalesce(name, '') from public.profiles where id = uid) = '' then raise exception 'no_name'; end if;
  select * into r from public.rooms where code = trim(p_code);
  if r.id is null then raise exception 'room_not_found'; end if;
  if exists (select 1 from public.room_players where room_id = r.id and user_id = uid) then return r.id; end if;
  if r.phase not in ('lobby', 'final') then raise exception 'game_in_progress'; end if;
  if (select count(*) from public.room_players where room_id = r.id) >= (select max_players from public.settings where id = 1) then
    raise exception 'room_full';
  end if;
  insert into public.room_players (room_id, user_id) values (r.id, uid);
  perform public._bump(r.id);
  return r.id;
end $$;

create or replace function public.set_categories(p_room uuid, p_categories int[]) returns void
language plpgsql security definer set search_path = public as $$
declare r record; free boolean;
begin
  select * into r from public.rooms where id = p_room for update;
  if r.admin_id <> auth.uid() then raise exception 'not_admin'; end if;
  if r.phase not in ('lobby') then raise exception 'wrong_phase'; end if;
  free := public.next_game_free(r.admin_id);
  if exists (
    select 1 from unnest(p_categories) c
     where not exists (select 1 from public.categories k where k.id = c and k.is_active and (k.is_free or not free))
  ) then raise exception 'category_not_allowed'; end if;
  update public.rooms set selected_categories = p_categories, version = version + 1 where id = p_room;
end $$;

create or replace function public.start_game(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record; free boolean; s record;
begin
  select * into r from public.rooms where id = p_room for update;
  if r.admin_id <> auth.uid() then raise exception 'not_admin'; end if;
  if r.phase <> 'lobby' then raise exception 'wrong_phase'; end if;
  if coalesce(array_length(r.selected_categories, 1), 0) = 0 then raise exception 'no_categories'; end if;
  if (select count(*) from public.room_players where room_id = p_room) < 2 then raise exception 'need_players'; end if;
  select * into s from public.settings where id = 1;
  free := public.next_game_free(r.admin_id);
  if free then
    if exists (select 1 from unnest(r.selected_categories) c join public.categories k on k.id = c where not k.is_free) then
      raise exception 'category_not_allowed';
    end if;
    update public.profiles set free_games_used = free_games_used + 1 where id = r.admin_id;
  elsif s.payments_enabled then
    -- TODO(payments): verify a completed payment for this room before starting.
    raise exception 'payment_required';
  end if;
  update public.room_players set score = 0 where room_id = p_room;
  update public.rooms set game_no = game_no + 1, round = 0, used_questions = '{}', is_free = free,
    total_rounds = s.rounds
  where id = p_room;
  perform public._start_round(p_room);
end $$;

create or replace function public.pick_category(p_room uuid, p_category int) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.rooms where id = p_room for update;
  if r.admin_id <> auth.uid() then raise exception 'not_admin'; end if;
  if r.phase <> 'category' then raise exception 'wrong_phase'; end if;
  if not (p_category = any(r.selected_categories)) then raise exception 'category_not_allowed'; end if;
  if not public._pick_question(p_room, p_category) then perform public._finish_game(p_room); end if;
end $$;

create or replace function public.submit_answer(p_room uuid, p_answer text) returns boolean
language plpgsql security definer set search_path = public as $$
declare r record; ok boolean; uid uuid := auth.uid();
begin
  select * into r from public.rooms where id = p_room for update;
  if not public.is_member(p_room) then raise exception 'not_member'; end if;
  if r.phase <> 'answer' then raise exception 'wrong_phase'; end if;
  if length(trim(coalesce(p_answer, ''))) = 0 then raise exception 'empty'; end if;
  if exists (select 1 from public.round_answers where room_id = p_room and game_no = r.game_no and round = r.round and user_id = uid) then
    raise exception 'already_answered';
  end if;
  ok := public.answer_matches(p_answer, r.question_id);
  insert into public.round_answers (room_id, game_no, round, user_id, answer, is_correct)
  values (p_room, r.game_no, r.round, uid, left(trim(p_answer), 80), ok);
  if ok then update public.room_players set score = score + 1 where room_id = p_room and user_id = uid; end if;
  if public._answer_phase_done(p_room) then perform public._enter_vote(p_room); else perform public._bump(p_room); end if;
  return ok;
end $$;

create or replace function public.submit_lie(p_room uuid, p_lie text) returns void
language plpgsql security definer set search_path = public as $$
declare r record; a record; uid uuid := auth.uid();
begin
  select * into r from public.rooms where id = p_room for update;
  if r.phase <> 'answer' then raise exception 'wrong_phase'; end if;
  select * into a from public.round_answers where room_id = p_room and game_no = r.game_no and round = r.round and user_id = uid;
  if a.user_id is null or not a.is_correct then raise exception 'not_allowed'; end if;
  if a.lie is not null then raise exception 'already_lied'; end if;
  if length(trim(coalesce(p_lie, ''))) = 0 then raise exception 'empty'; end if;
  if public.answer_matches(p_lie, r.question_id) then raise exception 'lie_is_truth'; end if;
  update public.round_answers set lie = left(trim(p_lie), 80)
   where room_id = p_room and game_no = r.game_no and round = r.round and user_id = uid;
  if public._answer_phase_done(p_room) then perform public._enter_vote(p_room); else perform public._bump(p_room); end if;
end $$;

create or replace function public.cast_vote(p_room uuid, p_key text) returns void
language plpgsql security definer set search_path = public as $$
declare r record; o record; uid uuid := auth.uid();
begin
  select * into r from public.rooms where id = p_room for update;
  if not public.is_member(p_room) then raise exception 'not_member'; end if;
  if r.phase <> 'vote' then raise exception 'wrong_phase'; end if;
  select * into o from public._options(p_room) where key = p_key;
  if o.key is null then raise exception 'bad_option'; end if;
  if uid = any(o.authors) then raise exception 'own_option'; end if;
  insert into public.votes (room_id, game_no, round, voter_id, option_key)
  values (p_room, r.game_no, r.round, uid, p_key)
  on conflict do nothing;
  if not exists (
    select 1 from public.room_players p
     where p.room_id = p_room
       and not exists (select 1 from public.votes v where v.room_id = p_room and v.game_no = r.game_no and v.round = r.round and v.voter_id = p.user_id)
  ) then perform public._enter_results(p_room);
  else perform public._bump(p_room); end if;
end $$;

create or replace function public.next_round(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.rooms where id = p_room for update;
  if r.admin_id <> auth.uid() then raise exception 'not_admin'; end if;
  if r.phase <> 'results' then raise exception 'wrong_phase'; end if;
  perform public._after_results(p_room);
end $$;

-- Back to the lobby for another game (payment is checked in start_game)
create or replace function public.replay(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.rooms where id = p_room for update;
  if r.admin_id <> auth.uid() then raise exception 'not_admin'; end if;
  if r.phase <> 'final' then raise exception 'wrong_phase'; end if;
  update public.rooms set phase = 'lobby', round = 0, question_id = null, round_category = null,
    selected_categories = '{}', phase_ends_at = null, version = version + 1
  where id = p_room;
end $$;

-- Any member may call this; it only moves the game on once the phase timer is over
create or replace function public.tick(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record; cat int;
begin
  if not public.is_member(p_room) then return; end if;
  select * into r from public.rooms where id = p_room for update;
  if r.phase_ends_at is null or r.phase_ends_at > now() then return; end if;
  if r.phase = 'intro' then
    perform public._enter_category(p_room);
  elsif r.phase = 'category' then
    cat := r.selected_categories[1 + floor(random() * array_length(r.selected_categories, 1))::int];
    if not public._pick_question(p_room, cat) then perform public._finish_game(p_room); end if;
  elsif r.phase = 'answer' then
    perform public._enter_vote(p_room);
  elsif r.phase = 'vote' then
    perform public._enter_results(p_room);
  elsif r.phase = 'results' then
    perform public._after_results(p_room);
  end if;
end $$;

-- Everything one player is allowed to see right now
create or replace function public.get_room_state(p_room uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r record; uid uuid := auth.uid(); res jsonb; me record; myvote text; q record;
begin
  if not public.is_member(p_room) then raise exception 'not_member'; end if;
  select * into r from public.rooms where id = p_room;

  res := jsonb_build_object(
    'id', r.id, 'code', r.code, 'phase', r.phase, 'round', r.round, 'total_rounds', r.total_rounds,
    'admin_id', r.admin_id, 'selected_categories', to_jsonb(r.selected_categories),
    'round_category', r.round_category, 'is_free', r.is_free, 'game_no', r.game_no,
    'phase_ends_at', r.phase_ends_at, 'server_now', now(), 'version', r.version,
    'next_game_free', public.next_game_free(r.admin_id),
    'price', public.current_price(),
    'payments_enabled', (select payments_enabled from public.settings where id = 1),
    'prize', (select prize from public.settings where id = 1)
  );

  res := res || jsonb_build_object('players', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.user_id, 'name', pr.name, 'avatar', pr.avatar, 'score', p.score,
      'answered', a.user_id is not null,
      'done', a.user_id is not null and (not a.is_correct or a.lie is not null),
      'voted', v.voter_id is not null
    ) order by p.joined_at)
    from public.room_players p
    join public.profiles pr on pr.id = p.user_id
    left join public.round_answers a on a.room_id = p.room_id and a.game_no = r.game_no and a.round = r.round and a.user_id = p.user_id
    left join public.votes v on v.room_id = p.room_id and v.game_no = r.game_no and v.round = r.round and v.voter_id = p.user_id
    where p.room_id = p_room), '[]'::jsonb));

  res := res || jsonb_build_object('categories', coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'is_free', is_free) order by sort, id)
    from public.categories where is_active), '[]'::jsonb));

  if r.question_id is not null and r.phase in ('answer', 'vote', 'results') then
    select qq.text, c.name as category into q
      from public.questions qq join public.categories c on c.id = qq.category_id where qq.id = r.question_id;
    res := res || jsonb_build_object('question', jsonb_build_object('text', q.text, 'category', q.category));
  end if;

  select * into me from public.round_answers where room_id = p_room and game_no = r.game_no and round = r.round and user_id = uid;
  select option_key into myvote from public.votes where room_id = p_room and game_no = r.game_no and round = r.round and voter_id = uid;
  res := res || jsonb_build_object('me', jsonb_build_object(
    'id', uid, 'answer', me.answer, 'is_correct', me.is_correct, 'lie', me.lie, 'vote', myvote));

  if r.phase = 'vote' then
    res := res || jsonb_build_object('options', coalesce((
      select jsonb_agg(jsonb_build_object('key', o.key, 'text', o.text, 'mine', uid = any(o.authors)) order by md5(o.key || r.id::text || r.round))
      from public._options(p_room) o), '[]'::jsonb));
  end if;

  if r.phase = 'results' then
    res := res || jsonb_build_object('results', coalesce((
      select jsonb_agg(jsonb_build_object(
        'key', o.key, 'text', o.text, 'is_truth', o.is_truth, 'authors', to_jsonb(o.authors),
        'voters', coalesce((select jsonb_agg(v.voter_id) from public.votes v
                             where v.room_id = p_room and v.game_no = r.game_no and v.round = r.round and v.option_key = o.key), '[]'::jsonb)
      ) order by o.is_truth desc, md5(o.key || r.id::text || r.round))
      from public._options(p_room) o), '[]'::jsonb));
    res := res || jsonb_build_object('round_points', coalesce((
      select jsonb_object_agg(p.user_id::text,
        (case when a.is_correct then 1 else 0 end)
        + (select count(*) from public.votes v where v.room_id = p_room and v.game_no = r.game_no and v.round = r.round and v.voter_id = p.user_id and v.option_key = 'T')
        + (select count(*) from public._options(p_room) o join public.votes v on v.room_id = p_room and v.game_no = r.game_no and v.round = r.round and v.option_key = o.key
            where not o.is_truth and p.user_id = any(o.authors)))
      from public.room_players p
      left join public.round_answers a on a.room_id = p_room and a.game_no = r.game_no and a.round = r.round and a.user_id = p.user_id
      where p.room_id = p_room), '{}'::jsonb));
  end if;

  return res;
end $$;

-- My rooms (to rejoin quickly)
create or replace function public.room_by_code(p_code text) returns uuid
language sql stable security definer set search_path = public as $$
  select r.id from public.rooms r
   where r.code = trim(p_code) and exists (select 1 from public.room_players p where p.room_id = r.id and p.user_id = auth.uid());
$$;

-- Admin: audience size for notifications
create or replace function public.audience_user_ids(p_audience text) returns setof uuid
language sql stable security definer set search_path = public as $$
  select p.id from public.profiles p
   where (public.is_admin() or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role', '') = 'service_role') and (
     p_audience = 'all'
     or (p_audience = 'free_used' and p.free_games_used >= (select free_games from public.settings where id = 1))
     or (p_audience = 'inactive_week' and not exists (
           select 1 from public.room_players rp join public.rooms r on r.id = rp.room_id
            where rp.user_id = p.id and r.created_at > now() - interval '7 days'))
   );
$$;

create or replace function public.audience_count(p_audience text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.audience_user_ids(p_audience);
$$;

-- Function permissions: only the public RPCs are callable by signed-in users
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_room(), public.join_room(text), public.set_categories(uuid, int[]), public.start_game(uuid),
  public.pick_category(uuid, int), public.submit_answer(uuid, text), public.submit_lie(uuid, text),
  public.cast_vote(uuid, text), public.next_round(uuid), public.replay(uuid), public.tick(uuid),
  public.get_room_state(uuid), public.room_by_code(text), public.current_price(), public.next_game_free(uuid),
  public.is_admin(), public.is_member(uuid), public.audience_count(text), public.audience_user_ids(text)
to authenticated;
grant execute on function public.current_price() to anon;
grant execute on function public.handle_new_user() to supabase_auth_admin;
do $$ begin
  grant execute on function public.audience_user_ids(text), public.audience_count(text), public.is_admin() to service_role;
exception when undefined_object then null; end $$;
