import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaBullhorn, FaMagic, FaStar, FaTheaterMasks, FaVideo } from "react-icons/fa";
import { useAuth } from "../context/auth";
import { BACKEND_ENABLED } from "../lib/supabase";
import { fetchMyActor, fetchMyAiSpecialist, fetchMyBlogger, fetchMySmmApplication, fetchMyVideographer } from "../lib/api";
import { useT } from "../i18n/lang";

const STATUS_LABEL = {
  approved: "Опубликована",
  pending: "На проверке",
  rejected: "Отклонена",
};

function Status({ item }) {
  const t = useT();
  if (!item) return null;
  const status = item.status || "pending";
  return <span className={`cabinet-status ${status}`}>{t(STATUS_LABEL[status] || STATUS_LABEL.pending)}</span>;
}

// Кабинет: после входа человек сам выбирает, кто он — блогер, видеограф или SMM.
function Cabinet() {
  const t = useT();
  const { user, role, loading } = useAuth();
  const [mine, setMine] = useState({ id: null, blogger: null, videographer: null, smm: null, ai: null, actor: null });

  useEffect(() => {
    if (!BACKEND_ENABLED || !user) return undefined;
    let alive = true;
    Promise.all([
      fetchMyBlogger(user.id).catch(() => null),
      fetchMyVideographer(user.id).catch(() => null),
      fetchMySmmApplication(user.id).catch(() => null),
      fetchMyAiSpecialist(user.id).catch(() => null),
      fetchMyActor(user.id).catch(() => null),
    ]).then(([blogger, videographer, smm, ai, actor]) => alive && setMine({ id: user.id, blogger, videographer, smm, ai, actor }));
    return () => {
      alive = false;
    };
  }, [user]);

  if (!BACKEND_ENABLED) {
    return (
      <div className="cabinet-page">
        <h1>{t("Кабинет")}</h1>
        <p>{t("Личные кабинеты пока отключены.")}</p>
      </div>
    );
  }

  if (loading) {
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
        <p>{t("Чтобы добавить анкету и потом её менять, нужен аккаунт. Это быстро: почта и пароль.")}</p>
        <Link to="/login?next=/cabinet" className="btn btn-primary">
          {t("Войти или зарегистрироваться")}
        </Link>
      </div>
    );
  }

  const ready = mine.id === user.id;
  const blogger = ready ? mine.blogger : null;
  const videographer = ready ? mine.videographer : null;
  const smm = ready ? mine.smm : null;
  const ai = ready ? mine.ai : null;
  const actor = ready ? mine.actor : null;

  return (
    <div className="cabinet-page">
      <h1>{t("Кабинет")}</h1>
      <p>{t("Выберите, кем вы хотите быть на DARKOR. Можно заполнить несколько анкет.")}</p>

      <div className="cabinet-grid">
        <Link to="/add-blogger" className="cabinet-card">
          <FaStar aria-hidden="true" />
          <h2>{t("Я блогер")}</h2>
          <p>{t("Анкета блогера: соцсети, цена за рекламу, фото.")}</p>
          <Status item={blogger} />
          <span className="cabinet-go">{blogger ? t("Открыть анкету →") : t("Заполнить анкету →")}</span>
        </Link>

        <Link to="/add-videographer" className="cabinet-card">
          <FaVideo aria-hidden="true" />
          <h2>{t("Я видеограф")}</h2>
          <p>{t("Анкета видеографа: специализация и портфолио.")}</p>
          <Status item={videographer} />
          <span className="cabinet-go">{videographer ? t("Открыть анкету →") : t("Заполнить анкету →")}</span>
        </Link>

        <Link to="/add-smm" className="cabinet-card">
          <FaBullhorn aria-hidden="true" />
          <h2>{t("Я SMM-специалист")}</h2>
          <p>{t("Анкета SMM-специалиста: услуги, цена, фото.")}</p>
          <Status item={smm} />
          <span className="cabinet-go">{smm ? t("Открыть анкету →") : t("Заполнить анкету →")}</span>
        </Link>

        <Link to="/add-ai" className="cabinet-card">
          <FaMagic aria-hidden="true" />
          <h2>{t("Я AI-специалист")}</h2>
          <p>{t("Анкета AI-специалиста: специализация и портфолио.")}</p>
          <Status item={ai} />
          <span className="cabinet-go">{ai ? t("Открыть анкету →") : t("Заполнить анкету →")}</span>
        </Link>

        <Link to="/add-actor" className="cabinet-card">
          <FaTheaterMasks aria-hidden="true" />
          <h2>{t("Я актёр / модель")}</h2>
          <p>{t("Анкета актёра или модели: параметры и фото.")}</p>
          <Status item={actor} />
          <span className="cabinet-go">{actor ? t("Открыть анкету →") : t("Заполнить анкету →")}</span>
        </Link>
      </div>

      {role === "admin" && (
        <p style={{ marginTop: 24 }}>
          <Link to="/admin">{t("Открыть админку →")}</Link>
        </p>
      )}
    </div>
  );
}

export default Cabinet;
