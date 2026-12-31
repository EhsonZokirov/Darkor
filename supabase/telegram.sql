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
--
--  Под сообщением есть кнопки: одобрить, отклонить, удалить. Они включаются, когда после
--  запуска файла нажать на сайте Админ → Telegram → «Сохранить и проверить».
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

-- Секрет, по которому база узнаёт, что нажатие кнопки прислал именно Telegram. Пусто — кнопки выключены.
alter table public.telegram_settings add column if not exists secret text;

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

-- Раздел админки → таблица. Другие таблицы кнопкам бота недоступны.
create or replace function public.telegram_table(p_tab text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_tab
    when 'ads'           then 'ad_requests'
    when 'messages'      then 'messages'
    when 'bloggers'      then 'bloggers'
    when 'videographers' then 'videographers'
    when 'smm'           then 'smm_applications'
    when 'ai'            then 'ai_specialists'
    when 'actors'        then 'actors'
  end;
$$;

-- Версия анкеты: меняется при каждой её правке.
create or replace function public.telegram_version(p_row jsonb)
returns bigint
language sql
stable
set search_path = public
as $$
  select coalesce(floor(extract(epoch from (p_row ->> 'updated_at')::timestamptz) * 1000)::bigint, 0);
$$;

-- Кнопки действий по нынешнему состоянию записи.
create or replace function public.telegram_actions(p_tab text, p_id bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  cur  jsonb;
  tail text;
  yes  jsonb;
  nope jsonb;
  del  jsonb;
begin
  execute format('select to_jsonb(x) from public.%I x where id = $1', public.telegram_table(p_tab)) into cur using p_id;
  if cur is null then
    return '[[{"text": "🗑 Удалено", "callback_data": "x"}]]'::jsonb;
  end if;

  tail := ':' || p_tab || ':' || p_id || ':' || public.telegram_version(cur);
  del  := jsonb_build_object('text', '🗑 Удалить', 'callback_data', 'del' || tail);

  if p_tab in ('ads', 'messages') then
    if coalesce((cur ->> 'is_read')::boolean, false) then
      return jsonb_build_array(
        jsonb_build_array(jsonb_build_object('text', '✅ Принято', 'callback_data', 'x'), del));
    end if;
    return jsonb_build_array(
      jsonb_build_array(jsonb_build_object('text', '✅ Принять', 'callback_data', 'ok' || tail), del));
  end if;

  yes  := jsonb_build_object('text', '✅ Одобрить', 'callback_data', 'ok' || tail);
  nope := jsonb_build_object('text', '❌ Отклонить', 'callback_data', 'no' || tail);
  return case cur ->> 'status'
    when 'approved' then jsonb_build_array(
      jsonb_build_array(jsonb_build_object('text', '✅ Одобрено, анкета на сайте', 'callback_data', 'x')),
      jsonb_build_array(nope, del))
    when 'rejected' then jsonb_build_array(
      jsonb_build_array(jsonb_build_object('text', '❌ Отклонено', 'callback_data', 'x')),
      jsonb_build_array(yes, del))
    else jsonb_build_array(jsonb_build_array(yes, nope), jsonb_build_array(del))
  end;
end;
$$;

-- Ставит сообщение в очередь для каждого получателя. Возвращает номера запросов.
-- p_id — запись, для которой нужны кнопки; p_photo — фото, которое показать над текстом.
drop function if exists public.telegram_send(text, text, text);
create or replace function public.telegram_send(
  p_text text, p_tab text default null, p_contact text default null, p_id bigint default null, p_photo text default null)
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

  if p_id is not null and conf.secret is not null then
    buttons := public.telegram_actions(p_tab, p_id);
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
        'link_preview_options', case
          when p_photo ~ '^https://' then
            jsonb_build_object('url', p_photo, 'prefer_large_media', true, 'show_above_text', true)
          else jsonb_build_object('is_disabled', true)
        end,
        'reply_markup', jsonb_build_object('inline_keyboard', buttons)
      ),
      timeout_milliseconds := 10000
    );
  end loop;

  return ids;
end;
$$;

revoke all on function public.telegram_escape(text) from public, anon, authenticated;
revoke all on function public.telegram_table(text) from public, anon, authenticated;
revoke all on function public.telegram_version(jsonb) from public, anon, authenticated;
revoke all on function public.telegram_actions(text, bigint) from public, anon, authenticated;
revoke all on function public.telegram_send(text, text, text, bigint, text) from public, anon, authenticated;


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
  extra text := '';
begin
  if tg_table_name = 'ad_requests' then
    perform public.telegram_send(
      '📢 <b>Новая заявка на рекламу</b>' || E'\n' ||
      'Блогер: '  || public.telegram_escape(cur ->> 'blogger_name') || E'\n' ||
      'Имя: '     || public.telegram_escape(cur ->> 'name') || E'\n' ||
      'Контакт: ' || public.telegram_escape(cur ->> 'contact') || E'\n\n' ||
      public.telegram_escape(cur ->> 'message'),
      'ads', cur ->> 'contact', new.id);
    return null;
  end if;

  if tg_table_name = 'messages' then
    perform public.telegram_send(
      '✉️ <b>Новое сообщение с сайта</b>' || E'\n' ||
      'Имя: '     || public.telegram_escape(cur ->> 'name') || E'\n' ||
      'Контакт: ' || public.telegram_escape(cur ->> 'contact') || E'\n\n' ||
      public.telegram_escape(cur ->> 'message'),
      'messages', cur ->> 'contact', new.id);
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

  -- решение принимают прямо в чате, поэтому показываем анкету подробно
  if coalesce(cur ->> 'price', '0') <> '0' then
    extra := extra || E'\n' || 'Цена: ' || public.telegram_escape(cur ->> 'price');
  end if;
  if cur ->> 'age' is not null then
    extra := extra || E'\n' || 'Возраст: ' || public.telegram_escape(cur ->> 'age');
  end if;
  if coalesce(btrim(cur ->> 'instagram'), '') <> '' then
    extra := extra || E'\n' || 'Instagram: ' || public.telegram_escape(cur ->> 'instagram');
  end if;
  if coalesce(btrim(cur ->> 'tiktok'), '') <> '' then
    extra := extra || E'\n' || 'TikTok: ' || public.telegram_escape(cur ->> 'tiktok');
  end if;
  if coalesce(btrim(cur ->> 'youtube'), '') <> '' then
    extra := extra || E'\n' || 'YouTube: ' || public.telegram_escape(cur ->> 'youtube');
  end if;
  if jsonb_array_length(coalesce(cur -> 'gallery', '[]'::jsonb)) > 0 then
    extra := extra || E'\n' || 'Фото работ: ' || jsonb_array_length(cur -> 'gallery') || ' (смотрите в админке)';
  end if;

  perform public.telegram_send(
    '🆕 <b>' || title || case when tg_op = 'UPDATE' then ' изменена, проверьте снова' else ' ждёт проверки' end || '</b>' || E'\n' ||
    'Имя: '   || public.telegram_escape(cur ->> 'name') || E'\n' ||
    'Город: ' || public.telegram_escape(cur ->> 'city') || E'\n' ||
    'Чем занимается: ' || public.telegram_escape(coalesce(cur ->> 'category', cur ->> 'specialty')) ||
    extra || E'\n\n' || public.telegram_escape(left(cur ->> 'description', 1500)),
    tab, null, new.id, cur ->> 'image_url');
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


-- ---------- Нажатия кнопок ----------

-- Сюда Telegram присылает каждое нажатие. Адрес открытый, поэтому доверяем только запросу
-- с нашим секретом и только чатам из списка получателей. Ответ функции — всплывающая подсказка в Telegram.
create or replace function public.telegram_webhook(jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  conf   public.telegram_settings;
  head   json := nullif(current_setting('request.headers', true), '')::json;
  cb     jsonb := $1 -> 'callback_query';
  chat   text := cb #>> '{message,chat,id}';
  parts  text[] := string_to_array(cb ->> 'data', ':');
  act    text;
  tab    text;
  tbl    text;
  rec_id bigint;
  cur    jsonb;
  rows   jsonb;
  links  jsonb;
  reply  text;
  alert  boolean := false;
begin
  select * into conf from public.telegram_settings;
  if conf.secret is null
     or (head ->> 'x-telegram-bot-api-secret-token') is distinct from conf.secret
     or cb is null then
    return '{}'::jsonb;
  end if;
  if chat is null or not (chat = any (conf.chat_ids)) then
    return jsonb_build_object('method', 'answerCallbackQuery', 'callback_query_id', cb ->> 'id',
                              'text', 'Нет доступа', 'show_alert', true);
  end if;

  act := parts[1];
  tab := parts[2];
  tbl := public.telegram_table(tab);
  if act not in ('ok', 'no', 'del', 'rm', 'back') or tbl is null or cardinality(parts) <> 4 then
    return jsonb_build_object('method', 'answerCallbackQuery', 'callback_query_id', cb ->> 'id');
  end if;
  rec_id := parts[3]::bigint;

  execute format('select to_jsonb(x) from public.%I x where id = $1 for update', tbl) into cur using rec_id;

  if cur is null then
    reply := 'Уже удалено';
  elsif cur ->> 'status' = 'pending' and public.telegram_version(cur) <> parts[4]::bigint then
    -- человек исправил анкету после уведомления: не одобряем то, чего админ не видел
    reply := 'Анкету изменили после этого сообщения. Откройте её в админке и проверьте.';
    alert := true;
    rows  := '[[{"text": "⚠️ Анкету изменили, проверьте в админке", "callback_data": "x"}]]'::jsonb;
  elsif act = 'del' then
    rows := jsonb_build_array(jsonb_build_array(
      jsonb_build_object('text', '🗑 Да, удалить навсегда', 'callback_data', 'rm:' || tab || ':' || rec_id || ':' || parts[4])),
      jsonb_build_array(jsonb_build_object('text', 'Отмена', 'callback_data', 'back:' || tab || ':' || rec_id || ':' || parts[4])));
    reply := 'Точно удалить?';
  elsif act = 'rm' then
    execute format('delete from public.%I where id = $1', tbl) using rec_id;
    reply := 'Удалено';
  elsif act = 'back' then
    reply := 'Ничего не удалено';
  elsif tab in ('ads', 'messages') then
    if act = 'ok' then
      execute format('update public.%I set is_read = true where id = $1', tbl) using rec_id;
      reply := 'Принято';
    end if;
  elsif act = 'ok' then
    execute format('update public.%I set status = ''approved'' where id = $1', tbl) using rec_id;
    reply := 'Одобрено, анкета уже на сайте';
  else
    execute format('update public.%I set status = ''rejected'' where id = $1', tbl) using rec_id;
    reply := 'Отклонено, на сайте анкеты нет';
  end if;

  -- обновляем кнопки под сообщением, ссылки («Открыть в админке», «Ответить») оставляем
  rows := coalesce(rows, public.telegram_actions(tab, rec_id));
  select coalesce(jsonb_agg(r), '[]'::jsonb) into links
    from jsonb_array_elements(coalesce(cb #> '{message,reply_markup,inline_keyboard}', '[]'::jsonb)) r
   where r -> 0 ? 'url';

  perform net.http_post(
    url := 'https://api.telegram.org/bot' || conf.token || '/editMessageReplyMarkup',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := jsonb_build_object(
      'chat_id', chat,
      'message_id', cb #> '{message,message_id}',
      'reply_markup', jsonb_build_object('inline_keyboard', rows || links)
    ),
    timeout_milliseconds := 10000
  );

  return jsonb_build_object('method', 'answerCallbackQuery', 'callback_query_id', cb ->> 'id',
                            'text', reply, 'show_alert', alert);
exception when others then
  -- без ошибки наружу: иначе Telegram будет повторять запрос
  raise warning 'telegram_webhook: %', sqlerrm;
  return jsonb_build_object('method', 'answerCallbackQuery', 'callback_query_id', cb ->> 'id',
                            'text', 'Не получилось. Попробуйте в админке.', 'show_alert', true);
end;
$$;

revoke all on function public.telegram_webhook(jsonb) from public, authenticated;
grant execute on function public.telegram_webhook(jsonb) to anon;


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
    'chat_ids', to_jsonb(coalesce(conf.chat_ids, '{}')),
    'buttons', conf.secret is not null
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

-- Включает кнопки: сообщает Telegram, куда присылать нажатия. p_url = null — выключить.
-- Возвращает номер запроса, ответ Telegram отдаёт telegram_result.
create or replace function public.telegram_buttons(p_url text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  conf public.telegram_settings;
  key  text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_admin() then
    raise exception 'Только для администратора';
  end if;
  select * into conf from public.telegram_settings;
  if not found then
    raise exception 'Сначала сохраните токен бота';
  end if;

  if p_url is null then
    update public.telegram_settings set secret = null where id;
    return net.http_post(
      url := 'https://api.telegram.org/bot' || conf.token || '/deleteWebhook',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{}'::jsonb,
      timeout_milliseconds := 10000);
  end if;

  if p_url !~ '^https://[a-z0-9.-]+/rest/v1/rpc/telegram_webhook\?apikey=[A-Za-z0-9._-]+$' then
    raise exception 'Неверный адрес для кнопок';
  end if;

  update public.telegram_settings set secret = key where id;
  return net.http_post(
    url := 'https://api.telegram.org/bot' || conf.token || '/setWebhook',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := jsonb_build_object(
      'url', p_url,
      'secret_token', key,
      'allowed_updates', jsonb_build_array('callback_query'),
      'max_connections', 5,
      'drop_pending_updates', true
    ),
    timeout_milliseconds := 10000);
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
  if exists (select 1 from public.telegram_settings where secret is not null) then
    perform public.telegram_buttons(null);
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
  return public.telegram_send(
    '✅ <b>DARKOR подключён</b>' || E'\n' || 'Сюда будут приходить заявки, сообщения и анкеты на проверку.' ||
    case when exists (select 1 from public.telegram_settings where secret is not null)
      then E'\n' || 'Кнопки «Одобрить», «Отклонить» и «Удалить» будут под каждым новым сообщением.'
      else '' end);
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
revoke all on function public.telegram_buttons(text) from public, anon;
revoke all on function public.telegram_disconnect() from public, anon;
revoke all on function public.telegram_test() from public, anon;
revoke all on function public.telegram_result(bigint[]) from public, anon;
grant execute on function public.telegram_status() to authenticated;
grant execute on function public.telegram_save(text, text[]) to authenticated;
grant execute on function public.telegram_buttons(text) to authenticated;
grant execute on function public.telegram_disconnect() to authenticated;
grant execute on function public.telegram_test() to authenticated;
grant execute on function public.telegram_result(bigint[]) to authenticated;

-- сайт сразу увидит новые функции
notify pgrst, 'reload schema';
