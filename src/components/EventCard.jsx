import { Link } from "react-router-dom";
import { FiClock, FiMapPin } from "react-icons/fi";
import { formatEventDate } from "../lib/eventDate";
import { useLang } from "../i18n/lang";

// Карточка мероприятия: афиша, дата-бейдж, место и время.
function EventCard({ event }) {
  const { lang, t } = useLang();
  const when = formatEventDate(event.startsAt, lang);

  return (
    <article className="blogger-card event-card">
      <Link to={`/event/${event.id}`} className="blogger-image-wrapper" aria-label={event.title}>
        <img src={event.image} alt={event.title} loading="lazy" />
        <span className="event-date" aria-hidden="true">
          <strong>{when.day}</strong>
          <span>{when.month}</span>
        </span>
      </Link>

      <div className="blogger-info">
        <h3 className="event-title">{event.title}</h3>
        <p className="event-line">
          <FiClock aria-hidden="true" /> {when.full}, {when.time}
        </p>
        <p className="event-line">
          <FiMapPin aria-hidden="true" /> {[event.city, event.place].filter(Boolean).join(", ")}
        </p>

        <div className="card-bottom">
          {event.price ? <strong className="event-price">{event.price}</strong> : <span />}
          <Link to={`/event/${event.id}`} className="details-button">
            {t("Подробнее")}
          </Link>
        </div>
      </div>
    </article>
  );
}

export default EventCard;
