import { useEffect, useMemo, useState } from "react";
import { usePhotoCrop, CROP_RATIO } from "../hooks/usePhotoCrop";
import PrivacyConsent from "./PrivacyConsent";
import { uploadAvatar } from "../lib/api";
import { CONTACT_HINT, isValidContact } from "../lib/validate";
import { hasLink, looksLikeAccount } from "../lib/format";
import { useT } from "../i18n/lang";

const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

const toList = (text) =>
  text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 12);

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

// Анкета SMM-специалиста (заполняет сам специалист; уходит на проверку).
function SmmApplicationForm({ item, ownerId, onSave, onSaved, onCancel, submitLabel }) {
  const t = useT();
  const [form, setForm] = useState({
    name: item?.name || "",
    city: item?.city || "",
    specialty: item?.specialty || "",
    services: (item?.services || []).join(", "),
    price: item?.price > 0 ? String(item.price) : "",
    contact: item?.contact || "",
    description: item?.description || "",
    agree: Boolean(item),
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

  const crop = usePhotoCrop(CROP_RATIO.smm, (f) => setPhoto(f));

  function choosePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const error = !TYPES.includes(file.type)
      ? t("Нужен файл JPG, PNG или WebP")
      : file.size > MAX_BYTES
        ? t("Фото больше 3 МБ")
        : "";
    setErrors((c) => ({ ...c, photo: error }));
    if (!error) crop.open(file);
  }

  function validate() {
    const found = {};
    const len = (v) => v.trim().length;
    if (len(form.name) < 2 || len(form.name) > 80) found.name = "Введите имя (от 2 до 80 символов)";
    else if (looksLikeAccount(form.name)) found.name = "Без ссылок и @";
    if (len(form.city) < 2) found.city = "Укажите город";
    else if (looksLikeAccount(form.city)) found.city = "Без ссылок и @";
    if (len(form.specialty) < 2 || len(form.specialty) > 120) found.specialty = "Укажите специализацию (от 2 до 120 символов)";
    else if (looksLikeAccount(form.specialty)) found.specialty = "Без ссылок и @";
    if (form.price.trim() && !/^\d+$/.test(form.price.trim())) found.price = "Только цифры";
    if (!isValidContact(form.contact)) found.contact = CONTACT_HINT;
    if (len(form.description) < 10) found.description = "Расскажите о себе хотя бы в одном-двух предложениях";
    else if (len(form.description) > 2000) found.description = "Не длиннее 2000 символов";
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
      document.getElementById(`sa-${first}`)?.focus();
      return;
    }

    setSaving(true);
    setServerError("");
    try {
      const image_url = photo ? await uploadAvatar(ownerId, photo) : item?.image_url || null;
      await onSave(
        {
          name: form.name.trim(),
          city: form.city.trim(),
          specialty: form.specialty.trim(),
          services: toList(form.services),
          price: form.price.trim() ? Math.min(Number(form.price), 100000000) : 0,
          description: form.description.trim(),
          image_url,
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
    <form className="add-blogger-form" onSubmit={handleSubmit} noValidate>
      {crop.node}
      <div className="form-grid">
        <Field id="sa-name" label={t("Имя")} error={errors.name}>
          <input id="sa-name" type="text" value={form.name} aria-invalid={Boolean(errors.name)} onChange={(e) => update("name", e.target.value)} />
        </Field>
        <Field id="sa-city" label={t("Город")} error={errors.city}>
          <input id="sa-city" type="text" value={form.city} placeholder={t("Например: Душанбе")} aria-invalid={Boolean(errors.city)} onChange={(e) => update("city", e.target.value)} />
        </Field>
        <Field id="sa-specialty" label={t("Специализация")} error={errors.specialty}>
          <input id="sa-specialty" type="text" value={form.specialty} placeholder={t("Например: SMM-менеджер, таргетолог")} aria-invalid={Boolean(errors.specialty)} onChange={(e) => update("specialty", e.target.value)} />
        </Field>
        <Field id="sa-price" label={t("Стоимость услуг от, сом (0 — по запросу)")} error={errors.price}>
          <input id="sa-price" type="text" inputMode="numeric" value={form.price} aria-invalid={Boolean(errors.price)} onChange={(e) => update("price", e.target.value)} />
        </Field>
        <Field id="sa-contact" label={t("Телефон, Telegram или e-mail")} error={errors.contact}>
          <input id="sa-contact" type="text" value={form.contact} placeholder={t("+992 ... или @username")} aria-invalid={Boolean(errors.contact)} onChange={(e) => update("contact", e.target.value)} />
        </Field>
      </div>

      <Field id="sa-services" label={t("Услуги (через запятую)")}>
        <input id="sa-services" type="text" value={form.services} placeholder={t("Таргет, Reels, Ведение соцсетей")} onChange={(e) => update("services", e.target.value)} />
      </Field>

      <Field id="sa-description" label={t("О себе и своих работах")} error={errors.description}>
        <textarea id="sa-description" rows="5" value={form.description} aria-invalid={Boolean(errors.description)} onChange={(e) => update("description", e.target.value)} />
      </Field>

      <Field id="sa-photo" label={t("Ваше фото (JPG, PNG или WebP, до 3 МБ)")} error={errors.photo}>
        <div className="photo-upload">
          {photoSrc && <img src={photoSrc} alt="" />}
          {photoSrc && (
            <button type="button" className="btn btn-ghost crop-edit" onClick={() => crop.edit(photoSrc)} disabled={crop.loading}>
              {t("Изменить кадр")}
            </button>
          )}
          {crop.error && <span className="field-error">{t(crop.error)}</span>}
          <input id="sa-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
        </div>
      </Field>

      <label className="checkbox" htmlFor="sa-agree">
        <input id="sa-agree" type="checkbox" checked={form.agree} onChange={(e) => update("agree", e.target.checked)} />
        <span>{t("Я согласен(на) на публикацию этих данных в каталоге DARKOR")}</span>
      </label>
      {errors.agree && <span className="field-error">{t(errors.agree)}</span>}
      <PrivacyConsent text="Отправляя анкету, вы соглашаетесь с {link}." />

      {serverError && <p className="form-error">{t("Не удалось сохранить:")} {serverError}</p>}

      <div className="admin-actions">
        <button type="submit" className="add-blogger-button" disabled={saving}>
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

export default SmmApplicationForm;
