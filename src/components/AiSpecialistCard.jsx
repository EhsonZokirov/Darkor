import { Link } from "react-router-dom";
import { useT } from "../i18n/lang";

// Карточка AI-специалиста: оформление как у блогеров, вместо соцсетей — специализация и работы.
function AiSpecialistCard({ aiSpecialist, onContact }) {
  const t = useT();

  function handleMove(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }

  return (
    <article className="blogger-card vg-card" onMouseMove={handleMove}>
      <Link
        to={`/ai-specialist/${aiSpecialist.id}`}
        className="blogger-image-wrapper"
        aria-label={t("Профиль: {name}", { name: aiSpecialist.name })}
      >
        <img src={aiSpecialist.image} alt={aiSpecialist.name} loading="lazy" />
        <span className="category-badge">{aiSpecialist.city}</span>
      </Link>

      <div className="blogger-info">
        <div className="name-row">
          <h3>{aiSpecialist.name}</h3>
          <span className="verified" title={t("Проверенный AI-специалист")}>
            ✓
          </span>
        </div>

        <p className="location">{aiSpecialist.specialty}</p>
        <p className="vg-card-text">{aiSpecialist.description}</p>

        {aiSpecialist.gallery.length > 0 && (
          <div className="vg-mini-gallery" aria-hidden="true">
            {aiSpecialist.gallery.slice(0, 3).map((url) => (
              <img key={url} src={url} alt="" loading="lazy" />
            ))}
          </div>
        )}

        <div className="card-bottom">
          <button type="button" className="btn btn-primary" onClick={() => onContact(aiSpecialist)}>
            {t("Связаться")}
          </button>

          <Link to={`/ai-specialist/${aiSpecialist.id}`} className="details-button">
            {t("Подробнее")}
          </Link>
        </div>
      </div>
    </article>
  );
}

export default AiSpecialistCard;
