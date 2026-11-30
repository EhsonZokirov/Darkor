import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaSearch, FaTimes } from "react-icons/fa";
import Reveal from "../components/Reveal";
import OrderModal from "../components/OrderModal";
import VideographerCard from "../components/VideographerCard";
import { useVideographers } from "../hooks/useVideographers";
import { useT } from "../i18n/lang";
import { BACKEND_ENABLED } from "../lib/supabase";

function Videographers() {
  const t = useT();
  const { list, loaded, failed } = useVideographers();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((v) => [v.name, v.city, v.specialty].some((x) => x.toLowerCase().includes(q)));
  }, [list, query]);

  return (
    <main className="bloggers-page videographers-page">
      <section className="bloggers section">
        <div className="bloggers-section-header">
          <div>
            <span className="section-label">{t("КАТАЛОГ ВИДЕОГРАФОВ")}</span>
            <h2>{t("Все видеографы")}</h2>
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
            aria-label={t("Поиск видеографа")}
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
              <VideographerCard videographer={item} onContact={setSelected} />
            </Reveal>
          ))}
        </div>

        {loaded && filtered.length === 0 && (
          <div className="no-bloggers">
            {list.length > 0 ? (
              <>
                <h3>{t("Видеографы не найдены")}</h3>
                <p>{t("Попробуйте изменить поисковый запрос.")}</p>
                <button type="button" className="btn btn-primary" onClick={() => setQuery("")}>
                  {t("Показать всех")}
                </button>
              </>
            ) : (
              <>
                <h3>{failed || !BACKEND_ENABLED ? t("Раздел скоро заработает") : t("Скоро здесь появятся видеографы")}</h3>
                <p>{t("Вы видеограф? Добавьте свою анкету, и после проверки она появится в каталоге.")}</p>
                <Link to="/add-videographer" className="btn btn-primary">
                  {t("Я видеограф")}
                </Link>
              </>
            )}
          </div>
        )}

        {list.length > 0 && (
          <p className="smm-pros-join">
            {t("Вы видеограф?")} <Link to="/add-videographer">{t("Добавить свою анкету")}</Link>
          </p>
        )}
      </section>

      {selected && (
        <OrderModal
          blogger={{ id: null, name: `Видеограф: ${selected.name}` }}
          title="Связаться с видеографом"
          label="Видеограф:"
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  );
}

export default Videographers;
