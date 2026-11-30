import { Link } from "react-router-dom";
import HeroMark from "./HeroMark";
import CountUp from "./CountUp";
import { useBloggers } from "../hooks/useBloggers";
import { useVideographers } from "../hooks/useVideographers";
import { useSmm } from "../hooks/useSmm";
import { useT } from "../i18n/lang";

function Hero() {
  const t = useT();
  const bloggers = useBloggers();
  const videographers = useVideographers().list;
  const smm = useSmm().list;

  // Только реальные числа из каталога; пустые направления не показываем.
  const stats = [
    { count: bloggers.length, label: "блогеров" },
    { count: videographers.length, label: "видеографов" },
    { count: smm.length, label: "SMM-специалистов" },
  ].filter((item) => item.count > 0);

  function scrollToDirections(event) {
    const target = document.getElementById("directions");
    if (!target) return;
    event.preventDefault();
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  }

  return (
    <section className="hero">
      <div className="hero-bg" aria-hidden="true">
        <span className="orb orb-1" />
        <span className="orb orb-2" />
        <span className="orb orb-3" />
        <div className="hero-grid" />
      </div>

      <div className="hero-inner">
        <div className="hero-copy">
          <span className="pill">
            <i className="dot" />
            {t("Креативное сообщество Таджикистана")}
          </span>

          <h1>
            <span className="line" style={{ "--i": 0 }}>
              <em>DARKOR</em> — {t("пространство")}
            </span>
            <span className="line" style={{ "--i": 1 }}>
              {t("талантов и возможностей")}
            </span>
          </h1>

          <p className="hero-text">
            {t("Объединяем блогеров, видеографов, SMM-специалистов и представителей креативной индустрии Таджикистана. Находи специалистов, открывай возможности и создавай новые проекты.")}
          </p>

          <div className="hero-actions">
            <a href="#directions" className="btn btn-primary" onClick={scrollToDirections}>
              {t("Исследовать направления")}
            </a>
            <Link to="/cabinet" className="btn btn-ghost">
              {t("Стать частью DARKOR")}
            </Link>
          </div>

          <ul className="hero-stats">
            {stats.map((item) => (
              <li key={item.label}>
                <strong>
                  <CountUp to={item.count} />
                </strong>
                <span>{t(item.label)}</span>
              </li>
            ))}
            <li>
              <strong>TJ</strong>
              <span>{t("только местные таланты")}</span>
            </li>
          </ul>
        </div>

        <HeroMark />
      </div>
    </section>
  );
}

export default Hero;
