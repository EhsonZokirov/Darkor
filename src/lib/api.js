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
  const path = `${userId}/${Date.now()}.${ext || "jpg"}`;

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
  const [ads, messages, bloggers, videographers, smm] = await Promise.all([
    count("ad_requests", "is_read", false),
    count("messages", "is_read", false),
    count("bloggers", "status", "pending"),
    count("videographers", "status", "pending"),
    count("smm_applications", "status", "pending"),
  ]);
  return { ads, messages, bloggers, videographers, smm, total: ads + messages + bloggers + videographers + smm };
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

// ---------- SMM-специалисты ----------

export async function fetchSmmSpecialists() {
  const own = check(
    await supabase
      .from("smm_specialists")
      .select("*")
      .eq("published", true)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
  );

  // Одобренные заявки показываем в том же списке. Если SQL для заявок ещё не выполнен — просто пропускаем.
  let applied = [];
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

export async function adminListSmm() {
  return check(
    await supabase.from("smm_specialists").select("*").order("created_at", { ascending: false })
  );
}

// id === null — создать нового специалиста, иначе обновить существующего.
export async function adminSaveSmm(id, fields) {
  if (id) {
    check(await supabase.from("smm_specialists").update(fields).eq("id", id));
  } else {
    check(await supabase.from("smm_specialists").insert(fields));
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
