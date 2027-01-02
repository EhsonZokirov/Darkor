import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/auth";
import PasswordField from "../components/PasswordField";
import { checkPassword } from "../lib/passwordStrength";
import { rejectText, strengthHint } from "../lib/passwordText";
import { BACKEND_ENABLED } from "../lib/supabase";
import { useT } from "../i18n/lang";

// Сюда ведёт ссылка из письма «Сброс пароля».
function ResetPassword() {
  const t = useT();
  const { user, loading, updatePassword } = useAuth();

  const [form, setForm] = useState({ password: "", repeat: "" });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sending | entering | done
  const [serverError, setServerError] = useState("");

  const password = useRef(null);
  const repeat = useRef(null);
  const strength = checkPassword(form.password, user?.email);
  const busy = status === "sending" || status === "entering";

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setServerError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (status !== "idle") return;

    setErrors({});
    if (!form.password) {
      setErrors({ password: t("Введите пароль") });
      return;
    }
    if (strength.level === "weak") {
      await password.current?.reject();
      setErrors({ password: rejectText(strength.reason, t) });
      return;
    }
    if (form.repeat !== form.password) {
      await repeat.current?.reject();
      setErrors({ repeat: t("Пароли не совпадают") });
      return;
    }

    setStatus("sending");
    try {
      await updatePassword(form.password);
      setStatus("entering");
      await password.current?.succeed();
      setStatus("done");
    } catch (error) {
      setServerError(
        /same|different/i.test(error.message)
          ? t("Новый пароль должен отличаться от старого.")
          : t("Не получилось: {text}", { text: error.message })
      );
      setStatus("idle");
    }
  }

  let content;

  if (!BACKEND_ENABLED) {
    content = (
      <div className="form-success">
        <h1>{t("Недоступно")}</h1>
        <p>{t("Сброс пароля работает после подключения базы данных.")}</p>
      </div>
    );
  } else if (loading) {
    content = (
      <div className="form-success">
        <p>{t("Загрузка...")}</p>
      </div>
    );
  } else if (status === "done") {
    content = (
      <div className="form-success">
        <span className="success-icon">✓</span>
        <h1>{t("Пароль изменён")}</h1>
        <p>{t("Теперь вы можете пользоваться сайтом с новым паролем.")}</p>
        <Link to="/cabinet" className="btn btn-primary">
          {t("В кабинет")}
        </Link>
      </div>
    );
  } else if (!user) {
    content = (
      <div className="form-success">
        <h1>{t("Ссылка не работает")}</h1>
        <p>{t("Ссылка для смены пароля устарела или уже использована. Запросите новую на странице входа.")}</p>
        <Link to="/login" className="btn btn-primary">
          {t("Ко входу")}
        </Link>
      </div>
    );
  } else {
    content = (
      <form onSubmit={handleSubmit} noValidate className={status === "entering" ? "is-entering" : undefined}>
        <span className="section-label">DARKOR</span>
        <h1>{t("Новый пароль")}</h1>
        <p className="auth-sub">{t("Придумайте новый пароль для аккаунта {email}.", { email: user.email })}</p>

        <PasswordField
          ref={password}
          id="rp-password"
          label={t("Новый пароль")}
          autoComplete="new-password"
          value={form.password}
          onChange={(value) => update("password", value)}
          strength={strength}
          hint={strengthHint(strength, t)}
          error={errors.password}
        />

        <PasswordField
          ref={repeat}
          id="rp-repeat"
          label={t("Повторите пароль")}
          autoComplete="new-password"
          value={form.repeat}
          onChange={(value) => update("repeat", value)}
          error={errors.repeat}
        />

        {serverError && <p className="form-error">{serverError}</p>}

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? t("Сохраняем...") : t("Сохранить пароль")}
        </button>
      </form>
    );
  }

  return (
    <main className="auth-page">
      <div className="auth-card card-surface">{content}</div>
    </main>
  );
}

export default ResetPassword;
