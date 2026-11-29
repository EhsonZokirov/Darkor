import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { FaGamepad } from "react-icons/fa";
import Logo from "./Logo";
import { useAuth } from "../context/auth";
import { useLang } from "../i18n/lang";
import ThemeToggle from "./ThemeToggle";
import { BACKEND_ENABLED } from "../lib/supabase";
import { useAdminBadge } from "../hooks/useAdminBadge";

const LINKS = [
  { to: "/bloggers", label: "Блогеры" },
  { to: "/videographers", label: "Видеографы" },
  { to: "/smm", label: "SMM" },
  { to: "/contacts", label: "Контакты" },
];

function Navbar() {
  const { lang, setLang, t } = useLang();
  const { user, role } = useAuth();
  const [open, setOpen] = useState(false);
  const adminCount = useAdminBadge(BACKEND_ENABLED && role === "admin");
  const badgeText = adminCount > 99 ? "99+" : String(adminCount);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 10);

  const closeMenu = () => setOpen(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header
      className={`navbar ${scrolled ? "scrolled" : ""} ${open ? "open" : ""}`}
    >
      <div className="navbar-inner">
        <Link
          to="/"
          className="navbar-logo"
          onClick={closeMenu}
          aria-label={t("DARKOR — на главную")}
        >
          <Logo />
        </Link>

        <nav className="nav-links" id="main-nav" aria-label={t("Основное меню")}>
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={closeMenu}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              {t(link.label)}
            </NavLink>
          ))}

          {BACKEND_ENABLED && role === "admin" && (
            <NavLink
              to="/admin"
              onClick={closeMenu}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              {t("Админ")}
              {adminCount > 0 && (
                <span
                  className="nav-badge"
                  title={t("Новых уведомлений: {n}", { n: adminCount })}
                  aria-label={t("Новых уведомлений: {n}", { n: adminCount })}
                >
                  {badgeText}
                </span>
              )}
            </NavLink>
          )}

          {BACKEND_ENABLED && (
            <NavLink
              to={user ? "/cabinet" : "/login"}
              onClick={closeMenu}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              {user ? t("Кабинет") : t("Войти")}
            </NavLink>
          )}

          <Link
            to="/add-blogger"
            className="btn btn-primary nav-cta"
            onClick={closeMenu}
          >
            {t("Добавить блогера")}
          </Link>

          <ThemeToggle />

          <NavLink
            to="/game"
            onClick={closeMenu}
            className={({ isActive }) => `nav-game ${isActive ? "active" : ""}`}
          >
            <FaGamepad aria-hidden="true" /> Game
          </NavLink>

          <div className="lang-switch" role="group" aria-label={t("Язык")}>
            {[
              ["ru", "РУ"],
              ["tg", "ТҶ"],
            ].map(([code, label]) => (
              <button
                key={code}
                type="button"
                className={lang === code ? "active" : ""}
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                title={code === "ru" ? "Русский" : "Тоҷикӣ"}
              >
                {label}
              </button>
            ))}
          </div>
        </nav>

        <button
          type="button"
          className="menu-button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="main-nav"
          aria-label={open ? t("Закрыть меню") : t("Открыть меню")}
        >
          <span />
          <span />
          <span />
          {adminCount > 0 && !open && <i className="menu-dot" aria-hidden="true" />}
        </button>
      </div>

      <div className="nav-backdrop" onClick={closeMenu} />
    </header>
  );
}

export default Navbar;
