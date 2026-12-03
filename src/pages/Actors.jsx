import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaSearch, FaTimes } from "react-icons/fa";
import Reveal from "../components/Reveal";
import OrderModal from "../components/OrderModal";
import ActorCard from "../components/ActorCard";
import { useActors } from "../hooks/useActors";
import { useT } from "../i18n/lang";
import { BACKEND_ENABLED } from "../lib/supabase";

function Actors() {
  const t = useT();
  const { list, loaded, failed } = useActors();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((v) => [v.name, v.city, v.specialty].some((x) => x.toLowerCase().includes(q)));
  }, [list, query]);

  return (
    <main className="bloggers-page actors-page">
      <section className="bloggers section">
        <div className="bloggers-section-header">
          <div>
            <span className="section-label">{t("КАТАЛОГ АКТЁРОВ И МОДЕЛЕЙ")}</span>
            <h2>{t("Все актёры и модели")}</h2>
          </div>

          <span className="bloggers-count" aria-live="polite">
            {t("Найдено: {count}", { count: filtered.length })}
          </span>
        </div>

        <div className="search">
          <FaSearch className="search-icon" aria-hidden="true" />
          <input
            type="search"
            placeholder={t("Поиск по имени, городу или специализации...")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t("Поиск актёра или модели")}
          />
          {query && (
            <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label={t("Очистить поиск")}>
              <FaTimes />
            </button>
          )}
        </div>

        <div className="blogger-grid vg-grid">
          {filtered.map((item, index) => (
            <Reveal key={item.id} delay={(index % 3) * 100}>
              <ActorCard actor={item} onContact={setSelected} />
            </Reveal>
          ))}
        </div>

        {loaded && filtered.length === 0 && (
          <div className="no-bloggers">
            {list.length > 0 ? (
              <>
                <h3>{t("Актёры и модели не найдены")}</h3>
                <p>{t("Попробуйте изменить поисковый запрос.")}</p>
                <button type="button" className="btn btn-primary" onClick={() => setQuery("")}>
                  {t("Показать всех")}
                </button>
              </>
            ) : (
              <>
                <h3>{failed || !BACKEND_ENABLED ? t("Раздел скоро заработает") : t("Скоро здесь появятся актёры и модели")}</h3>
                <p>{t("Вы актёр или модель? Добавьте свою анкету, и после проверки она появится в каталоге.")}</p>
                <Link to="/add-actor" className="btn btn-primary">
                  {t("Я актёр / модель")}
                </Link>
              </>
            )}
          </div>
        )}

        {list.length > 0 && (
          <p className="smm-pros-join">
            {t("Вы актёр или модель?")} <Link to="/add-actor">{t("Добавить свою анкету")}</Link>
          </p>
        )}
      </section>

      {selected && (
        <OrderModal
          blogger={{ id: null, name: `Актёр / модель: ${selected.name}` }}
          title="Связаться с актёром / моделью"
          label="Актёр / модель:"
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  );
}

export default Actors;
