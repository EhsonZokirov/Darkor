import { useMemo, useState } from "react";
import { FaSearch, FaTimes } from "react-icons/fa";
import Reveal from "../components/Reveal";
import EventCard from "../components/EventCard";
import { useEvents } from "../hooks/useEvents";
import { useT } from "../i18n/lang";
import { BACKEND_ENABLED } from "../lib/supabase";

function Events() {
  const t = useT();
  const { list, loaded, failed } = useEvents();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((e) => [e.title, e.city, e.place].some((x) => x.toLowerCase().includes(q)));
  }, [list, query]);

  return (
    <main className="bloggers-page events-page">
      <section className="bloggers section">
        <div className="bloggers-section-header">
          <div>
            <span className="section-label">{t("АФИША")}</span>
            <h2>{t("Мероприятия Таджикистана")}</h2>
          </div>

          <span className="bloggers-count" aria-live="polite">
            {t("Найдено: {count}", { count: filtered.length })}
          </span>
        </div>

        <div className="search">
          <FaSearch className="search-icon" aria-hidden="true" />
          <input
            type="search"
            placeholder={t("Поиск по названию, городу или месту...")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t("Поиск мероприятия")}
          />
          {query && (
            <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label={t("Очистить поиск")}>
              <FaTimes />
            </button>
          )}
        </div>

        <div className="blogger-grid vg-grid events-grid">
          {filtered.map((item, index) => (
            <Reveal key={item.id} delay={(index % 3) * 100}>
              <EventCard event={item} />
            </Reveal>
          ))}
        </div>

        {loaded && filtered.length === 0 && (
          <div className="no-bloggers">
            {list.length > 0 ? (
              <>
                <h3>{t("Мероприятия не найдены")}</h3>
                <p>{t("Попробуйте изменить поисковый запрос.")}</p>
                <button type="button" className="btn btn-primary" onClick={() => setQuery("")}>
                  {t("Показать все")}
                </button>
              </>
            ) : (
              <>
                <h3>{failed || !BACKEND_ENABLED ? t("Раздел скоро заработает") : t("Скоро здесь появятся мероприятия")}</h3>
                <p>{t("Концерты, фестивали и события Таджикистана появятся в афише.")}</p>
              </>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default Events;
