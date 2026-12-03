import { Link } from "react-router-dom";
import { useT } from "../i18n/lang";

// Карточка анкеты: оформление как у блогеров, вместо соцсетей — специализация и работы.
function ActorCard({ actor, onContact }) {
  const t = useT();

  function handleMove(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }

  return (
    <article className="blogger-card vg-card" onMouseMove={handleMove}>
      <Link
        to={`/actor/${actor.id}`}
        className="blogger-image-wrapper"
        aria-label={t("Профиль: {name}", { name: actor.name })}
      >
        <img src={actor.image} alt={actor.name} loading="lazy" />
        <span className="category-badge">{actor.city}</span>
      </Link>

      <div className="blogger-info">
        <div className="name-row">
          <h3>{actor.name}</h3>
          <span className="verified" title={t("Проверенный профиль")}>
            ✓
          </span>
        </div>

        <p className="location">{actor.specialty}</p>
        {(actor.age || actor.height) && (
          <p className="actor-params">
            {[actor.age && `${actor.age} ${t("лет")}`, actor.height && `${actor.height} ${t("см")}`].filter(Boolean).join(" · ")}
          </p>
        )}
        <p className="vg-card-text">{actor.description}</p>

        {actor.gallery.length > 0 && (
          <div className="vg-mini-gallery" aria-hidden="true">
            {actor.gallery.slice(0, 3).map((url) => (
              <img key={url} src={url} alt="" loading="lazy" />
            ))}
          </div>
        )}

        <div className="card-bottom">
          <button type="button" className="btn btn-primary" onClick={() => onContact(actor)}>
            {t("Связаться")}
          </button>

          <Link to={`/actor/${actor.id}`} className="details-button">
            {t("Подробнее")}
          </Link>
        </div>
      </div>
    </article>
  );
}

export default ActorCard;
