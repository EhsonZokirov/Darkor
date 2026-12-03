-- =========================================================
--  DARKOR — 5 примеров SMM-специалистов (3 девушки и 2 парня)
--  Запускать ПОСЛЕ schema.sql: Supabase → SQL Editor → вставить → Run.
--
--  Это демонстрационные анкеты, чтобы раздел SMM не был пустым.
--  Фото — нарисованные аватары из public/smm/ (замените на настоящие в админке). Контакты не заполнены: «Связаться» работает через форму сайта.
--  Настоящие данные внесите в Админ → SMM (правка/удаление анкеты).
--  Скрипт можно запускать повторно: анкета с таким же именем второй раз не создаётся.
-- =========================================================

insert into public.smm_specialists (name, city, specialty, services, price, description, image_url, published)
select v.name, v.city, v.specialty, v.services, v.price, v.description, v.image_url, true
from (values
  ('Мадина Рахимова', 'Душанбе', 'SMM-менеджер',
   array['Ведение Instagram', 'Контент-план', 'Stories', 'Reels'], 1500,
   'Веду аккаунты кафе и магазинов: стратегия, контент-план, сторис и Reels. Отчёт по охватам каждый месяц.', '/smm/madina.svg'),
  ('Фарҳод Салимов', 'Худжанд', 'Таргетолог',
   array['Таргет Instagram', 'Таргет Facebook', 'Аналитика'], 2000,
   'Настраиваю таргетированную рекламу для бизнеса: тесты креативов, оптимизация бюджета, понятные отчёты.', '/smm/farhod.svg'),
  ('Нигина Одинаева', 'Душанбе', 'Контент-мейкер',
   array['Копирайтинг', 'Сценарии Reels', 'Визуал для соцсетей'], 1200,
   'Пишу тексты и сценарии для коротких видео, придумываю рубрики, которые нравятся подписчикам.', '/smm/nigina.svg'),
  ('Достон Шарипов', 'Душанбе', 'Продюсер соцсетей',
   array['Запуск аккаунтов', 'Продвижение блогеров', 'Работа с рекламой у блогеров'], 2500,
   'Запускаю аккаунты с нуля, помогаю блогерам и брендам находить друг друга и договариваться о рекламе.', '/smm/doston.svg'),
  ('Зарина Мирзоева', 'Бохтар', 'SMM-специалист',
   array['Ведение TikTok', 'Ведение Instagram', 'Монтаж Reels'], 1000,
   'Веду TikTok и Instagram для локального бизнеса, снимаю и монтирую короткие ролики, отвечаю в директ.', '/smm/zarina.svg')
) as v(name, city, specialty, services, price, description, image_url)
where not exists (select 1 from public.smm_specialists s where s.name = v.name);

-- Если анкеты уже были добавлены без фото — проставим картинки.
update public.smm_specialists set image_url = '/smm/madina.svg' where name = 'Мадина Рахимова' and image_url is null;
update public.smm_specialists set image_url = '/smm/farhod.svg' where name = 'Фарҳод Салимов' and image_url is null;
update public.smm_specialists set image_url = '/smm/nigina.svg' where name = 'Нигина Одинаева' and image_url is null;
update public.smm_specialists set image_url = '/smm/doston.svg' where name = 'Достон Шарипов' and image_url is null;
update public.smm_specialists set image_url = '/smm/zarina.svg' where name = 'Зарина Мирзоева' and image_url is null;
