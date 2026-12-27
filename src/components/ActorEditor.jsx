import { useEffect, useMemo, useState } from "react";
import { usePhotoCrop, CROP_RATIO } from "../hooks/usePhotoCrop";
import { FiX } from "react-icons/fi";
import PrivacyConsent from "./PrivacyConsent";
import { uploadAvatar } from "../lib/api";
import { CONTACT_HINT, isValidContact } from "../lib/validate";
import { hasLink, looksLikeAccount } from "../lib/format";
import { useT } from "../i18n/lang";

const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_GALLERY = 6;

function Field({ id, label, error, children }) {
  const t = useT();
  return (
    <div className="form-group">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <span className="field-error">{t(error)}</span>}
    </div>
  );
}

// Миниатюра новой (ещё не загруженной) фотографии.
function NewThumb({ file, onRemove, label }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <div className="vg-thumb">
      <img src={url} alt="" />
      <button type="button" onClick={onRemove} aria-label={label}>
        <FiX aria-hidden="true" />
      </button>
    </div>
  );
}

// Форма анкеты. Одна и та же для анкеты (mode="owner") и для админа (mode="admin").
// item — анкета «как в базе» (с полем contact) или null для новой.
// onSave(fields, contact) сохраняет данные; ownerId — чья папка в хранилище для загрузки фото.
function ActorEditor({ item, ownerId, mode = "owner", onSave, onSaved, onCancel, submitLabel }) {
  const t = useT();
  const admin = mode === "admin";
  const [form, setForm] = useState({
    name: item?.name || "",
    city: item?.city || "",
    specialty: item?.specialty || "",
    age: item?.age ? String(item.age) : "",
    height: item?.height ? String(item.height) : "",
    experience: item?.experience || "",
    contact: item?.contact || "",
    description: item?.description || "",
    agree: admin || Boolean(item),
  });
  const [photo, setPhoto] = useState(null);
  const [keptGallery, setKeptGallery] = useState(item?.gallery || []);
  const [newGallery, setNewGallery] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");

  const photoPreview = useMemo(() => (photo ? URL.createObjectURL(photo) : ""), [photo]);
  useEffect(() => () => photoPreview && URL.revokeObjectURL(photoPreview), [photoPreview]);
  const photoSrc = photoPreview || item?.image_url || "";
  const galleryCount = keptGallery.length + newGallery.length;

  const update = (field, value) => {
    setForm((c) => ({ ...c, [field]: value }));
    setErrors((c) => ({ ...c, [field]: "" }));
  };

  // Проверка одного файла; возвращает текст ошибки или "".
  const badFile = (file) =>
    !TYPES.includes(file.type) ? t("Нужен файл JPG, PNG или WebP") : file.size > MAX_BYTES ? t("Фото больше 3 МБ") : "";

  const crop = usePhotoCrop(CROP_RATIO.wide, (f) => setPhoto(f));

  function choosePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const error = badFile(file);
    setErrors((c) => ({ ...c, photo: error }));
    if (!error) crop.open(file);
  }

  function chooseGallery(event) {
    const files = [...(event.target.files || [])];
    event.target.value = "";
    if (!files.length) return;

    let error = "";
    const accepted = [];
    for (const file of files) {
      const problem = badFile(file);
      if (problem) {
        error = problem;
      } else if (galleryCount + accepted.length >= MAX_GALLERY) {
        error = t("Не больше {n} фото работ", { n: MAX_GALLERY });
      } else {
        accepted.push(file);
      }
    }
    setErrors((c) => ({ ...c, gallery: error }));
    if (accepted.length) setNewGallery((c) => [...c, ...accepted]);
  }

  function validate() {
    const found = {};
    if (form.name.trim().length < 2 || form.name.trim().length > 80) found.name = "Введите имя или студию (от 2 до 80 символов)";
    else if (looksLikeAccount(form.name)) found.name = "Без ссылок и @";
    if (form.city.trim().length < 2) found.city = "Укажите город";
    else if (looksLikeAccount(form.city)) found.city = "Без ссылок и @";
    if (form.specialty.trim().length < 2 || form.specialty.trim().length > 120) found.specialty = "Укажите специализацию (от 2 до 120 символов)";
    else if (looksLikeAccount(form.specialty)) found.specialty = "Без ссылок и @";
    if (form.age.trim() && !(/^\d+$/.test(form.age.trim()) && Number(form.age) >= 18 && Number(form.age) <= 99)) found.age = "Возраст от 18 до 99";
    if (form.height.trim() && !(/^\d+$/.test(form.height.trim()) && Number(form.height) >= 80 && Number(form.height) <= 250)) found.height = "Рост в см, от 80 до 250";
    if (form.experience.trim().length > 300) found.experience = "Не длиннее 300 символов";
    else if (hasLink(form.experience)) found.experience = "Без ссылок";
    // у админа контакт необязателен (например, у анкеты, которого он добавил по телефону)
    if ((!admin || form.contact.trim()) && !isValidContact(form.contact)) found.contact = CONTACT_HINT;
    if (form.description.trim().length < 10) found.description = "Расскажите о себе хотя бы в одном-двух предложениях";
    else if (form.description.trim().length > 2000) found.description = "Не длиннее 2000 символов";
    else if (hasLink(form.description)) found.description = "В описании нельзя оставлять ссылки";
    if (!photoSrc) found.photo = "Добавьте фото — без него анкету отправить нельзя";
    if (!form.agree) found.agree = "Нужно ваше согласие на публикацию";
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`vg-${first}`)?.focus();
      return;
    }

    setSaving(true);
    setServerError("");
    try {
      const image_url = photo ? await uploadAvatar(ownerId, photo) : item?.image_url || null;
      const uploaded = [];
      for (const file of newGallery) uploaded.push(await uploadAvatar(ownerId, file));

      await onSave(
        {
          name: form.name.trim(),
          city: form.city.trim(),
          specialty: form.specialty.trim(),
          age: form.age.trim() ? Number(form.age) : null,
          height: form.height.trim() ? Number(form.height) : null,
          experience: form.experience.trim() || null,
          description: form.description.trim(),
          image_url,
          gallery: [...keptGallery, ...uploaded],
        },
        form.contact.trim()
      );
      await onSaved();
    } catch (error) {
      setServerError(error.message);
      setSaving(false);
    }
  }

  return (
    <form className={admin ? "editor-form" : "add-blogger-form"} onSubmit={handleSubmit} noValidate>
      {crop.node}
      {admin && <h3>{item ? `${t("Правка анкеты:")} ${item.name}` : t("Новая анкета")}</h3>}

      <div className="form-grid">
        <Field id="vg-name" label={t("Имя или студия")} error={errors.name}>
          <input id="vg-name" type="text" value={form.name} aria-invalid={Boolean(errors.name)} onChange={(e) => update("name", e.target.value)} />
        </Field>
        <Field id="vg-city" label={t("Город")} error={errors.city}>
          <input id="vg-city" type="text" value={form.city} placeholder={t("Например: Душанбе")} aria-invalid={Boolean(errors.city)} onChange={(e) => update("city", e.target.value)} />
        </Field>
        <Field id="vg-specialty" label={t("Специализация")} error={errors.specialty}>
          <input id="vg-specialty" type="text" value={form.specialty} placeholder={t("Например: актёр, фотомодель, кастинги")} aria-invalid={Boolean(errors.specialty)} onChange={(e) => update("specialty", e.target.value)} />
        </Field>
        <Field id="vg-age" label={t("Возраст (необязательно)")} error={errors.age}>
          <input id="vg-age" type="text" inputMode="numeric" value={form.age} aria-invalid={Boolean(errors.age)} onChange={(e) => update("age", e.target.value)} />
        </Field>
        <Field id="vg-height" label={t("Рост, см (необязательно)")} error={errors.height}>
          <input id="vg-height" type="text" inputMode="numeric" value={form.height} aria-invalid={Boolean(errors.height)} onChange={(e) => update("height", e.target.value)} />
        </Field>
        <Field id="vg-contact" label={t("Телефон, Telegram или e-mail")} error={errors.contact}>
          <input id="vg-contact" type="text" value={form.contact} placeholder={t("+992 ... или @username")} aria-invalid={Boolean(errors.contact)} onChange={(e) => update("contact", e.target.value)} />
        </Field>
      </div>

      <Field id="vg-experience" label={t("Опыт (необязательно)")} error={errors.experience}>
        <input id="vg-experience" type="text" value={form.experience} placeholder={t("Например: 3 рекламы, 1 клип, театр")} aria-invalid={Boolean(errors.experience)} onChange={(e) => update("experience", e.target.value)} />
      </Field>

      <Field id="vg-description" label={t("О себе и своих работах")} error={errors.description}>
        <textarea id="vg-description" rows="5" value={form.description} aria-invalid={Boolean(errors.description)} onChange={(e) => update("description", e.target.value)} />
      </Field>

      <Field id="vg-photo" label={t("Ваше фото (JPG, PNG или WebP, до 3 МБ)")} error={errors.photo}>
        <div className="photo-upload">
          {photoSrc && <img src={photoSrc} alt="" />}
          {photoSrc && (
            <button type="button" className="btn btn-ghost crop-edit" onClick={() => crop.edit(photoSrc)} disabled={crop.loading}>
              {t("Изменить кадр")}
            </button>
          )}
          {crop.error && <span className="field-error">{t(crop.error)}</span>}
          <input id="vg-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
        </div>
      </Field>

      <Field
        id="vg-gallery"
        label={`${t("Фото работ")} (${galleryCount} ${t("из")} ${MAX_GALLERY})`}
        error={errors.gallery}
      >
        {galleryCount > 0 && (
          <div className="vg-thumbs">
            {keptGallery.map((url) => (
              <div className="vg-thumb" key={url}>
                <img src={url} alt="" />
                <button type="button" aria-label={t("Убрать фото")} onClick={() => setKeptGallery((c) => c.filter((u) => u !== url))}>
                  <FiX aria-hidden="true" />
                </button>
              </div>
            ))}
            {newGallery.map((file, index) => (
              <NewThumb
                key={`${file.name}-${file.size}-${index}`}
                file={file}
                label={t("Убрать фото")}
                onRemove={() => setNewGallery((c) => c.filter((_, i) => i !== index))}
              />
            ))}
          </div>
        )}
        {galleryCount < MAX_GALLERY && (
          <input id="vg-gallery" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={chooseGallery} />
        )}
      </Field>

      {!admin && (
        <>
          <label className="checkbox" htmlFor="vg-agree">
            <input id="vg-agree" type="checkbox" checked={form.agree} onChange={(e) => update("agree", e.target.checked)} />
            <span>{t("Я согласен(на) на публикацию этих данных в каталоге DARKOR")}</span>
          </label>
          {errors.agree && <span className="field-error">{t(errors.agree)}</span>}
          <PrivacyConsent text="Отправляя анкету, вы соглашаетесь с {link}." />
        </>
      )}

      {serverError && <p className="form-error">{t("Не удалось сохранить:")} {serverError}</p>}

      <div className="admin-actions">
        <button type="submit" className={admin ? "btn btn-primary" : "add-blogger-button"} disabled={saving}>
          {saving ? t("Сохраняем...") : submitLabel || t("Сохранить")}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" disabled={saving} onClick={onCancel}>
            {t("Отмена")}
          </button>
        )}
      </div>
    </form>
  );
}

export default ActorEditor;
