import { useState } from "react";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import { useBloggers } from "../hooks/useBloggers";
import { PLACEHOLDER_IMAGE } from "../lib/format";
import { useT } from "../i18n/lang";

const COUNT = 5; // на телефоне показываются первые 4 (см. .face в index.css)

// Ряд фото блогеров: по нажатию одно пружинисто раскрывается, остальные сжимаются.
// Идея: codepen.io/supah/pen/rNKraQJ, пружина сделана на CSS без библиотек.
function Faces() {
  const t = useT();
  const people = useBloggers()
    .filter((blogger) => blogger.image && blogger.image !== PLACEHOLDER_IMAGE)
    .slice(0, COUNT);
  const [open, setOpen] = useState(2); // одно фото раскрыто сразу: видно, что ряд живой

  if (people.length < 3) return null;

  return (
    <section className="section faces">
      <Reveal className="section-header">
        <div>
          <span className="section-label">{t("Блогеры")}</span>
          <h2>{t("Лица DARKOR")}</h2>
        </div>
        <Link to="/bloggers" className="view-all">
          {t("Все блогеры")} →
        </Link>
      </Reveal>

      <Reveal as="ul" className="faces-row">
        {people.map((blogger, index) => {
          const active = open === index;
          return (
            <li key={blogger.id} className={`face ${active ? "is-open" : ""}`}>
              <button
                type="button"
                className="face-photo"
                aria-expanded={active}
                aria-label={blogger.name}
                onClick={() => setOpen(active ? -1 : index)}
              >
                <img src={blogger.image} alt="" loading="lazy" draggable="false" />
              </button>
              <div className="face-info">
                <strong>{blogger.name}</strong>
                <span>{t(blogger.category)}</span>
                <Link to={`/blogger/${blogger.id}`}>{t("Открыть профиль")} →</Link>
              </div>
            </li>
          );
        })}
      </Reveal>
    </section>
  );
}

export default Faces;
