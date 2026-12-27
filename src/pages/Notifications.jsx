import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiBell, FiCheck } from "react-icons/fi";
import { useAuth } from "../context/auth";
import { BACKEND_ENABLED } from "../lib/supabase";
import { fetchMyNotifications, markNotificationsRead } from "../lib/api";
import { NOTIFICATIONS_CHANGED } from "../hooks/useNotifications";
import { useLang, useT } from "../i18n/lang";

function formatDate(value, lang) {
  return new Date(value).toLocaleString(lang === "tg" ? "tg-TJ" : "ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Уведомления и сообщения от администрации DARKOR.
function Notifications() {
  const t = useT();
  const { lang } = useLang();
  const { user, loading } = useAuth();
  const [state, setState] = useState({ loaded: false, error: "", list: [] });

  const load = useCallback(async () => {
    try {
      setState({ loaded: true, error: "", list: await fetchMyNotifications() });
    } catch (error) {
      setState({ loaded: true, error: error.message, list: [] });
    }
  }, []);

  useEffect(() => {
    if (!BACKEND_ENABLED || !user) return undefined;
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [user, load]);

  async function read(ids) {
    setState((s) => ({ ...s, list: s.list.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)) }));
    try {
      await markNotificationsRead(ids);
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch {
      load();
    }
  }

  if (!BACKEND_ENABLED || loading) {
    return (
      <div className="cabinet-page">
        <p>{t("Загрузка...")}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="cabinet-page">
        <h1>{t("Сначала войдите")}</h1>
        <p>{t("Уведомления от администрации видны только после входа.")}</p>
        <Link to="/login?next=/notifications" className="btn btn-primary">
          {t("Войти или зарегистрироваться")}
        </Link>
      </div>
    );
  }

  const unread = state.list.filter((n) => !n.read);

  return (
    <div className="cabinet-page notify-page">
      <h1>{t("Уведомления")}</h1>
      <p>{t("Сообщения от администрации DARKOR.")}</p>

      {unread.length > 0 && (
        <button type="button" className="btn btn-ghost notify-readall" onClick={() => read(unread.map((n) => n.id))}>
          <FiCheck aria-hidden="true" /> {t("Отметить всё прочитанным")}
        </button>
      )}

      {!state.loaded && <p>{t("Загрузка...")}</p>}
      {state.error && <p className="form-error">{t("Не удалось загрузить уведомления.")}</p>}
      {state.loaded && !state.error && state.list.length === 0 && (
        <p className="notify-empty">
          <FiBell aria-hidden="true" /> {t("Пока нет уведомлений.")}
        </p>
      )}

      <div className="notify-list">
        {state.list.map((item, index) => (
          <article
            key={item.id}
            className={`notify-card card-surface${item.read ? "" : " is-new"}`}
            style={{ "--i": Math.min(index, 8) }}
            onClick={() => !item.read && read([item.id])}
          >
            <div className="notify-top">
              <h2>{item.title}</h2>
              {!item.read && <span className="notify-new">{t("Новое")}</span>}
            </div>
            <p className="notify-body">{item.body}</p>
            <span className="notify-date">
              {item.audience === "user" ? t("Личное сообщение") : t("Для всех")} · {formatDate(item.created_at, lang)}
            </span>
          </article>
        ))}
      </div>
    </div>
  );
}

export default Notifications;
