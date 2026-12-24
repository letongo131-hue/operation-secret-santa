-- OPERATION SECRET SANTA: database setup for Supabase (PostgreSQL).
-- Run once in Supabase: SQL Editor -> New query -> paste this whole file -> Run.
-- Safe to run again: it keeps registrations and the saved game.
-- Then run supabase/danh-sach.sql (your list) and set the MC password (last line of this file).

create extension if not exists pgcrypto with schema extensions;

-- The organiser's list: suggested emojis per person. key = name without accents, lower case.
create table if not exists suggestions (
  key   text primary key,
  alias text,                       -- nickname in brackets, e.g. "leo"
  name  text not null,
  emoji text[] not null default '{}',
  why   text not null default '',
  dept  text not null default ''
);
create index if not exists suggestions_alias on suggestions (alias);
-- base = the name without the nickname. Two people may share a base ("Nguyễn Thị Lương" and
-- "Nguyễn Thị Lương (Leo)"); their keys then include the nickname. Older lists: base = key.
alter table suggestions add column if not exists base text;
update suggestions set base = key where base is null;
create index if not exists suggestions_base on suggestions (base);

-- One row per person who confirmed.
create table if not exists registrations (
  key        text primary key,
  name       text not null,
  code       int  not null unique check (code between 0 and 63),
  emoji      text[] not null check (cardinality(emoji) = 3),
  kept       boolean not null default false,  -- kept the suggested emojis
  note       text not null default '',
  created_at timestamptz not null default now()
);

-- The saved game (one row). version stops two MC screens overwriting each other.
create table if not exists game (
  id      int primary key default 1 check (id = 1),
  state   jsonb not null default '{"absent":[],"game":null,"undo":[]}',
  version int not null default 0
);
insert into game (id) values (1) on conflict do nothing;

create table if not exists settings (
  id      int primary key default 1 check (id = 1),
  mc_hash text
);
insert into settings (id) values (1) on conflict do nothing;

-- Nobody reads or writes the tables directly: only through the functions below.
alter table suggestions   enable row level security;
alter table registrations enable row level security;
alter table game          enable row level security;
alter table settings      enable row level security;
revoke all on suggestions, registrations, game, settings from anon, authenticated;

-- ===== helpers (not callable from the web) =====

drop function if exists find_guest(text, text);
drop function if exists confirm_guest(text, text, text[]);
drop function if exists mc_add(text, text, text, text[]);
drop function if exists oss_register(text, text, text[], text);
drop function if exists oss_find(text);

create or replace function oss_clean_name(p text) returns text
language sql immutable set search_path = public as $$
  select left(btrim(regexp_replace(regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g'), '^[=+\-@'' ]+', '')), 60)
$$;

create or replace function oss_started() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select state->'game' is not null and state->'game' <> 'null'::jsonb from game where id = 1), false)
$$;

-- Who on the list is this? p_key: the typed name without accents, nickname included;
-- p_base: the same without the nickname; p_exact: the person picked their name from a list.
-- Returns {"one": key}, {"many": [names]} when several people share the name, or {} for nobody.
create or replace function oss_pick(p_key text, p_base text, p_exact boolean) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b text := coalesce(nullif(p_base, ''), p_key); a text; n int; k text; names jsonb;
begin
  if coalesce(p_key, '') = '' then return '{}'; end if;
  if p_exact then
    select key into k from suggestions where key = p_key;
    if k is not null then return jsonb_build_object('one', k); end if;
  end if;
  if p_key <> b then                                   -- typed with a nickname
    select key into k from suggestions where key = p_key;
    if k is not null then return jsonb_build_object('one', k); end if;
    a := btrim(substr(p_key, length(b) + 1));
    select count(*), min(key) into n, k from suggestions where base = b and alias = a and alias <> '';
    if n = 1 then return jsonb_build_object('one', k); end if;
  end if;
  select count(*), min(key), jsonb_agg(name order by name) into n, k, names from suggestions where base = b;
  if n = 1 then return jsonb_build_object('one', k); end if;
  if n > 1 then return jsonb_build_object('many', names); end if;
  select count(*), min(key), jsonb_agg(name order by name) into n, k, names from suggestions where alias = p_key and alias <> '';
  if n = 1 then return jsonb_build_object('one', k); end if;  -- only the nickname, e.g. "Leo"
  if n > 1 then return jsonb_build_object('many', names); end if;
  return '{}';
end $$;

create or replace function oss_valid_emoji(p text[]) returns boolean
language sql immutable set search_path = public as $$
  select cardinality(p) = 3
     and not exists (select 1 from unnest(p) x where x is null or char_length(x) not between 1 and 24 or x ~ '[<>&"''=+@a-zA-Z]')
$$;

create or replace function oss_register(p_key text, p_base text, p_exact boolean, p_name text, p_emoji text[], p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s suggestions; pick jsonb; k text; nm text; c int; kept boolean;
begin
  perform pg_advisory_xact_lock(4242);  -- one confirmation at a time
  nm := oss_clean_name(p_name);
  if nm = '' or coalesce(p_key, '') = '' then raise exception 'Bạn chưa nhập họ tên.'; end if;
  if not oss_valid_emoji(p_emoji) then raise exception 'Bạn cần chọn đủ 3 emoji.'; end if;
  pick := oss_pick(p_key, p_base, p_exact);
  if pick ? 'many' then raise exception 'Có nhiều người trùng tên này. Hãy chọn đúng tên của bạn.'; end if;
  if pick ? 'one' then select * into s from suggestions where key = pick->>'one'; end if;
  k := coalesce(s.key, p_key);
  nm := coalesce(s.name, nm);
  if exists (select 1 from registrations where key = k) then
    raise exception 'Tên này đã xác nhận tham gia rồi. Nếu có nhầm lẫn, hãy báo MC.';
  end if;
  select g into c from generate_series(0, 63) g where g not in (select code from registrations) order by random() limit 1;
  if c is null then raise exception 'Đã đủ 64 người tham gia. Hãy báo MC.'; end if;
  kept := s.key is not null and s.emoji = p_emoji;
  insert into registrations (key, name, code, emoji, kept, note)
  values (k, nm, c, p_emoji, kept, coalesce(nullif(p_note, ''), case when s.key is null then 'Ngoài danh sách' else '' end));
  perform oss_notify('confirmed');
  return jsonb_build_object('ten', nm, 'c', c, 'emoji', to_jsonb(p_emoji));
end $$;

-- Tells open MC screens that the list changed (Supabase Realtime, public channel "oss-lobby").
-- Carries no names. Does nothing on a plain PostgreSQL without Realtime.
create or replace function oss_notify(p_event text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    execute 'select realtime.send($1, $2, $3, false)'
      using jsonb_build_object('at', now()), p_event, 'oss-lobby';
  end if;
exception when others then null;  -- a notification must never block a confirmation
end $$;

create or replace function oss_check_mc(p_pass text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  select mc_hash into h from settings where id = 1;
  if h is null then raise exception 'Chưa đặt mật khẩu MC. Chạy dòng đặt mật khẩu trong supabase/setup.sql.'; end if;
  if crypt(coalesce(p_pass, ''), h) <> h then perform pg_sleep(1); raise exception 'Sai mật khẩu.'; end if;
end $$;

-- ===== guest page =====

-- Step 1: the guest types a full name. Returns only this person's suggestion,
-- or the names to choose from when several people share it ("chon").
create or replace function find_guest(p_key text, p_name text, p_base text default null, p_exact boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s suggestions; pick jsonb; k text;
begin
  if coalesce(p_key, '') = '' then raise exception 'Bạn chưa nhập họ tên.'; end if;
  if oss_started() then raise exception 'Trò chơi đã bắt đầu. Hãy gặp MC để được thêm vào.'; end if;
  pick := oss_pick(p_key, p_base, p_exact);
  if pick ? 'many' then return jsonb_build_object('kq', 'chon', 'options', pick->'many'); end if;
  if pick ? 'one' then select * into s from suggestions where key = pick->>'one'; end if;
  k := coalesce(s.key, p_key);
  if exists (select 1 from registrations where key = k) then
    return jsonb_build_object('kq', 'da', 'ten', coalesce(s.name, oss_clean_name(p_name)));
  end if;
  if s.key is not null then
    return jsonb_build_object('kq', 'co', 'ten', s.name, 'emoji', to_jsonb(s.emoji),
      'why', case when cardinality(s.emoji) = 3 then s.why else '' end);
  end if;
  return jsonb_build_object('kq', 'khong', 'ten', oss_clean_name(p_name));
end $$;

-- Step 2: the guest confirms taking part, with the suggested or their own emojis.
create or replace function confirm_guest(p_key text, p_name text, p_emoji text[], p_base text default null, p_exact boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if oss_started() then raise exception 'Trò chơi đã bắt đầu. Hãy gặp MC để được thêm vào.'; end if;
  return oss_register(p_key, p_base, p_exact, p_name, p_emoji, '');
end $$;

-- ===== MC page (every call needs the password) =====

create or replace function mc_load(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  perform oss_check_mc(p_pass);
  select jsonb_build_object(
    'state', g.state, 'version', g.version,
    'players', coalesce((select jsonb_agg(jsonb_build_object('id', r.key, 'name', r.name, 'c', r.code, 'e', to_jsonb(r.emoji),
        'why', case when r.kept then coalesce(s.why, '') else '' end, 'dept', coalesce(s.dept, '')) order by r.created_at)
      from registrations r left join suggestions s on s.key = r.key), '[]'::jsonb),
    'waiting', coalesce((select jsonb_agg(s.name order by s.name) from suggestions s
      where not exists (select 1 from registrations r where r.key = s.key)), '[]'::jsonb),
    'listTotal', (select count(*) from suggestions))
  into out from game g where g.id = 1;
  return out;
end $$;

create or replace function mc_save(p_pass text, p_state jsonb, p_version int) returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  perform oss_check_mc(p_pass);
  update game set state = p_state, version = version + 1 where id = 1 and version = p_version returning version into v;
  if v is null then raise exception 'Một màn hình MC khác vừa thay đổi ván chơi. Hãy tải lại trang.'; end if;
  return v;
end $$;

-- A late guest added by the MC (typed as on the list). Empty emojis = use the suggestion.
create or replace function mc_add(p_pass text, p_key text, p_name text, p_emoji text[], p_base text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s suggestions; pick jsonb;
begin
  perform oss_check_mc(p_pass);
  if oss_started() then raise exception 'Trò chơi đang diễn ra. Hãy chơi lại từ đầu nếu muốn thêm người.'; end if;
  if coalesce(cardinality(p_emoji), 0) = 0 then
    pick := oss_pick(p_key, p_base, true);
    if pick ? 'many' then raise exception 'Có nhiều người trùng tên này. Hãy gõ cả biệt danh trong ngoặc, ví dụ: %', pick->'many'->>1; end if;
    if pick ? 'one' then select * into s from suggestions where key = pick->>'one'; end if;
    if s.key is null or cardinality(s.emoji) <> 3 then raise exception 'Người này không có emoji gợi ý. Hãy chọn đủ 3 emoji.'; end if;
    p_emoji := s.emoji;
  end if;
  return oss_register(p_key, p_base, true, p_name, p_emoji, 'MC thêm');
end $$;

-- Sends a confirmed person back to "not yet confirmed" (they can scan and confirm again).
create or replace function mc_remove(p_pass text, p_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform oss_check_mc(p_pass);
  if oss_started() then raise exception 'Trò chơi đang diễn ra. Hãy chơi lại từ đầu nếu muốn bỏ người.'; end if;
  delete from registrations where key = p_key;
  perform oss_notify('removed');
end $$;

-- Who may call what: guests (anon) call the guest and MC functions; the helpers stay private.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function find_guest(text, text, text, boolean), confirm_guest(text, text, text[], text, boolean),
  mc_load(text), mc_save(text, jsonb, int), mc_add(text, text, text, text[], text), mc_remove(text, text) to anon, authenticated;

-- ===== MC password: change the text, then run just this line (again whenever you want a new password) =====
-- update settings set mc_hash = extensions.crypt('DOI-MAT-KHAU-O-DAY', extensions.gen_salt('bf')) where id = 1;
