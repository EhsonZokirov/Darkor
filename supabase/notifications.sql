-- =========================================================
--  DARKOR — уведомления и личные сообщения от админа
--  Supabase → SQL Editor → вставить → Run (один раз; можно повторять).
--  Запускать ПОСЛЕ schema.sql (и после videographers/ai/actors/smm_applications.sql,
--  если эти разделы используются — для рассылки по ролям).
--
--  audience: all | blogger | videographer | smm | ai | actor | user
--  user — личное сообщение одному человеку (target_user).
-- =========================================================

create table if not exists public.notifications (
  id          bigint generated always as identity primary key,
  title       text not null check (char_length(title) between 1 and 120),
  body        text not null check (char_length(body) between 1 and 2000),
  audience    text not null default 'all'
              check (audience in ('all', 'blogger', 'videographer', 'smm', 'ai', 'actor', 'user')),
  target_user uuid references auth.users (id) on delete cascade,
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  check ((audience = 'user') = (target_user is not null))
);

create index if not exists notifications_created_idx on public.notifications (created_at desc);

create table if not exists public.notification_reads (
  notification_id bigint not null references public.notifications (id) on delete cascade,
  user_id         uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  read_at         timestamptz not null default now(),
  primary key (notification_id, user_id)
);

-- В каких ролях состоит текущий пользователь (есть ли у него анкета в разделе).
-- Раздел, чьей таблицы ещё нет, просто пропускается.
create or replace function public.my_notification_audiences()
returns text[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result text[] := array['all'];
  pair   text[];
  found  boolean;
begin
  if auth.uid() is null then
    return result;
  end if;

  foreach pair slice 1 in array array[
    ['blogger', 'bloggers'],
    ['videographer', 'videographers'],
    ['smm', 'smm_applications'],
    ['ai', 'ai_specialists'],
    ['actor', 'actors']
  ] loop
    if to_regclass('public.' || pair[2]) is not null then
      execute format('select exists (select 1 from public.%I where user_id = $1)', pair[2])
        into found using auth.uid();
      if found then
        result := result || pair[1];
      end if;
    end if;
  end loop;

  return result;
end;
$$;

-- Сколько человек получит рассылку (только админ).
create or replace function public.notification_audience_size(p_audience text)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  tbl text;
  n   integer;
begin
  if not public.is_admin() then
    raise exception 'Только для администратора';
  end if;

  if p_audience = 'all' then
    select count(*) into n from public.profiles;
    return n;
  end if;

  tbl := case p_audience
    when 'blogger' then 'bloggers'
    when 'videographer' then 'videographers'
    when 'smm' then 'smm_applications'
    when 'ai' then 'ai_specialists'
    when 'actor' then 'actors'
    else null
  end;

  if tbl is null or to_regclass('public.' || tbl) is null then
    return 0;
  end if;

  execute format('select count(distinct user_id) from public.%I where user_id is not null', tbl) into n;
  return n;
end;
$$;

alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;

drop policy if exists "notifications read" on public.notifications;
create policy "notifications read" on public.notifications
  for select to authenticated using (
    public.is_admin()
    or audience = 'all'
    or (audience = 'user' and target_user = auth.uid())
    or audience = any (public.my_notification_audiences())
  );

drop policy if exists "notifications insert admin" on public.notifications;
create policy "notifications insert admin" on public.notifications
  for insert to authenticated with check (public.is_admin());

drop policy if exists "notifications update admin" on public.notifications;
create policy "notifications update admin" on public.notifications
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "notifications delete admin" on public.notifications;
create policy "notifications delete admin" on public.notifications
  for delete to authenticated using (public.is_admin());

drop policy if exists "reads own select" on public.notification_reads;
create policy "reads own select" on public.notification_reads
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "reads own insert" on public.notification_reads;
create policy "reads own insert" on public.notification_reads
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "reads own delete" on public.notification_reads;
create policy "reads own delete" on public.notification_reads
  for delete to authenticated using (user_id = auth.uid());

grant execute on function public.my_notification_audiences() to authenticated;
grant execute on function public.notification_audience_size(text) to authenticated;
