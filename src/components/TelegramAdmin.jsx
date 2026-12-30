import { useEffect, useState } from "react";
import { FiSend } from "react-icons/fi";
import { telegramDisconnect, telegramSave, telegramStatus, telegramTest } from "../lib/api";
import { useT } from "../i18n/lang";

// Ответ Telegram → понятная подсказка.
const HINTS = {
  400: "Telegram не нашёл получателя. Проверьте ID и напишите боту /start с этого аккаунта.",
  401: "Telegram не принял токен. Скопируйте его у @BotFather ещё раз.",
  403: "Бот не может написать первым. Откройте бота в Telegram и нажмите Start.",
  404: "Telegram не принял токен. Скопируйте его у @BotFather ещё раз.",
};

// Админка: подключение Telegram-бота, который присылает заявки, сообщения и анкеты.
function TelegramAdmin() {
  const t = useT();
  const [status, setStatus] = useState(null); // null — ещё загружается
  const [loadError, setLoadError] = useState("");
  const [token, setToken] = useState("");
  const [chats, setChats] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    let alive = true;
    telegramStatus()
      .then((data) => {
        if (!alive) return;
        setStatus(data);
        setChats(data.chat_ids.join(", "));
      })
      .catch((error) => alive && setLoadError(error.message));
    return () => {
      alive = false;
    };
  }, []);

  async function run(action) {
    setBusy(true);
    setMessage({ type: "", text: "" });
    try {
      setMessage(await action());
    } catch (error) {
      setMessage({ type: "error", text: `${t("Ошибка:")} ${error.message}` });
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    const results = await telegramTest();
    if (results === null) {
      return { type: "error", text: t("Telegram пока не ответил. Проверьте чат и попробуйте ещё раз через минуту.") };
    }
    const failed = results.find((item) => !item.ok);
    if (!failed) return { type: "ok", text: t("Готово! Пробное сообщение отправлено, проверьте Telegram.") };
    const hint = t(HINTS[failed.code] || "Не удалось связаться с Telegram. Попробуйте ещё раз.");
    return {
      type: "error",
      text: results.length > 1 ? `${t("Дошло: {ok} из {all}.", { ok: results.filter((r) => r.ok).length, all: results.length })} ${hint}` : hint,
    };
  }

  function save(event) {
    event.preventDefault();
    run(async () => {
      await telegramSave(token, chats.split(/[\s,;]+/).filter(Boolean));
      setToken("");
      setStatus(await telegramStatus());
      return test();
    });
  }

  function disconnect() {
    if (!window.confirm(t("Отключить бота? Уведомления перестанут приходить."))) return;
    run(async () => {
      await telegramDisconnect();
      setStatus({ connected: false, chat_ids: [] });
      setChats("");
      return { type: "ok", text: t("Бот отключён.") };
    });
  }

  if (loadError) {
    return (
      <p className="form-note admin-setup">
        {t("Чтобы подключить Telegram, один раз выполните в Supabase SQL из файла supabase/telegram.sql.")} ({loadError})
      </p>
    );
  }
  if (!status) return <p className="admin-empty">{t("Загрузка...")}</p>;

  return (
    <form className="notify-form card-surface" onSubmit={save} autoComplete="off">
      <h3 className="admin-subtitle">{t("Уведомления в Telegram")}</h3>
      <p className="admin-meta">
        {status.connected
          ? t("Бот подключён. Заявки, сообщения и анкеты на проверку приходят в Telegram.")
          : t("Бот пришлёт в Telegram каждую заявку на рекламу, сообщение с сайта и анкету на проверку.")}
      </p>

      {!status.connected && (
        <ol className="telegram-steps">
          <li>{t("Напишите в Telegram боту @BotFather команду /newbot. Он пришлёт токен.")}</li>
          <li>{t("Откройте своего нового бота и нажмите Start.")}</li>
          <li>{t("Узнайте свой ID у бота @userinfobot.")}</li>
        </ol>
      )}

      <div className="form-group">
        <label htmlFor="tg-token">{t("Токен бота")}</label>
        <input
          id="tg-token"
          type="password"
          autoComplete="new-password"
          value={token}
          required={!status.connected}
          placeholder={status.connected ? t("Сохранён. Заполните, только если меняете бота") : "123456789:AA..."}
          onChange={(e) => setToken(e.target.value)}
        />
      </div>

      <div className="form-group">
        <label htmlFor="tg-chats">{t("Кому присылать (ID через запятую)")}</label>
        <input id="tg-chats" value={chats} required placeholder="123456789, 987654321" onChange={(e) => setChats(e.target.value)} />
      </div>

      {message.text && (
        <p className={message.type === "ok" ? "form-success" : "form-error"} role="status">
          {message.text}
        </p>
      )}

      <div className="admin-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <FiSend aria-hidden="true" /> {busy ? t("Проверяем...") : t("Сохранить и проверить")}
        </button>
        {status.connected && (
          <button type="button" className="btn btn-danger" disabled={busy} onClick={disconnect}>
            {t("Отключить бота")}
          </button>
        )}
      </div>
    </form>
  );
}

export default TelegramAdmin;
