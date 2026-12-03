import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FaShareAlt } from "react-icons/fa";
import { FiClock, FiMapPin, FiTag } from "react-icons/fi";
import Reveal from "../components/Reveal";
import { useEvent } from "../hooks/useEvents";
import { formatEventDate } from "../lib/eventDate";
import { useLang } from "../i18n/lang";

function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { lang, t } = useLang();
  const { item, loading } = useEvent(id);
  const [copied, setCopied] = useState(false);
  const [now] = useState(() => Date.now());

  if (loading) {
    return (
      <div className="profile-page">
        <div className="profile-card">
          <p>{t("Загружаем...")}</p>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="profile-page">
        <div className="profile-card not-found">
          <h1>{t("Мероприятие не найдено")}</h1>
          <Link to="/events" className="btn btn-primary">
            {t("Ко всем мероприятиям")}
          </Link>
        </div>
      </div>
    );
  }

  const when = formatEventDate(item.startsAt, lang);
  const finished = new Date(item.startsAt).getTime() < now - 3 * 3600 * 1000;

  function goBack() {
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate("/events");
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${item.title} — DARKOR`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* окно «Поделиться» закрыли */
    }
  }

  return (
    <div className="profile-page">
      <button type="button" className="back-link" onClick={goBack}>
        {t("← Назад к мероприятиям")}
      </button>

      <div className="profile-card">
        <div className="profile-header">
          <img src={item.image} alt={item.title} />

          <div className="profile-title">
            <div className="profile-name">
              <h1>{item.title}</h1>
            </div>
            {finished && <span className="profile-category">{t("Мероприятие завершилось")}</span>}
            <p className="event-line">
              <FiClock aria-hidden="true" /> {when.full}, {when.time}
            </p>
            <p className="event-line">
              <FiMapPin aria-hidden="true" /> {[item.city, item.place].filter(Boolean).join(", ")}
            </p>
            {item.price && (
              <p className="event-line">
                <FiTag aria-hidden="true" /> {item.price}
              </p>
            )}
          </div>
        </div>

        <Reveal className="profile-description">
          <h2>{t("О мероприятии")}</h2>
          <p>{item.description}</p>
        </Reveal>

        <Reveal className="price-box">
          <div>
            <span>{t("Организатор")}</span>
            <strong>{item.contact || "DARKOR"}</strong>
          </div>

          <div className="price-actions">
            <button type="button" className="btn btn-ghost" onClick={share}>
              <FaShareAlt /> {copied ? t("Ссылка скопирована") : t("Поделиться")}
            </button>
          </div>
        </Reveal>
      </div>
    </div>
  );
}

export default EventDetail;
