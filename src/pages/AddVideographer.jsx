import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import VideographerEditor from "../components/VideographerEditor";
import { useAuth } from "../context/auth";
import { BACKEND_ENABLED } from "../lib/supabase";
import { fetchMyVideographer, saveMyVideographer } from "../lib/api";
import { useT } from "../i18n/lang";

const STATUS_TEXT = {
  pending: "Анкета на проверке. После одобрения она появится в каталоге.",
  approved: "Анкета опубликована в каталоге. После правок она снова уйдёт на проверку.",
  rejected: "Анкета отклонена. Исправьте данные и отправьте её снова.",
};

function Hero() {
  const t = useT();
  return (
    <section className="page-hero">
      <div className="page-hero-bg" aria-hidden="true">
        <span className="orb orb-1" />
        <span className="orb orb-2" />
      </div>
      <div className="page-hero-content">
        <span className="section-label">DARKOR</span>
        <h1>
          {t("Добавьте себя")}
          <br />
          <span>{t("в каталог видеографов")}</span>
        </h1>
        <p>{t("Покажите свои работы брендам и рекламодателям. Анкета появится в каталоге после проверки.")}</p>
      </div>
    </section>
  );
}

function Box({ children }) {
  return (
    <main className="add-blogger-page">
      <Hero />
      <section className="add-blogger-form-section">
        <div className="form-success card-surface">{children}</div>
      </section>
    </main>
  );
}

function Form({ user }) {
  const t = useT();
  const { signOut } = useAuth();
  const [mine, setMine] = useState({ uid: null, data: null });
  const [done, setDone] = useState(false);

  const existing = mine.uid === user.id ? mine.data : null;
  const loading = mine.uid !== user.id;

  useEffect(() => {
    let alive = true;
    fetchMyVideographer(user.id)
      .then((data) => alive && setMine({ uid: user.id, data }))
      .catch(() => alive && setMine({ uid: user.id, data: null }));
    return () => {
      alive = false;
    };
  }, [user.id]);

  if (loading) {
    return (
      <Box>
        <p>{t("Загружаем вашу анкету...")}</p>
      </Box>
    );
  }

  if (done) {
    return (
      <Box>
        <span className="success-icon">✓</span>
        <h2>{t("Анкета сохранена!")}</h2>
        <p>{t("Мы проверим анкету и опубликуем её в каталоге. Статус всегда виден на этой странице.")}</p>
        <div className="success-actions">
          <Link to="/videographers" className="btn btn-primary">
            {t("Смотреть каталог")}
          </Link>
          <button type="button" className="btn btn-ghost" onClick={() => setDone(false)}>
            {t("Редактировать анкету")}
          </button>
        </div>
      </Box>
    );
  }

  return (
    <main className="add-blogger-page">
      <Hero />
      <section className="add-blogger-form-section">
        <p className="account-line">
          {t("Вы вошли как")} <strong>{user.email}</strong> ·{" "}
          <button type="button" onClick={signOut}>
            {t("Выйти")}
          </button>
        </p>

        {existing && (
          <div className={`status-banner status-${existing.status}`}>
            <strong>
              {existing.status === "approved" ? t("Опубликована") : existing.status === "rejected" ? t("Отклонена") : t("На проверке")}
            </strong>
            <span>{t(STATUS_TEXT[existing.status])}</span>
            {existing.status === "approved" && <Link to={`/videographer/${existing.id}`}>{t("Открыть мой профиль →")}</Link>}
          </div>
        )}

        <VideographerEditor
          key={existing?.id || "new"}
          item={existing}
          ownerId={user.id}
          mode="owner"
          onSave={(fields, contact) => saveMyVideographer(user.id, existing?.id, fields, contact)}
          onSaved={async () => {
            const fresh = await fetchMyVideographer(user.id);
            setMine({ uid: user.id, data: fresh });
            setDone(true);
          }}
          submitLabel={existing ? t("Сохранить изменения") : t("Отправить анкету на проверку")}
        />
      </section>
    </main>
  );
}

function AddVideographer() {
  const t = useT();
  const { user, loading } = useAuth();

  if (!BACKEND_ENABLED) {
    return (
      <Box>
        <h2>{t("Раздел скоро заработает")}</h2>
        <p>{t("Анкеты видеографов принимаются после подключения базы данных.")}</p>
      </Box>
    );
  }

  if (loading) {
    return (
      <Box>
        <p>{t("Загрузка...")}</p>
      </Box>
    );
  }

  if (!user) {
    return (
      <Box>
        <h2>{t("Сначала войдите")}</h2>
        <p>{t("Чтобы добавить анкету и потом её менять, нужен аккаунт. Это быстро: почта и пароль.")}</p>
        <div className="success-actions">
          <Link to="/login?next=/add-videographer" className="btn btn-primary">
            {t("Войти или зарегистрироваться")}
          </Link>
        </div>
      </Box>
    );
  }

  return <Form key={user.id} user={user} />;
}

export default AddVideographer;
