import { Link } from "react-router-dom";
import { useT } from "../i18n/lang";

// Карточка видеографа: оформление как у блогеров, вместо соцсетей — специализация и работы.
function VideographerCard({ videographer, onContact }) {
  const t = useT();

  function handleMove(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }

  return (
    <article className="blogger-card vg-card" onMouseMove={handleMove}>
      <Link
        to={`/videographer/${videographer.id}`}
        className="blogger-image-wrapper"
        aria-label={t("Профиль: {name}", { name: videographer.name })}
      >
        <img src={videographer.image} alt={videographer.name} loading="lazy" />
        <span className="category-badge">{videographer.city}</span>
      </Link>

      <div className="blogger-info">
        <div className="name-row">
          <h3>{videographer.name}</h3>
          <span className="verified" title={t("Проверенный видеограф")}>
            ✓
          </span>
        </div>

        <p className="location">{videographer.specialty}</p>
        <p className="vg-card-text">{videographer.description}</p>

        {videographer.gallery.length > 0 && (
          <div className="vg-mini-gallery" aria-hidden="true">
            {videographer.gallery.slice(0, 3).map((url) => (
              <img key={url} src={url} alt="" loading="lazy" />
            ))}
          </div>
        )}

        <div className="card-bottom">
          <button type="button" className="btn btn-primary" onClick={() => onContact(videographer)}>
            {t("Связаться")}
          </button>

          <Link to={`/videographer/${videographer.id}`} className="details-button">
            {t("Подробнее")}
          </Link>
        </div>
      </div>
    </article>
  );
}

export default VideographerCard;
