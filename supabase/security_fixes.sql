-- =========================================================
--  DARKOR — исправления безопасности
--  Supabase → SQL Editor → вставить весь файл → Run (один раз; можно повторять).
--  Запускать ПОСЛЕ schema.sql и файлов разделов. Если позже вы заново запустите
--  ad_manager.sql, запустите после него и этот файл.
--
--  Что делает:
--  1. прячет контакты SMM-специалистов, добавленных админом;
--  2. не даёт подменить фото после одобрения и закрывает список файлов хранилища;
--  3. запрещает менять номер анкеты, ставить чужие картинки, публиковать актёров младше 18;
--  4. ограничивает заявки и клики по рекламе для каждого отправителя отдельно;
--  5. ужесточает проверку очков в игре.
-- =========================================================


-- ---------- 1. Контакты SMM-специалистов видит только админ ----------
-- Раньше они лежали в открытой таблице, и их можно было прочитать через публичный ключ.

create table if not exists public.smm_specialist_contacts (
  specialist_id bigint primary key references public.smm_specialists (id) on delete cascade,
  instagram     text not null default '' check (char_length(instagram) <= 200),
  telegram      text not null default '' check (char_length(telegram) <= 200),
  contact       text not null default '' check (char_length(contact) <= 200)
);

alter table public.smm_specialist_contacts enable row level security;
revoke all on public.smm_specialist_contacts from anon;
grant select, insert, update, delete on public.smm_specialist_contacts to authenticated;

drop policy if exists "smm_specialist_contacts: admin" on public.smm_specialist_contacts;
create policy "smm_specialist_contacts: admin" on public.smm_specialist_contacts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Если контакт всё же записали в открытую таблицу (старая версия сайта), он сразу переносится в закрытую.
create or replace function public.smm_hide_contacts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.instagram <> '' or new.telegram <> '' or new.contact <> '' then
    insert into public.smm_specialist_contacts as c (specialist_id, instagram, telegram, contact)
    values (new.id, new.instagram, new.telegram, new.contact)
    on conflict (specialist_id) do update
      set instagram = coalesce(nullif(excluded.instagram, ''), c.instagram),
          telegram  = coalesce(nullif(excluded.telegram, ''), c.telegram),
          contact   = coalesce(nullif(excluded.contact, ''), c.contact);

    update public.smm_specialists
       set instagram = '', telegram = '', contact = ''
     where id = new.id;
  end if;
  return null;
end;
$$;

drop trigger if exists smm_hide_contacts_trg on public.smm_specialists;
create trigger smm_hide_contacts_trg
  after insert or update on public.smm_specialists
  for each row execute function public.smm_hide_contacts();

-- Переносим контакты, которые уже есть (работу делает триггер выше).
update public.smm_specialists
   set contact = contact
 where instagram <> '' or telegram <> '' or contact <> '';


-- ---------- 2. Хранилище фото ----------
-- Сами фото открываются по ссылке, как и раньше (бакет публичный). Но получить список всех файлов
-- больше нельзя, а загруженный файл нельзя заменить или удалить: иначе после одобрения
-- анкеты можно было бы подставить другое фото без проверки.

drop policy if exists "avatars: public read" on storage.objects;
drop policy if exists "avatars: update own" on storage.objects;
drop policy if exists "avatars: delete own" on storage.objects;

drop policy if exists "avatars: read own or admin" on storage.objects;
create policy "avatars: read own or admin" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "avatars: admin delete" on storage.objects;
create policy "avatars: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and public.is_admin());


-- ---------- 3. Защита анкет ----------

-- Фото загружено на этот сайт, в папку самого пользователя, и файл существует.
create or replace function public.is_own_photo(p_url text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  marker constant text := '/storage/v1/object/public/avatars/';
  -- адрес проекта берём из подписанного токена входа: подделать его нельзя
  site text := regexp_replace(coalesce(auth.jwt() ->> 'iss', ''), '/auth/v1/?$', '');
  pos  integer := strpos(p_url, marker);
  file text;
begin
  if pos = 0 or auth.uid() is null then
    return false;
  end if;
  if site <> '' and left(p_url, pos - 1) <> site then
    return false;
  end if;

  file := substr(p_url, pos + char_length(marker));
  return split_part(file, '/', 1) = auth.uid()::text
     and exists (select 1 from storage.objects o where o.bucket_id = 'avatars' and o.name = file);
end;
$$;

revoke all on function public.is_own_photo(text) from public, anon, authenticated;

-- Общая защита для всех анкет. Работает вместе с *_guard (он отвечает за статус и владельца).
-- На админа и на запросы из SQL Editor не действует.
create or replace function public.profile_lock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cur  jsonb := to_jsonb(new);
  prev jsonb := '{}'::jsonb;
  url  text;
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  -- номер и дату создания назначает только база
  if tg_op = 'UPDATE' then
    prev := to_jsonb(old);
    new.id := old.id;
    new.created_at := old.created_at;
  else
    new.id := nextval(pg_get_serial_sequence(format('public.%I', tg_table_name), 'id'));
    new.created_at := now();
  end if;

  -- уже стоявшие фото не трогаем (их мог загрузить админ), проверяем только новые
  url := cur ->> 'image_url';
  if url is not null and url is distinct from (prev ->> 'image_url') and not public.is_own_photo(url) then
    raise exception 'Фото нужно загрузить через форму на сайте';
  end if;

  for url in select jsonb_array_elements_text(coalesce(cur -> 'gallery', '[]'::jsonb)) loop
    if not (coalesce(prev -> 'gallery', '[]'::jsonb) ? url) and not public.is_own_photo(url) then
      raise exception 'Фото работ нужно загрузить через форму на сайте';
    end if;
  end loop;

  if tg_table_name = 'actors' and (cur ->> 'age')::integer < 18 then
    raise exception 'Анкету можно разместить с 18 лет';
  end if;

  return new;
end;
$$;

-- Разделы, которых в базе ещё нет, пропускаются.
do $$
declare
  tbl text;
begin
  foreach tbl in array array['bloggers', 'videographers', 'smm_applications', 'ai_specialists', 'actors'] loop
    if to_regclass('public.' || tbl) is not null then
      execute format('drop trigger if exists profile_lock_trg on public.%I', tbl);
      execute format(
        'create trigger profile_lock_trg before insert or update on public.%I
           for each row execute function public.profile_lock()', tbl);
    end if;
  end loop;
end;
$$;


-- ---------- 4. Ограничения для каждого отправителя ----------
-- Счётчик «сколько раз этот адрес сделал это действие». Таблица закрыта для всех,
-- старые записи удаляются сами при следующих обращениях.

create table if not exists public.request_limits (
  sender text not null,
  kind   text not null,
  win    timestamptz not null,
  hits   integer not null default 1,
  primary key (sender, kind, win)
);

create index if not exists request_limits_win_idx on public.request_limits (win);

alter table public.request_limits enable row level security;
revoke all on public.request_limits from anon, authenticated;

-- IP посетителя из заголовков запроса; null — если определить не удалось.
create or replace function public.client_ip()
returns text
language plpgsql
stable
set search_path = public
as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
begin
  return left(coalesce(
    nullif(h ->> 'cf-connecting-ip', ''),
    nullif(btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''),
    nullif(h ->> 'x-real-ip', '')
  ), 64);
end;
$$;

-- Засчитывает обращение. true — лимит уже превышен.
create or replace function public.over_limit(p_kind text, p_seconds integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  ip text := public.client_ip();
  n  integer;
begin
  if ip is null then
    return false;
  end if;

  delete from public.request_limits
   where ctid in (
     select ctid from public.request_limits
      where win < now() - interval '2 hours'
      limit 200 for update skip locked
   );

  insert into public.request_limits as r (sender, kind, win)
  values (ip, p_kind, to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds))
  on conflict (sender, kind, win) do update set hits = r.hits + 1
  returning hits into n;

  return n > p_max;
end;
$$;

revoke all on function public.client_ip() from public, anon, authenticated;
revoke all on function public.over_limit(text, integer, integer) from public, anon, authenticated;

-- Заявки и сообщения: не больше 10 за 10 минут с одного адреса.
-- Общий предел (300 за 10 минут) — запасной, на случай атаки с множества адресов.
create or replace function public.limit_submissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent integer;
begin
  if public.over_limit(tg_table_name, 600, 10) then
    raise exception 'Слишком много заявок, попробуйте позже' using errcode = 'P0001';
  end if;

  execute format(
    'select count(*) from public.%I where created_at > now() - interval ''10 minutes''',
    tg_table_name
  ) into recent;

  if recent >= 300 then
    raise exception 'Слишком много заявок, попробуйте позже' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create index if not exists ad_requests_created_idx on public.ad_requests (created_at);
create index if not exists messages_created_idx on public.messages (created_at);

drop trigger if exists ad_requests_limit_trg on public.ad_requests;
create trigger ad_requests_limit_trg
  before insert on public.ad_requests
  for each row execute function public.limit_submissions();

drop trigger if exists messages_limit_trg on public.messages;
create trigger messages_limit_trg
  before insert on public.messages
  for each row execute function public.limit_submissions();

-- Реклама: с одного адреса за час засчитываем не больше 60 показов и 5 кликов по каждому баннеру.
create or replace function public.track_ad(p_banner bigint, p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'Asia/Dushanbe')::date;
begin
  if p_kind is null or p_kind not in ('view', 'click') then
    return;
  end if;

  if not exists (
    select 1 from public.ad_banners b
     where b.id = p_banner and b.active
       and (b.starts_on is null or b.starts_on <= today)
       and (b.ends_on is null or b.ends_on >= today)
  ) then
    return;
  end if;

  if public.over_limit('ad-' || p_kind || '-' || p_banner, 3600, case p_kind when 'view' then 60 else 5 end) then
    return;
  end if;

  insert into public.ad_stats (banner_id, day, views, clicks)
  values (p_banner, today, (p_kind = 'view')::int, (p_kind = 'click')::int)
  on conflict (banner_id, day) do update
    set views = public.ad_stats.views + (p_kind = 'view')::int,
        clicks = public.ad_stats.clicks + (p_kind = 'click')::int;
end;
$$;

revoke all on function public.track_ad(bigint, text) from public;
grant execute on function public.track_ad(bigint, text) to anon, authenticated;


-- ---------- 5. Игра: проверка очков ----------
-- То же самое, что в game.sql.

do $do$
begin
  if to_regclass('public.game_runs') is null then
    raise notice 'Игра не подключена (game.sql не выполнялся) — раздел пропущен';
    return;
  end if;

  execute $fn$
create or replace function public.finish_game_run(
  p_run uuid,
  p_dist_score integer,
  p_bonus_score integer,
  p_coins integer,
  p_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  run public.game_runs;
  elapsed numeric;
  t numeric; -- время, за которое засчитываем очки
  max_dist numeric;
  total integer;
  clean text;
  prev public.game_scores;
  best integer;
  improved boolean := false;
  place integer;
begin
  if uid is null then
    raise exception 'Войдите в аккаунт';
  end if;

  select * into run from public.game_runs
   where id = p_run and user_id = uid and finished_at is null
   for update;
  if not found then
    return jsonb_build_object('accepted', false, 'reason', 'run');
  end if;

  -- забег закрывается в любом случае: повторно отправить его нельзя
  update public.game_runs set finished_at = now() where id = run.id;

  elapsed := extract(epoch from (now() - run.started_at));

  -- Забег короче 2 секунд по часам сервера проверить нельзя: отдельная причина «short»,
  -- чтобы приложение показало нейтральное сообщение, а не «слишком быстро».
  if elapsed < 2 then
    return jsonb_build_object('accepted', false, 'reason', 'short');
  end if;

  -- Очки засчитываем не больше чем за 30 минут: иначе можно открыть забег, подождать сутки
  -- и прислать миллионы. 3 секунды — запас на задержку сети.
  t := least(elapsed, 1800) + 3;
  -- Путь считаем по формуле самой игры: старт 280, +9 в секунду, максимум 640 (достигается за 40 с);
  -- 40 единиц пути = 1 очко. Меняете SPEED в src/game/constants.js — поменяйте и здесь.
  max_dist := (case when t < 40 then 280 * t + 4.5 * t * t else 18400 + 640 * (t - 40) end) / 40;

  if p_dist_score is null or p_bonus_score is null or p_coins is null
     or p_dist_score < 0 or p_bonus_score < 0 or p_coins < 0
     or p_dist_score > max_dist
     -- бонусы: игра выдаёт не больше ~4 штук и ~27 очков в секунду, каждый стоит не больше 20
     or p_coins > t * 4 + 6
     or p_bonus_score > t * 28 + 60
     or p_bonus_score > p_coins * 20 then
    return jsonb_build_object('accepted', false, 'reason', 'implausible');
  end if;

  total := p_dist_score + p_bonus_score;

  -- Имя: 2–16 символов, без ссылок и @
  clean := btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', '', 'g'));
  if char_length(clean) < 2
     or char_length(clean) > 16
     or clean ~* '(https?:|www\.|@|\.(com|ru|tj|net|org|me|io)([^a-z]|$))' then
    clean := 'Игрок';
  end if;

  select * into prev from public.game_scores where user_id = uid;
  if not found then
    insert into public.game_scores (user_id, name, character, score, coins)
    values (uid, clean, run.character, total, p_coins);
    best := total;
    improved := true;
  elsif total > prev.score then
    update public.game_scores
       set name = clean, character = run.character, score = total, coins = p_coins, achieved_at = now()
     where user_id = uid;
    best := total;
    improved := true;
  else
    best := prev.score;
    update public.game_scores set name = clean where user_id = uid;
  end if;

  select 1 + count(*) into place
    from public.game_scores s, public.game_scores me
   where me.user_id = uid
     and (s.score > me.score or (s.score = me.score and s.achieved_at < me.achieved_at));

  return jsonb_build_object('accepted', true, 'improved', improved, 'best', best, 'rank', place);
end;
$$
  $fn$;

  revoke all on function public.finish_game_run(uuid, integer, integer, integer, text) from public;
  grant execute on function public.finish_game_run(uuid, integer, integer, integer, text) to authenticated;
end;
$do$;
