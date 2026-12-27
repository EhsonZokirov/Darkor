import { useCallback, useEffect, useState } from "react";
import { FiSend, FiTrash2, FiX } from "react-icons/fi";
import {
  adminAudienceSize,
  adminDeleteNotification,
  adminListNotifications,
  adminSendNotification,
} from "../lib/api";
import { useT } from "../i18n/lang";

const AUDIENCES = [
  { value: "all", label: "Всем зарегистрированным" },
  { value: "blogger", label: "Блогерам" },
  { value: "videographer", label: "Видеографам" },
  { value: "smm", label: "SMM-специалистам" },
  { value: "ai", label: "AI-специалистам" },
  { value: "actor", label: "Актёрам и моделям" },
];

// Админка: рассылка уведомлений по ролям и личные сообщения.
// compose = { userId, name } — если пришли с кнопки «Написать» на карточке человека.
function NotificationsAdmin({ compose, onClearCompose }) {
  const t = useT();
  const [state, setState] = useState({ loaded: false, error: "", list: [] });
  const [audience, setAudience] = useState("all");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [size, setSize] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    try {
      setState({ loaded: true, error: "", list: await adminListNotifications() });
    } catch (error) {
      setState({ loaded: true, error: error.message, list: [] });
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [load]);

  // Сколько человек получит рассылку.
  useEffect(() => {
    if (compose) return undefined;
    let alive = true;
    adminAudienceSize(audience)
      .then((n) => alive && setSize(n))
      .catch(() => alive && setSize(null));
    return () => {
      alive = false;
    };
  }, [audience, compose]);

  async function send(event) {
    event.preventDefault();
    if (!title.trim() || !body.trim()) {
      setMessage({ type: "error", text: t("Заполните заголовок и текст.") });
      return;
    }
    setBusy(true);
    setMessage({ type: "", text: "" });
    try {
      await adminSendNotification({
        title,
        body,
        audience: compose ? "user" : audience,
        targetUser: compose?.userId,
      });
      setTitle("");
      setBody("");
      setMessage({ type: "ok", text: t("Отправлено.") });
      if (compose) onClearCompose();
      await load();
    } catch (error) {
      setMessage({ type: "error", text: `${t("Ошибка:")} ${error.message}` });
    } finally {
      setBusy(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(t("Удалить это уведомление у всех получателей?"))) return;
    try {
      await adminDeleteNotification(item.id);
      await load();
    } catch (error) {
      setMessage({ type: "error", text: `${t("Ошибка:")} ${error.message}` });
    }
  }

  if (state.loaded && state.error && state.list.length === 0 && /notifications|relation|schema cache/i.test(state.error)) {
    return (
      <p className="form-note admin-setup">
        {t("Чтобы рассылать уведомления, один раз выполните в Supabase SQL из файла supabase/notifications.sql.")} ({state.error})
      </p>
    );
  }

  const label = (item) =>
    item.audience === "user" ? t("Личное сообщение") : t(AUDIENCES.find((a) => a.value === item.audience)?.label || "Всем");

  return (
    <>
      <form className="notify-form card-surface" onSubmit={send}>
        <h3 className="admin-subtitle">{compose ? `${t("Личное сообщение")}: ${compose.name}` : t("Новое уведомление")}</h3>

        {compose ? (
          <p className="admin-meta">
            {t("Получит только этот человек.")}{" "}
            <button type="button" className="admin-more" onClick={onClearCompose}>
              <FiX aria-hidden="true" /> {t("Отменить личное сообщение")}
            </button>
          </p>
        ) : (
          <div className="form-group">
            <label htmlFor="nt-audience">{t("Кому")}</label>
            <select id="nt-audience" value={audience} onChange={(e) => setAudience(e.target.value)}>
              {AUDIENCES.map((a) => (
                <option key={a.value} value={a.value}>
                  {t(a.label)}
                </option>
              ))}
            </select>
            {size !== null && (
              <span className="admin-meta">
                {t("Получат:")} {size}
              </span>
            )}
          </div>
        )}

        <div className="form-group">
          <label htmlFor="nt-title">{t("Заголовок")}</label>
          <input id="nt-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        </div>

        <div className="form-group">
          <label htmlFor="nt-body">{t("Текст сообщения")}</label>
          <textarea id="nt-body" rows={5} value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} />
        </div>

        {message.text && <p className={message.type === "ok" ? "form-success" : "form-error"}>{message.text}</p>}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          <FiSend aria-hidden="true" /> {busy ? t("Отправляем...") : t("Отправить")}
        </button>
      </form>

      <h3 className="admin-subtitle">{t("Отправленные")}</h3>
      {!state.loaded && <p className="admin-empty">{t("Загрузка...")}</p>}
      {state.loaded && state.list.length === 0 && <p className="admin-empty">{t("Здесь пока пусто.")}</p>}
      <div className="admin-list">
        {state.list.map((item) => (
          <article className="admin-item card-surface" key={item.id}>
            <div className="admin-item-body">
              <div className="admin-item-top">
                <h3>{item.title}</h3>
                <span className="admin-date">{new Date(item.created_at).toLocaleDateString()}</span>
              </div>
              <p className="admin-meta">{label(item)}</p>
              <p className="admin-text">{item.body}</p>
              <div className="admin-actions">
                <button type="button" className="btn btn-danger" onClick={() => remove(item)}>
                  <FiTrash2 aria-hidden="true" /> {t("Удалить")}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

export default NotificationsAdmin;
