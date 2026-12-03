import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FaShareAlt, FaTimes } from "react-icons/fa";
import OrderModal from "../components/OrderModal";
import Reveal from "../components/Reveal";
import { useActor } from "../hooks/useActors";
import { useT } from "../i18n/lang";

// Просмотр фотографии работы на весь экран. Закрывается кликом, крестиком и Escape.
function Lightbox({ url, onClose }) {
  const t = useT();
  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="vg-lightbox" role="dialog" aria-modal="true" onClick={onClose}>
      <button type="button" className="vg-lightbox-close" onClick={onClose} aria-label={t("Закрыть")}>
        <FaTimes />
      </button>
      <img src={url} alt="" onClick={(event) => event.stopPropagation()} />
    </div>
  );
}

function ActorProfile() {
  const t = useT();
  const navigate = useNavigate();
  const { id } = useParams();
  const { item, loading } = useActor(id);
  const [orderOpen, setOrderOpen] = useState(false);
  const [zoom, setZoom] = useState("");
  const [copied, setCopied] = useState(false);

  const closeOrder = useCallback(() => setOrderOpen(false), []);
  const closeZoom = useCallback(() => setZoom(""), []);

  if (loading) {
    return (
      <div className="profile-page">
        <div className="empty-state">
          <p>{t("Загрузка...")}</p>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="profile-page">
        <div className="empty-state">
          <h1>{t("Анкета не найдена")}</h1>
          <p>{t("Возможно, ссылка устарела или анкета была удалена.")}</p>
          <Link to="/actors" className="btn btn-primary">
            {t("Ко всем актёрам и моделям")}
          </Link>
        </div>
      </div>
    );
  }

  function goBack() {
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate("/actors");
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${item.name} — DARKOR`, url });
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
      <button type="button" onClick={goBack} className="back-button">
        {t("← Назад к актёрам и моделям")}
      </button>

      <div className="profile-card">
        <div className="profile-header">
          <img src={item.image} alt={item.name} />

          <div className="profile-title">
            <div className="profile-name">
              <h1>{item.name}</h1>
              <span className="verified" title={t("Проверенный профиль")}>
                ✓
              </span>
            </div>
            <p>{item.city}</p>
            <span className="profile-category">{item.specialty}</span>
            {(item.age || item.height || item.experience) && (
              <p className="actor-params">
                {[item.age && `${item.age} ${t("лет")}`, item.height && `${t("рост")} ${item.height} ${t("см")}`, item.experience]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
        </div>

        <Reveal className="profile-description">
          <h2>{t("Об актёре / модели")}</h2>
          <p>{item.description}</p>
        </Reveal>

        {item.gallery.length > 0 && (
          <Reveal className="profile-section">
            <h2>{t("Работы")}</h2>
            <div className="vg-gallery">
              {item.gallery.map((url, index) => (
                <button
                  type="button"
                  className="vg-gallery-item"
                  key={url}
                  style={{ "--i": index }}
                  onClick={() => setZoom(url)}
                  aria-label={t("Открыть фото работы")}
                >
                  <img src={url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          </Reveal>
        )}

        <Reveal className="price-box">
          <div>
            <span>{t("Нужен актёр или модель для съёмки?")}</span>
            <strong>{t("Свяжитесь напрямую")}</strong>
          </div>

          <div className="price-actions">
            <button type="button" className="btn btn-primary" onClick={() => setOrderOpen(true)}>
              {t("Связаться")}
            </button>
            <button type="button" className="btn btn-ghost" onClick={share}>
              <FaShareAlt /> {copied ? t("Ссылка скопирована") : t("Поделиться")}
            </button>
          </div>
        </Reveal>
      </div>

      {zoom && <Lightbox url={zoom} onClose={closeZoom} />}
      {orderOpen && (
        <OrderModal
          blogger={{ id: null, name: `Актёр / модель: ${item.name}` }}
          title="Связаться с актёром / моделью"
          label="Актёр / модель:"
          onClose={closeOrder}
        />
      )}
    </div>
  );
}

export default ActorProfile;
