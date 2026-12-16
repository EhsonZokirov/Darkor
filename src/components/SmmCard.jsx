import { useState } from "react";
import { PLACEHOLDER_IMAGE, formatPrice } from "../lib/format";
import { useT } from "../i18n/lang";

// Карточка SMM-специалиста.
function SmmCard({ specialist, onContact }) {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <article className={`smm-pro ${open ? "is-open" : ""}`}>
      <img
        className="smm-pro-photo"
        src={specialist.image_url || PLACEHOLDER_IMAGE}
        alt={specialist.name}
        loading="lazy"
      />

      <div className="smm-pro-body">
        <h3>{specialist.name}</h3>
        <p className="smm-pro-specialty">{[specialist.specialty, specialist.city].filter(Boolean).join(" · ")}</p>

        {specialist.services?.length > 0 && (
          <div className="smm-pro-tags">
            {specialist.services.map((service) => (
              <span key={service}>{service}</span>
            ))}
          </div>
        )}

        {specialist.description && (
          <>
            <p className="smm-pro-text">{specialist.description}</p>
            <button
              type="button"
              className="smm-pro-more"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? t("Свернуть") : t("Подробнее")}
            </button>
          </>
        )}

        <div className="smm-pro-bottom">
          <div>
            <span>{t("Стоимость услуг")}</span>
            <strong>
              {specialist.price > 0
                ? `${t("от")} ${formatPrice(specialist.price, t)}`
                : t("По запросу")}
            </strong>
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-block" onClick={() => onContact(specialist)}>
          {t("Связаться")}
        </button>
      </div>
    </article>
  );
}

export default SmmCard;
