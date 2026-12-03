import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaSearch, FaTimes } from "react-icons/fa";
import Reveal from "../components/Reveal";
import OrderModal from "../components/OrderModal";
import AiSpecialistCard from "../components/AiSpecialistCard";
import { useAiSpecialists } from "../hooks/useAiSpecialists";
import { useT } from "../i18n/lang";
import { BACKEND_ENABLED } from "../lib/supabase";

function AiSpecialists() {
  const t = useT();
  const { list, loaded, failed } = useAiSpecialists();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((v) => [v.name, v.city, v.specialty].some((x) => x.toLowerCase().includes(q)));
  }, [list, query]);

  return (
    <main className="bloggers-page ai-page">
      <section className="bloggers section">
        <div className="bloggers-section-header">
          <div>
            <span className="section-label">{t("КАТАЛОГ AI-СПЕЦИАЛИСТОВ")}</span>
            <h2>{t("Все AI-специалисты")}</h2>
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
            aria-label={t("Поиск AI-специалиста")}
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
              <AiSpecialistCard aiSpecialist={item} onContact={setSelected} />
            </Reveal>
          ))}
        </div>

        {loaded && filtered.length === 0 && (
          <div className="no-bloggers">
            {list.length > 0 ? (
              <>
                <h3>{t("AI-специалисты не найдены")}</h3>
                <p>{t("Попробуйте изменить поисковый запрос.")}</p>
                <button type="button" className="btn btn-primary" onClick={() => setQuery("")}>
                  {t("Показать всех")}
                </button>
              </>
            ) : (
              <>
                <h3>{failed || !BACKEND_ENABLED ? t("Раздел скоро заработает") : t("Скоро здесь появятся AI-специалисты")}</h3>
                <p>{t("Вы AI-специалист? Добавьте свою анкету, и после проверки она появится в каталоге.")}</p>
                <Link to="/add-ai" className="btn btn-primary">
                  {t("Я AI-специалист")}
                </Link>
              </>
            )}
          </div>
        )}

        {list.length > 0 && (
          <p className="smm-pros-join">
            {t("Вы AI-специалист?")} <Link to="/add-ai">{t("Добавить свою анкету")}</Link>
          </p>
        )}
      </section>

      {selected && (
        <OrderModal
          blogger={{ id: null, name: `AI-специалист: ${selected.name}` }}
          title="Связаться с AI-специалистом"
          label="AI-специалист:"
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  );
}

export default AiSpecialists;
