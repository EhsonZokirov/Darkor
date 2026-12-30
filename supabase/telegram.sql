-- =========================================================
--  DARKOR — уведомления админам в Telegram
--  Supabase → SQL Editor → вставить весь файл → Run (один раз; можно повторять).
--  Запускать ПОСЛЕ schema.sql и security_fixes.sql.
--
--  Токен бота сюда НЕ вписывать: он вводится на сайте, Админ → Telegram.
--
--  О чём приходит сообщение:
--  • новая заявка на рекламу;
--  • новое сообщение с сайта;
--  • анкета ждёт проверки (блогеры, видеографы, SMM, AI, актёры) — новая или исправленная.
-- =========================================================

-- отправка запросов из базы
create extension if not exists pg_net;

-- Настройки бота. Таблица закрыта для сайта целиком: прочитать токен через API нельзя даже админу.
create table if not exists public.telegram_settings (
  id         boolean primary key default true check (id),
  token      text not null,
  chat_ids   text[] not null,
  updated_at timestamptz not null default now()
);

alter table public.telegram_settings enable row level security;
revoke all on public.telegram_settings from anon, authenticated;


-- ---------- Отправка ----------

create or replace function public.telegram_escape(p_text text)
returns text
language sql
immutable
set search_path = public
as $$
  select replace(replace(replace(coalesce(nullif(btrim(p_text), ''), '—'), '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
$$;

-- Ставит сообщение в очередь для каждого получателя. Возвращает номера запросов.
create or replace function public.telegram_send(p_text text, p_tab text default null, p_contact text default null)
returns bigint[]
language plpgsql
security definer
set search_path = public
as $$
declare
  site    constant text := 'https://darkormedia.netlify.app';
  conf    public.telegram_settings;
  chat    text;
  buttons jsonb := '[]'::jsonb;
  ids     bigint[] := '{}';
begin
  select * into conf from public.telegram_settings;
  if not found then
    return ids;
  end if;

  if p_tab is not null then
    buttons := buttons || jsonb_build_array(jsonb_build_array(
      jsonb_build_object('text', 'Открыть в админке', 'url', site || '/admin?tab=' || p_tab)));
  end if;
  -- клиент оставил @username — сразу даём кнопку для ответа
  if btrim(p_contact) ~ '^@[A-Za-z][A-Za-z0-9_]{4,31}$' then
    buttons := buttons || jsonb_build_array(jsonb_build_array(
      jsonb_build_object('text', 'Ответить в Telegram', 'url', 'https://t.me/' || substr(btrim(p_contact), 2))));
  end if;

  foreach chat in array conf.chat_ids loop
    ids := ids || net.http_post(
      url := 'https://api.telegram.org/bot' || conf.token || '/sendMessage',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := jsonb_build_object(
        'chat_id', chat,
        'text', p_text,
        'parse_mode', 'HTML',
        'link_preview_options', jsonb_build_object('is_disabled', true),
        'reply_markup', jsonb_build_object('inline_keyboard', buttons)
      ),
      timeout_milliseconds := 10000
    );
  end loop;

  return ids;
end;
$$;

revoke all on function public.telegram_escape(text) from public, anon, authenticated;
revoke all on function public.telegram_send(text, text, text) from public, anon, authenticated;


-- ---------- Когда отправлять ----------

create or replace function public.telegram_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cur   jsonb := to_jsonb(new);
  title text;
  tab   text;
begin
  if tg_table_name = 'ad_requests' then
    perform public.telegram_send(
      '📢 <b>Новая заявка на рекламу</b>' || E'\n' ||
      'Блогер: '  || public.telegram_escape(cur ->> 'blogger_name') || E'\n' ||
      'Имя: '     || public.telegram_escape(cur ->> 'name') || E'\n' ||
      'Контакт: ' || public.telegram_escape(cur ->> 'contact') || E'\n\n' ||
      public.telegram_escape(cur ->> 'message'),
      'ads', cur ->> 'contact');
    return null;
  end if;

  if tg_table_name = 'messages' then
    perform public.telegram_send(
      '✉️ <b>Новое сообщение с сайта</b>' || E'\n' ||
      'Имя: '     || public.telegram_escape(cur ->> 'name') || E'\n' ||
      'Контакт: ' || public.telegram_escape(cur ->> 'contact') || E'\n\n' ||
      public.telegram_escape(cur ->> 'message'),
      'messages', cur ->> 'contact');
    return null;
  end if;

  -- Анкеты: только когда анкета попала на проверку, а не при каждой правке
  if (cur ->> 'status') is distinct from 'pending' then
    return null;
  end if;
  if tg_op = 'UPDATE' and (to_jsonb(old) ->> 'status') = 'pending' then
    return null;
  end if;
  -- админ сам вернул анкету на проверку — сообщать не о чем
  if public.is_admin() then
    return null;
  end if;
  -- один посетитель не может завалить чат: не больше 10 сообщений об анкетах за 10 минут
  if public.over_limit('telegram-profile', 600, 10) then
    return null;
  end if;

  case tg_table_name
    when 'bloggers'         then title := 'Анкета блогера';            tab := 'bloggers';
    when 'videographers'    then title := 'Анкета видеографа';         tab := 'videographers';
    when 'smm_applications' then title := 'Анкета SMM-специалиста';    tab := 'smm';
    when 'ai_specialists'   then title := 'Анкета AI-специалиста';     tab := 'ai';
    when 'actors'           then title := 'Анкета актёра или модели';  tab := 'actors';
    else return null;
  end case;

  perform public.telegram_send(
    '🆕 <b>' || title || case when tg_op = 'UPDATE' then ' изменена, проверьте снова' else ' ждёт проверки' end || '</b>' || E'\n' ||
    'Имя: '   || public.telegram_escape(cur ->> 'name') || E'\n' ||
    'Город: ' || public.telegram_escape(cur ->> 'city') || E'\n' ||
    'Чем занимается: ' || public.telegram_escape(coalesce(cur ->> 'category', cur ->> 'specialty')),
    tab);
  return null;
exception when others then
  -- сбой Telegram не должен мешать человеку отправить заявку
  raise warning 'telegram_notify: %', sqlerrm;
  return null;
end;
$$;

revoke all on function public.telegram_notify() from public, anon, authenticated;

-- Разделы, которых в базе ещё нет, пропускаются.
do $$
declare
  tbl text;
begin
  foreach tbl in array array['ad_requests', 'messages'] loop
    execute format('drop trigger if exists telegram_notify_trg on public.%I', tbl);
    execute format('create trigger telegram_notify_trg after insert on public.%I
                      for each row execute function public.telegram_notify()', tbl);
  end loop;

  foreach tbl in array array['bloggers', 'videographers', 'smm_applications', 'ai_specialists', 'actors'] loop
    if to_regclass('public.' || tbl) is not null then
      execute format('drop trigger if exists telegram_notify_trg on public.%I', tbl);
      execute format('create trigger telegram_notify_trg after insert or update on public.%I
                        for each row execute function public.telegram_notify()', tbl);
    end if;
  end loop;
end;
$$;


-- ---------- Настройка из админки (только админ) ----------

-- Токен наружу не отдаётся: только «подключено или нет» и номер бота (он не секретный).
create or replace function public.telegram_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  conf public.telegram_settings;
begin
  if not public.is_admin() then
    raise exception 'Только для администратора';
  end if;
  select * into conf from public.telegram_settings;
  return jsonb_build_object(
    'connected', conf.token is not null,
    'bot_id', split_part(conf.token, ':', 1),
    'chat_ids', to_jsonb(coalesce(conf.chat_ids, '{}'))
  );
end;
$$;

-- Пустой токен — оставить прежний, поменять только получателей.
create or replace function public.telegram_save(p_token text, p_chat_ids text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean text := nullif(btrim(coalesce(p_token, '')), '');
  chats text[];
begin
  if not public.is_admin() then
    raise exception 'Только для администратора';
  end if;

  if clean is null then
    select token into clean from public.telegram_settings;
  end if;
  if clean is null or clean !~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,60}$' then
    raise exception 'Проверьте токен: он выглядит как 123456789:AA... и приходит от @BotFather';
  end if;

  select array_agg(distinct btrim(c)) into chats from unnest(p_chat_ids) c where btrim(c) <> '';
  if chats is null or cardinality(chats) > 10
     or exists (select 1 from unnest(chats) c where c !~ '^-?[0-9]{5,16}$') then
    raise exception 'Проверьте ID получателей: это числа, до 10 штук';
  end if;

  insert into public.telegram_settings as s (id, token, chat_ids)
  values (true, clean, chats)
  on conflict (id) do update set token = excluded.token, chat_ids = excluded.chat_ids, updated_at = now();
end;
$$;

create or replace function public.telegram_disconnect()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Только для администратора';
  end if;
  delete from public.telegram_settings where id;
end;
$$;

-- Пробное сообщение. Ответ Telegram приходит чуть позже, его отдаёт telegram_result.
create or replace function public.telegram_test()
returns bigint[]
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Только для администратора';
  end if;
  return public.telegram_send('✅ <b>DARKOR подключён</b>' || E'\n' || 'Сюда будут приходить заявки, сообщения и анкеты на проверку.');
end;
$$;

create or replace function public.telegram_result(p_ids bigint[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Только для администратора';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id,
           'ok', coalesce(r.status_code = 200, false),
           'code', r.status_code
         )), '[]'::jsonb)
    into result
    from net._http_response r
   where r.id = any (p_ids);
  return result;
end;
$$;

revoke all on function public.telegram_status() from public, anon;
revoke all on function public.telegram_save(text, text[]) from public, anon;
revoke all on function public.telegram_disconnect() from public, anon;
revoke all on function public.telegram_test() from public, anon;
revoke all on function public.telegram_result(bigint[]) from public, anon;
grant execute on function public.telegram_status() to authenticated;
grant execute on function public.telegram_save(text, text[]) to authenticated;
grant execute on function public.telegram_disconnect() to authenticated;
grant execute on function public.telegram_test() to authenticated;
grant execute on function public.telegram_result(bigint[]) to authenticated;

-- сайт сразу увидит новые функции
notify pgrst, 'reload schema';
