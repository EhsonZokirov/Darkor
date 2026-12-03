import { useCallback, useEffect, useMemo, useState } from "react";
import { usePhotoCrop, CROP_RATIO } from "../hooks/usePhotoCrop";
import { FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import { adminDeleteEvent, adminListEvents, adminSaveEvent, uploadAvatar } from "../lib/api";
import { hasLink } from "../lib/format";
import { useLang } from "../i18n/lang";

const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

// Значение для <input type="datetime-local"> из ISO-даты.
function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function EventEditor({ item, adminId, onSaved, onCancel }) {
  const { t } = useLang();
  const [form, setForm] = useState({
    title: item?.title || "",
    city: item?.city || "",
    place: item?.place || "",
    startsAt: toLocalInput(item?.starts_at),
    price: item?.price || "",
    contact: item?.contact || "",
    description: item?.description || "",
    published: item ? item.published : true,
  });
  const [photo, setPhoto] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ""), [photo]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  const photoSrc = preview || item?.image_url || "";

  const update = (field, value) => {
    setForm((c) => ({ ...c, [field]: value }));
    setErrors((c) => ({ ...c, [field]: "" }));
  };

  const crop = usePhotoCrop(CROP_RATIO.poster, (f) => setPhoto(f));

  function choosePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const error = !TYPES.includes(file.type) ? "Нужен файл JPG, PNG или WebP" : file.size > MAX_BYTES ? "Фото больше 3 МБ" : "";
    setErrors((c) => ({ ...c, photo: error }));
    if (!error) crop.open(file);
  }

  function validate() {
    const found = {};
    const len = (v) => v.trim().length;
    if (len(form.title) < 3 || len(form.title) > 120) found.title = "Название от 3 до 120 символов";
    if (len(form.city) < 2) found.city = "Укажите город";
    if (!form.startsAt || Number.isNaN(new Date(form.startsAt).getTime())) found.startsAt = "Укажите дату и время";
    if (len(form.place) > 160) found.place = "Не длиннее 160 символов";
    if (len(form.price) > 60) found.price = "Не длиннее 60 символов";
    if (len(form.description) < 10) found.description = "Опишите мероприятие хотя бы в одном-двух предложениях";
    else if (len(form.description) > 3000) found.description = "Не длиннее 3000 символов";
    else if (hasLink(form.description)) found.description = "В описании нельзя оставлять ссылки";
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`ev-${first}`)?.focus();
      return;
    }

    setSaving(true);
    setServerError("");
    try {
      const image_url = photo ? await uploadAvatar(adminId, photo) : item?.image_url || null;
      await adminSaveEvent(item?.id, {
        title: form.title.trim(),
        city: form.city.trim(),
        place: form.place.trim() || null,
        starts_at: new Date(form.startsAt).toISOString(),
        price: form.price.trim() || null,
        contact: form.contact.trim() || null,
        description: form.description.trim(),
        image_url,
        published: form.published,
      });
      await onSaved();
    } catch (error) {
      setServerError(error.message);
      setSaving(false);
    }
  }

  const field = (id, label, input) => (
    <div className="form-group">
      <label htmlFor={`ev-${id}`}>{label}</label>
      {input}
      {errors[id] && <span className="field-error">{t(errors[id])}</span>}
    </div>
  );

  return (
    <form className="editor-form" onSubmit={handleSubmit} noValidate>
      {crop.node}
      <h3>{item ? `${t("Правка мероприятия:")} ${item.title}` : t("Новое мероприятие")}</h3>

      <div className="form-grid">
        {field("title", t("Название"), <input id="ev-title" type="text" value={form.title} onChange={(e) => update("title", e.target.value)} />)}
        {field("startsAt", t("Дата и время"), <input id="ev-startsAt" type="datetime-local" value={form.startsAt} onChange={(e) => update("startsAt", e.target.value)} />)}
        {field("city", t("Город"), <input id="ev-city" type="text" value={form.city} onChange={(e) => update("city", e.target.value)} />)}
        {field("place", t("Место (зал, адрес)"), <input id="ev-place" type="text" value={form.place} onChange={(e) => update("place", e.target.value)} />)}
        {field("price", t("Цена (например: Бесплатно или от 100 сом)"), <input id="ev-price" type="text" value={form.price} onChange={(e) => update("price", e.target.value)} />)}
        {field("contact", t("Организатор / контакт (необязательно)"), <input id="ev-contact" type="text" value={form.contact} onChange={(e) => update("contact", e.target.value)} />)}
      </div>

      {field("description", t("Описание"), <textarea id="ev-description" rows="5" value={form.description} onChange={(e) => update("description", e.target.value)} />)}

      {field(
        "photo",
        t("Афиша (JPG, PNG или WebP, до 3 МБ)"),
        <div className="photo-upload">
          {photoSrc && <img src={photoSrc} alt="" />}
          {photoSrc && (
            <button type="button" className="btn btn-ghost crop-edit" onClick={() => crop.edit(photoSrc)} disabled={crop.loading}>
              {t("Изменить кадр")}
            </button>
          )}
          {crop.error && <span className="field-error">{t(crop.error)}</span>}
          <input id="ev-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
        </div>
      )}

      <label className="checkbox" htmlFor="ev-published">
        <input id="ev-published" type="checkbox" checked={form.published} onChange={(e) => update("published", e.target.checked)} />
        <span>{t("Показывать в афише")}</span>
      </label>

      {serverError && <p className="form-error">{t("Не удалось сохранить:")} {serverError}</p>}

      <div className="admin-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? t("Сохраняем...") : t("Сохранить")}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
          {t("Отмена")}
        </button>
      </div>
    </form>
  );
}

// Вкладка «Мероприятия» в админке: добавление, правка, скрытие и удаление.
function EventsAdmin({ adminId }) {
  const { lang, t } = useLang();
  const [state, setState] = useState({ loaded: false, error: "", list: [] });
  const [editing, setEditing] = useState(null); // null | "new" | id
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      setState({ loaded: true, error: "", list: await adminListEvents() });
    } catch (error) {
      setState({ loaded: true, error: error.message, list: [] });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(item) {
    setBusy(item.id);
    try {
      await adminDeleteEvent(item.id);
      await load();
    } catch (error) {
      setState((s) => ({ ...s, error: error.message }));
    } finally {
      setBusy(null);
    }
  }

  const afterSave = async () => {
    setEditing(null);
    await load();
  };

  if (!state.loaded) return <p className="admin-empty">{t("Загружаем...")}</p>;

  if (state.error && state.list.length === 0) {
    return (
      <p className="form-note admin-setup">
        {t("Чтобы вести афишу, один раз выполните в Supabase SQL из файла supabase/events.sql (см. README).")} ({state.error})
      </p>
    );
  }

  const fmt = (iso) => new Date(iso).toLocaleString(lang === "tg" ? ["tg-TJ", "ru-RU"] : "ru-RU", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="admin-list vg-admin">
      {state.error && <p className="form-error">{state.error}</p>}

      {editing === "new" ? (
        <EventEditor adminId={adminId} onSaved={afterSave} onCancel={() => setEditing(null)} />
      ) : (
        <div className="admin-actions">
          <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
            <FiPlus aria-hidden="true" /> {t("Добавить мероприятие")}
          </button>
        </div>
      )}

      {state.list.length === 0 && editing !== "new" && <p className="admin-empty">{t("Мероприятий пока нет.")}</p>}

      {state.list.map((item) =>
        editing === item.id ? (
          <EventEditor key={item.id} item={item} adminId={adminId} onSaved={afterSave} onCancel={() => setEditing(null)} />
        ) : (
          <article className="admin-item card-surface vg-admin-item" key={item.id} data-ev-id={item.id}>
            {item.image_url && <img src={item.image_url} alt="" />}
            <div className="admin-item-body">
              <div className="admin-item-top">
                <h3>{item.title}</h3>
                <span className={`status-badge status-${item.published ? "approved" : "rejected"}`}>
                  {item.published ? t("В афише") : t("Скрыто")}
                </span>
              </div>
              <p className="admin-meta">
                {fmt(item.starts_at)} · {item.city}
                {item.place ? `, ${item.place}` : ""}
                {item.price ? ` · ${item.price}` : ""}
              </p>
              <p className="admin-text">{item.description}</p>
              <div className="admin-actions">
                <button type="button" className="btn btn-ghost" disabled={busy === item.id} onClick={() => setEditing(item.id)}>
                  <FiEdit2 aria-hidden="true" /> {t("Редактировать")}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={busy === item.id}
                  onClick={() => {
                    if (window.confirm(t("Удалить мероприятие «{name}»?", { name: item.title }))) remove(item);
                  }}
                >
                  <FiTrash2 aria-hidden="true" /> {t("Удалить")}
                </button>
              </div>
            </div>
          </article>
        )
      )}
    </div>
  );
}

export default EventsAdmin;
