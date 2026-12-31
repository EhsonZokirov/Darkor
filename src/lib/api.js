// Все обращения к базе данных собраны здесь, чтобы страницы не знали про Supabase.
import { supabase } from "./supabase";
import { PLACEHOLDER_IMAGE, followersText } from "./format";

function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// Строка из базы → формат, который понимают карточки и профиль блогера.
function toBlogger(row) {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    gender: row.gender,
    category: row.category,
    instagram: followersText(row.instagram) || "—",
    tiktok: followersText(row.tiktok) || "—",
    youtube: followersText(row.youtube) || "—",
    price: row.price || 0,
    image: row.image_url || PLACEHOLDER_IMAGE,
    description: row.description,
    views: row.views || "—",
    likes: row.likes || "—",
    engagement: row.engagement || "—",
    tags: row.tags || [],
    formats: row.formats?.length ? row.formats : ["Рекламная интеграция"],
  };
}

// ---------- Каталог ----------

export async function fetchApprovedBloggers() {
  const rows = check(
    await supabase
      .from("bloggers")
      .select("*")
      .eq("status", "approved")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
  );
  return rows.map(toBlogger);
}

export async function fetchBlogger(id) {
  const row = check(
    await supabase.from("bloggers").select("*").eq("id", id).maybeSingle()
  );
  return row && row.status === "approved" ? toBlogger(row) : null;
}

// ---------- Кабинет блогера ----------

// Своя анкета (в «сыром» виде, как в базе) вместе с личным контактом.
export async function fetchMyBlogger(userId) {
  const row = check(
    await supabase
      .from("bloggers")
      .select("*, blogger_contacts(contact)")
      .eq("user_id", userId)
      .maybeSingle()
  );
  if (!row) return null;

  const contacts = row.blogger_contacts;
  const contact = Array.isArray(contacts) ? contacts[0]?.contact : contacts?.contact;
  return { ...row, contact: contact || "" };
}

export async function uploadAvatar(userId, file) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  // Случайное имя: ссылку на фото ещё не проверенной анкеты нельзя угадать.
  const path = `${userId}/${crypto.randomUUID()}.${ext || "jpg"}`;

  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);

  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

// Создаёт анкету или обновляет существующую. Статус всегда выставляет база.
export async function saveMyBlogger(userId, existingId, fields, contact) {
  let id = existingId;

  if (existingId) {
    check(await supabase.from("bloggers").update(fields).eq("id", existingId));
  } else {
    const row = check(
      await supabase
        .from("bloggers")
        .insert({ ...fields, user_id: userId })
        .select("id")
        .single()
    );
    id = row.id;
  }

  check(
    await supabase.from("blogger_contacts").upsert({ blogger_id: id, contact })
  );
  return id;
}

// ---------- Заявки и сообщения ----------

export async function sendAdRequest(row) {
  check(await supabase.from("ad_requests").insert(row));
}

export async function sendMessage(row) {
  check(await supabase.from("messages").insert(row));
}

// ---------- Вход ----------

export async function fetchRole(userId) {
  const row = check(
    await supabase.from("profiles").select("role").eq("id", userId).maybeSingle()
  );
  return row?.role || "blogger";
}

// ---------- Админка ----------

export async function adminListBloggers() {
  const rows = check(
    await supabase
      .from("bloggers")
      .select("*, blogger_contacts(contact)")
      .order("created_at", { ascending: false })
  );

  return rows.map((row) => {
    const contacts = row.blogger_contacts;
    const contact = Array.isArray(contacts) ? contacts[0]?.contact : contacts?.contact;
    return { ...row, contact: contact || "" };
  });
}

export async function adminSetStatus(id, status) {
  check(await supabase.from("bloggers").update({ status }).eq("id", id));
}

export async function adminDeleteBlogger(id) {
  check(await supabase.from("bloggers").delete().eq("id", id));
}

export async function adminListAdRequests() {
  return check(
    await supabase.from("ad_requests").select("*").order("created_at", { ascending: false })
  );
}

export async function adminListMessages() {
  return check(
    await supabase.from("messages").select("*").order("created_at", { ascending: false })
  );
}

// Отметить заявки/сообщения прочитанными (или вернуть в новые). Ничего не удаляет.
export async function adminSetRead(table, ids, isRead) {
  if (!ids.length) return;
  check(await supabase.from(table).update({ is_read: isRead }).in("id", ids));
}

// Сколько «новых» дел у админа: непрочитанные заявки и сообщения + блогеры на проверке.
export async function adminCountNew() {
  const count = async (table, column, value) => {
    const { count: n, error } = await supabase
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq(column, value);
    return error ? 0 : n || 0;
  };
  const [ads, messages, bloggers, videographers, smm, ai, actors] = await Promise.all([
    count("ad_requests", "is_read", false),
    count("messages", "is_read", false),
    count("bloggers", "status", "pending"),
    count("videographers", "status", "pending"),
    count("smm_applications", "status", "pending"),
    count("ai_specialists", "status", "pending"),
    count("actors", "status", "pending"),
  ]);
  return { ads, messages, bloggers, videographers, smm, ai, actors, total: ads + messages + bloggers + videographers + smm + ai + actors };
}

export async function adminDeleteRow(table, id) {
  check(await supabase.from(table).delete().eq("id", id));
}

// Правка анкеты администратором. Статус анкеты при этом не меняется.
export async function adminUpdateBlogger(id, fields, contact) {
  check(await supabase.from("bloggers").update(fields).eq("id", id));

  if (contact) {
    check(await supabase.from("blogger_contacts").upsert({ blogger_id: id, contact }));
  } else {
    check(await supabase.from("blogger_contacts").delete().eq("blogger_id", id));
  }
}

// Админ добавляет блогера сам (когда тот обратился лично): без аккаунта, сразу одобрен.
export async function adminCreateBlogger(fields, contact) {
  const row = check(
    await supabase.from("bloggers").insert({ ...fields, status: "approved", user_id: null }).select("id").single()
  );
  if (contact) {
    check(await supabase.from("blogger_contacts").upsert({ blogger_id: row.id, contact }));
  }
  return row.id;
}

// ---------- SMM-специалисты ----------

export async function fetchSmmSpecialists() {
  const own = check(
    await supabase
      .from("smm_specialists")
      .select("id, name, city, specialty, services, price, description, image_url")
      .eq("published", true)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
  );

  // Одобренные заявки показываем в том же списке. Если SQL для заявок ещё не выполнен — просто пропускаем.
  let applied;
  try {
    const rows = check(
      await supabase
        .from("smm_applications")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
    );
    applied = rows.map((row) => ({
      id: `app-${row.id}`,
      name: row.name,
      city: row.city,
      specialty: row.specialty,
      services: row.services || [],
      price: row.price || 0,
      description: row.description,
      image_url: row.image_url,
    }));
  } catch {
    applied = [];
  }
  return [...own, ...applied];
}

// Контакты специалистов лежат в отдельной таблице, которую читает только админ.
export async function adminListSmm() {
  const list = (columns) =>
    supabase.from("smm_specialists").select(columns).order("created_at", { ascending: false });

  const result = await list("*, smm_specialist_contacts(instagram, telegram, contact)");
  // Пока supabase/security_fixes.sql не выполнен, таблицы контактов нет — показываем список как раньше.
  if (result.error) return check(await list("*"));

  return result.data.map(({ smm_specialist_contacts: contacts, ...row }) => ({
    ...row,
    ...(Array.isArray(contacts) ? contacts[0] : contacts),
  }));
}

// id === null — создать нового специалиста, иначе обновить существующего.
// contacts = { instagram, telegram, contact }; без него контакты не меняются.
export async function adminSaveSmm(id, fields, contacts) {
  let savedId = id;
  if (id) {
    check(await supabase.from("smm_specialists").update(fields).eq("id", id));
  } else {
    savedId = check(await supabase.from("smm_specialists").insert(fields).select("id").single()).id;
  }
  if (!contacts) return;

  const { error } = await supabase
    .from("smm_specialist_contacts")
    .upsert({ specialist_id: savedId, ...contacts });
  if (error) {
    // Новую карточку без контактов не оставляем: иначе повторное сохранение создаст вторую.
    if (!id) await supabase.from("smm_specialists").delete().eq("id", savedId);
    throw new Error(
      /smm_specialist_contacts/.test(error.message)
        ? "Контакты не сохранены: выполните в Supabase файл supabase/security_fixes.sql"
        : error.message
    );
  }
}

export async function adminDeleteSmm(id) {
  check(await supabase.from("smm_specialists").delete().eq("id", id));
}

// ---------- Реклама ----------

// Действующие баннеры (фильтр по сроку и «включён» делает сама база).
export async function fetchLiveBanners() {
  return check(await supabase.from("ad_banners").select("*").order("id", { ascending: true }));
}

// Учёт показа/клика. Ошибки молча глотаем: статистика не должна ломать сайт.
export async function trackAd(bannerId, kind) {
  try {
    await supabase.rpc("track_ad", { p_banner: bannerId, p_kind: kind });
  } catch {
    /* не страшно */
  }
}

export async function adminListBanners() {
  return check(await supabase.from("ad_banners").select("*").order("created_at", { ascending: false }));
}

// Статистика по дням за всё время; суммы по периодам считает админка.
export async function adminBannerStats() {
  return check(await supabase.from("ad_stats").select("banner_id, day, views, clicks"));
}

export async function adminSaveBanner(id, fields) {
  if (id) {
    check(await supabase.from("ad_banners").update(fields).eq("id", id));
  } else {
    check(await supabase.from("ad_banners").insert(fields));
  }
}

export async function adminDeleteBanner(id) {
  check(await supabase.from("ad_banners").delete().eq("id", id));
}

// ---------- Видеографы ----------

function toVideographer(row) {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    specialty: row.specialty,
    description: row.description,
    image: row.image_url || PLACEHOLDER_IMAGE,
    gallery: row.gallery || [],
  };
}

function withContact(row) {
  const contacts = row.videographer_contacts;
  const contact = Array.isArray(contacts) ? contacts[0]?.contact : contacts?.contact;
  return { ...row, contact: contact || "" };
}

export async function fetchApprovedVideographers() {
  const rows = check(
    await supabase
      .from("videographers")
      .select("*")
      .eq("status", "approved")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
  );
  return rows.map(toVideographer);
}

export async function fetchVideographer(id) {
  const row = check(await supabase.from("videographers").select("*").eq("id", id).maybeSingle());
  return row && row.status === "approved" ? toVideographer(row) : null;
}

// Своя анкета видеографа (как в базе) вместе с личным контактом.
export async function fetchMyVideographer(userId) {
  const row = check(
    await supabase
      .from("videographers")
      .select("*, videographer_contacts(contact)")
      .eq("user_id", userId)
      .maybeSingle()
  );
  return row ? withContact(row) : null;
}

// Создаёт анкету или обновляет существующую. Статус всегда выставляет база.
export async function saveMyVideographer(userId, existingId, fields, contact) {
  let id = existingId;

  if (existingId) {
    check(await supabase.from("videographers").update(fields).eq("id", existingId));
  } else {
    const row = check(
      await supabase
        .from("videographers")
        .insert({ ...fields, user_id: userId })
        .select("id")
        .single()
    );
    id = row.id;
  }

  check(await supabase.from("videographer_contacts").upsert({ videographer_id: id, contact }));
  return id;
}

export async function adminListVideographers() {
  const rows = check(
    await supabase
      .from("videographers")
      .select("*, videographer_contacts(contact)")
      .order("created_at", { ascending: false })
  );
  return rows.map(withContact);
}

export async function adminSetVideographerStatus(id, status) {
  check(await supabase.from("videographers").update({ status }).eq("id", id));
}

export async function adminDeleteVideographer(id) {
  check(await supabase.from("videographers").delete().eq("id", id));
}

// Админ добавляет видеографа сам (id пустой) или правит существующего. Новый сразу «одобрен».
export async function adminSaveVideographer(id, fields, contact) {
  let savedId = id;
  if (id) {
    check(await supabase.from("videographers").update(fields).eq("id", id));
  } else {
    const row = check(
      await supabase
        .from("videographers")
        .insert({ ...fields, status: "approved" })
        .select("id")
        .single()
    );
    savedId = row.id;
  }

  if (contact) {
    check(await supabase.from("videographer_contacts").upsert({ videographer_id: savedId, contact }));
  } else if (id) {
    check(await supabase.from("videographer_contacts").delete().eq("videographer_id", id));
  }
}

// ---------- Заявки SMM-специалистов ----------

function withSmmContact(row) {
  const contacts = row.smm_application_contacts;
  const contact = Array.isArray(contacts) ? contacts[0]?.contact : contacts?.contact;
  return { ...row, contact: contact || "" };
}

// Своя заявка (как в базе) вместе с личным контактом.
export async function fetchMySmmApplication(userId) {
  const row = check(
    await supabase
      .from("smm_applications")
      .select("*, smm_application_contacts(contact)")
      .eq("user_id", userId)
      .maybeSingle()
  );
  return row ? withSmmContact(row) : null;
}

// Создаёт заявку или обновляет существующую. Статус всегда выставляет база.
export async function saveMySmmApplication(userId, existingId, fields, contact) {
  let id = existingId;

  if (existingId) {
    check(await supabase.from("smm_applications").update(fields).eq("id", existingId));
  } else {
    const row = check(
      await supabase.from("smm_applications").insert({ ...fields, user_id: userId }).select("id").single()
    );
    id = row.id;
  }

  check(await supabase.from("smm_application_contacts").upsert({ application_id: id, contact }));
}

export async function adminListSmmApplications() {
  return check(
    await supabase
      .from("smm_applications")
      .select("*, smm_application_contacts(contact)")
      .order("created_at", { ascending: false })
  ).map(withSmmContact);
}

export async function adminSetSmmApplicationStatus(id, status) {
  check(await supabase.from("smm_applications").update({ status }).eq("id", id));
}

export async function adminDeleteSmmApplication(id) {
  check(await supabase.from("smm_applications").delete().eq("id", id));
}

// ---------- AI-специалисты ----------

function toAiSpecialist(row) {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    specialty: row.specialty,
    description: row.description,
    image: row.image_url || PLACEHOLDER_IMAGE,
    gallery: row.gallery || [],
  };
}

function withAiSpecialistContact(row) {
  const contacts = row.ai_specialist_contacts;
  const contact = Array.isArray(contacts) ? contacts[0]?.contact : contacts?.contact;
  return { ...row, contact: contact || "" };
}

export async function fetchApprovedAiSpecialists() {
  const rows = check(
    await supabase
      .from("ai_specialists")
      .select("*")
      .eq("status", "approved")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
  );
  return rows.map(toAiSpecialist);
}

export async function fetchAiSpecialist(id) {
  const row = check(await supabase.from("ai_specialists").select("*").eq("id", id).maybeSingle());
  return row && row.status === "approved" ? toAiSpecialist(row) : null;
}

// Своя анкета AI-специалиста (как в базе) вместе с личным контактом.
export async function fetchMyAiSpecialist(userId) {
  const row = check(
    await supabase
      .from("ai_specialists")
      .select("*, ai_specialist_contacts(contact)")
      .eq("user_id", userId)
      .maybeSingle()
  );
  return row ? withAiSpecialistContact(row) : null;
}

// Создаёт анкету или обновляет существующую. Статус всегда выставляет база.
export async function saveMyAiSpecialist(userId, existingId, fields, contact) {
  let id = existingId;

  if (existingId) {
    check(await supabase.from("ai_specialists").update(fields).eq("id", existingId));
  } else {
    const row = check(
      await supabase
        .from("ai_specialists")
        .insert({ ...fields, user_id: userId })
        .select("id")
        .single()
    );
    id = row.id;
  }

  check(await supabase.from("ai_specialist_contacts").upsert({ ai_specialist_id: id, contact }));
  return id;
}

export async function adminListAiSpecialists() {
  const rows = check(
    await supabase
      .from("ai_specialists")
      .select("*, ai_specialist_contacts(contact)")
      .order("created_at", { ascending: false })
  );
  return rows.map(withAiSpecialistContact);
}

export async function adminSetAiSpecialistStatus(id, status) {
  check(await supabase.from("ai_specialists").update({ status }).eq("id", id));
}

export async function adminDeleteAiSpecialist(id) {
  check(await supabase.from("ai_specialists").delete().eq("id", id));
}

// Админ добавляет AI-специалиста сам (id пустой) или правит существующего. Новый сразу «одобрен».
export async function adminSaveAiSpecialist(id, fields, contact) {
  let savedId = id;
  if (id) {
    check(await supabase.from("ai_specialists").update(fields).eq("id", id));
  } else {
    const row = check(
      await supabase
        .from("ai_specialists")
        .insert({ ...fields, status: "approved" })
        .select("id")
        .single()
    );
    savedId = row.id;
  }

  if (contact) {
    check(await supabase.from("ai_specialist_contacts").upsert({ ai_specialist_id: savedId, contact }));
  } else if (id) {
    check(await supabase.from("ai_specialist_contacts").delete().eq("ai_specialist_id", id));
  }
}


// ---------- Актёры и модели ----------

function toActor(row) {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    specialty: row.specialty,
    age: row.age || null,
    height: row.height || null,
    experience: row.experience || "",
    description: row.description,
    image: row.image_url || PLACEHOLDER_IMAGE,
    gallery: row.gallery || [],
  };
}

function withActorContact(row) {
  const contacts = row.actor_contacts;
  const contact = Array.isArray(contacts) ? contacts[0]?.contact : contacts?.contact;
  return { ...row, contact: contact || "" };
}

export async function fetchApprovedActors() {
  const rows = check(
    await supabase
      .from("actors")
      .select("*")
      .eq("status", "approved")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
  );
  return rows.map(toActor);
}

export async function fetchActor(id) {
  const row = check(await supabase.from("actors").select("*").eq("id", id).maybeSingle());
  return row && row.status === "approved" ? toActor(row) : null;
}

// Своя анкета анкеты (как в базе) вместе с личным контактом.
export async function fetchMyActor(userId) {
  const row = check(
    await supabase
      .from("actors")
      .select("*, actor_contacts(contact)")
      .eq("user_id", userId)
      .maybeSingle()
  );
  return row ? withActorContact(row) : null;
}

// Создаёт анкету или обновляет существующую. Статус всегда выставляет база.
export async function saveMyActor(userId, existingId, fields, contact) {
  let id = existingId;

  if (existingId) {
    check(await supabase.from("actors").update(fields).eq("id", existingId));
  } else {
    const row = check(
      await supabase
        .from("actors")
        .insert({ ...fields, user_id: userId })
        .select("id")
        .single()
    );
    id = row.id;
  }

  check(await supabase.from("actor_contacts").upsert({ actor_id: id, contact }));
  return id;
}

export async function adminListActors() {
  const rows = check(
    await supabase
      .from("actors")
      .select("*, actor_contacts(contact)")
      .order("created_at", { ascending: false })
  );
  return rows.map(withActorContact);
}

export async function adminSetActorStatus(id, status) {
  check(await supabase.from("actors").update({ status }).eq("id", id));
}

export async function adminDeleteActor(id) {
  check(await supabase.from("actors").delete().eq("id", id));
}

// Админ добавляет анкеты сам (id пустой) или правит существующего. Новый сразу «одобрен».
export async function adminSaveActor(id, fields, contact) {
  let savedId = id;
  if (id) {
    check(await supabase.from("actors").update(fields).eq("id", id));
  } else {
    const row = check(
      await supabase
        .from("actors")
        .insert({ ...fields, status: "approved" })
        .select("id")
        .single()
    );
    savedId = row.id;
  }

  if (contact) {
    check(await supabase.from("actor_contacts").upsert({ actor_id: savedId, contact }));
  } else if (id) {
    check(await supabase.from("actor_contacts").delete().eq("actor_id", id));
  }
}


// ---------- Мероприятия ----------

function toEvent(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    image: row.image_url || PLACEHOLDER_IMAGE,
    city: row.city,
    place: row.place || "",
    startsAt: row.starts_at,
    price: row.price || "",
    contact: row.contact || "",
  };
}

// Афиша: будущие события (с запасом в 3 часа, чтобы идущее сейчас не исчезало).
export async function fetchUpcomingEvents() {
  const since = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
  const rows = check(
    await supabase
      .from("events")
      .select("*")
      .eq("published", true)
      .gte("starts_at", since)
      .order("starts_at", { ascending: true })
  );
  return rows.map(toEvent);
}

export async function fetchEvent(id) {
  const row = check(await supabase.from("events").select("*").eq("id", id).maybeSingle());
  return row && row.published ? toEvent(row) : null;
}

export async function adminListEvents() {
  return check(await supabase.from("events").select("*").order("starts_at", { ascending: false }));
}

export async function adminSaveEvent(id, fields) {
  if (id) check(await supabase.from("events").update(fields).eq("id", id));
  else check(await supabase.from("events").insert(fields));
}

export async function adminDeleteEvent(id) {
  check(await supabase.from("events").delete().eq("id", id));
}

// ---------- Уведомления и личные сообщения от админа ----------

// Что видит текущий пользователь (рассылки для него и личные сообщения) + прочитано ли.
export async function fetchMyNotifications() {
  const rows = check(
    await supabase
      .from("notifications")
      .select("id, title, body, audience, created_at")
      .order("created_at", { ascending: false })
      .limit(50)
  );
  const reads = check(await supabase.from("notification_reads").select("notification_id"));
  const seen = new Set(reads.map((r) => r.notification_id));
  return rows.map((row) => ({ ...row, read: seen.has(row.id) }));
}

export async function markNotificationsRead(ids) {
  if (!ids.length) return;
  check(
    await supabase
      .from("notification_reads")
      .upsert(ids.map((id) => ({ notification_id: id })), { onConflict: "notification_id,user_id", ignoreDuplicates: true })
  );
}

export async function adminListNotifications() {
  return check(
    await supabase
      .from("notifications")
      .select("id, title, body, audience, target_user, created_at")
      .order("created_at", { ascending: false })
      .limit(100)
  );
}

// audience: all | blogger | videographer | smm | ai | actor | user (тогда нужен targetUser)
export async function adminSendNotification({ title, body, audience, targetUser }) {
  check(
    await supabase.from("notifications").insert({
      title: title.trim(),
      body: body.trim(),
      audience,
      target_user: audience === "user" ? targetUser : null,
    })
  );
}

export async function adminDeleteNotification(id) {
  check(await supabase.from("notifications").delete().eq("id", id));
}

export async function adminAudienceSize(audience) {
  return check(await supabase.rpc("notification_audience_size", { p_audience: audience })) ?? 0;
}

// ---------- Telegram-бот для админов ----------

export async function telegramStatus() {
  return check(await supabase.rpc("telegram_status"));
}

export async function telegramSave(token, chatIds) {
  check(await supabase.rpc("telegram_save", { p_token: token, p_chat_ids: chatIds }));
}

export async function telegramDisconnect() {
  check(await supabase.rpc("telegram_disconnect"));
}

// Включает кнопки «Одобрить / Отклонить / Удалить»: Telegram будет присылать нажатия прямо в базу.
// Публичный ключ в адресе не секрет, запросы Telegram база проверяет по отдельному секрету.
export async function telegramEnableButtons() {
  const url = `${import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/telegram_webhook?apikey=${import.meta.env.VITE_SUPABASE_ANON_KEY}`;
  const id = check(await supabase.rpc("telegram_buttons", { p_url: url }));
  const results = await telegramWait([id]);
  if (results?.[0].ok) return true;
  // Telegram не подтвердил адрес: убираем кнопки, иначе они ничего не будут делать
  check(await supabase.rpc("telegram_buttons", { p_url: null }));
  return false;
}

// Отправляет пробное сообщение и ждёт ответа Telegram.
// Возвращает [{ ok, code }] по каждому получателю или null, если ответа так и нет.
export async function telegramTest() {
  return telegramWait(check(await supabase.rpc("telegram_test")));
}

// Ждёт ответа Telegram на запросы до 15 секунд.
async function telegramWait(ids) {
  for (let i = 0; i < 15; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const results = check(await supabase.rpc("telegram_result", { p_ids: ids }));
    if (results.length === ids.length) return results;
  }
  return null;
}
