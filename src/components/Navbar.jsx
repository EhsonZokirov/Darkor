import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { FaGamepad } from "react-icons/fa";
import { FiBell, FiChevronDown } from "react-icons/fi";
import Logo from "./Logo";
import GlassLens from "./GlassLens";
import { useAuth } from "../context/auth";
import { useLang } from "../i18n/lang";
import ThemeToggle from "./ThemeToggle";
import { BACKEND_ENABLED } from "../lib/supabase";
import { useAdminBadge } from "../hooks/useAdminBadge";
import { useUnreadNotifications } from "../hooks/useNotifications";

const LINKS = [
  { to: "/bloggers", label: "Блогеры" },
  { to: "/videographers", label: "Видеографы" },
  { to: "/smm", label: "SMM" },
  { to: "/ai", label: "AI" },
  { to: "/actors", label: "Актёры" },
  { to: "/events", label: "Мероприятия" },
];

// Выбор языка: «RU ⌄» с выпадающим списком. Закрывается по клику снаружи и по Escape.
function LangMenu({ lang, setLang }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const options = [
    ["ru", "RU", "Русский"],
    ["tg", "ТҶ", "Тоҷикӣ"],
  ];
  const current = options.find(([code]) => code === lang) || options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`lang-menu ${open ? "open" : ""}`} ref={ref}>
      <button
        type="button"
        className="lang-menu-button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={current[2]}
        onClick={() => setOpen((value) => !value)}
      >
        {current[1]}
        <FiChevronDown aria-hidden="true" />
      </button>

      {open && (
        <ul className="lang-menu-list" role="listbox" aria-label={current[2]}>
          {options.map(([code, label, title]) => (
            <li key={code} role="option" aria-selected={lang === code}>
              <button
                type="button"
                className={lang === code ? "active" : ""}
                onClick={() => {
                  setLang(code);
                  setOpen(false);
                }}
              >
                <b>{label}</b> {title}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Стеклянная «капля» под пунктом меню: стоит на текущей странице, перетекает к наведённому.
function useNavDrop() {
  const main = useRef(null);
  const drop = useRef(null);
  const hovered = useRef(null);
  useLocation(); // после перехода на другую страницу каплю нужно переставить

  const place = () => {
    if (!main.current || !drop.current) return;
    const link = hovered.current || main.current.querySelector("a.active");
    const { style } = drop.current;
    if (link) {
      // из невидимого состояния капля появляется сразу на месте, а не прилетает
      drop.current.classList.toggle("is-still", style.opacity !== "1");
      style.width = `${link.offsetWidth}px`;
      style.transform = `translateX(${link.offsetLeft}px)`;
    }
    style.opacity = link ? "1" : "0";
  };

  useLayoutEffect(place);

  useEffect(() => {
    const observer = new ResizeObserver(place);
    observer.observe(main.current);
    return () => observer.disconnect();
  }, []);

  const hover = (event) => {
    if (event.pointerType !== "mouse") return;
    const link = event.type === "pointerleave" ? null : event.target.closest("a");
    if (event.type !== "pointerleave" && !link) return;
    hovered.current = link;
    place();
  };

  return [main, drop, hover];
}

function Navbar() {
  const [mainRef, dropRef, moveDrop] = useNavDrop();
  const { lang, setLang, t } = useLang();
  const { user, role, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const adminCount = useAdminBadge(BACKEND_ENABLED && role === "admin");
  const unreadCount = useUnreadNotifications(BACKEND_ENABLED && Boolean(user));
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
    <>
    <header
      className={`navbar ${scrolled ? "scrolled" : ""} ${open ? "open" : ""}`}
    >
      <div className="navbar-inner">
        <GlassLens />
        <Link
          to="/"
          className="navbar-logo"
          onClick={closeMenu}
          aria-label={t("DARKOR — на главную")}
        >
          <Logo />
        </Link>

        <nav className="nav-links" id="main-nav" aria-label={t("Основное меню")}>
          <div className="nav-main" ref={mainRef} onPointerOver={moveDrop} onPointerLeave={moveDrop}>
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

            {BACKEND_ENABLED && user && (
              <NavLink
                to="/cabinet"
                onClick={closeMenu}
                className={({ isActive }) => (isActive ? "active" : "")}
              >
                {t("Кабинет")}
              </NavLink>
            )}

            <span className="nav-drop" ref={dropRef} aria-hidden="true" />
          </div>

          <div className="nav-actions">
            {BACKEND_ENABLED && user && (
              <NavLink
                to="/notifications"
                onClick={closeMenu}
                className={({ isActive }) => `nav-bell ${isActive ? "active" : ""}`}
                aria-label={unreadCount > 0 ? `${t("Уведомления")}: ${unreadCount}` : t("Уведомления")}
                title={t("Уведомления")}
              >
                <FiBell aria-hidden="true" />
                {unreadCount > 0 && <span className="nav-bell-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>}
              </NavLink>
            )}

            <NavLink
              to="/game"
              onClick={closeMenu}
              className={({ isActive }) => `nav-game ${isActive ? "active" : ""}`}
            >
              <FaGamepad aria-hidden="true" /> Game
            </NavLink>

            {BACKEND_ENABLED &&
              (user ? (
                <button
                  type="button"
                  className="btn btn-ghost nav-auth"
                  onClick={() => {
                    closeMenu();
                    signOut();
                  }}
                >
                  {t("Выйти")}
                </button>
              ) : (
                <Link to="/login" className="btn btn-primary nav-auth" onClick={closeMenu}>
                  {t("Войти")}
                </Link>
              ))}

            <LangMenu lang={lang} setLang={setLang} />

            <ThemeToggle />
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

    </header>
    <div className={`nav-backdrop ${open ? "open" : ""}`} onClick={closeMenu} aria-hidden="true" />
    </>
  );
}

export default Navbar;
