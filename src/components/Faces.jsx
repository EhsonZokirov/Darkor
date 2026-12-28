import { useState } from "react";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import { useBloggers } from "../hooks/useBloggers";
import { PLACEHOLDER_IMAGE } from "../lib/format";
import { useT } from "../i18n/lang";

const COUNT = 5; // на телефоне показываются первые 4 (см. .face в index.css)

// Ряд фото блогеров: одно пружинисто раскрывается, остальные сжимаются.
// Мышь — раскрывает при наведении, клик ведёт в профиль. Телефон — первое касание
// раскрывает, второе ведёт в профиль. Клавиатура — раскрывает при переходе по Tab.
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
              <Link
                to={`/blogger/${blogger.id}`}
                className="face-link"
                draggable="false"
                onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(index)}
                onFocus={(event) => event.target.matches(":focus-visible") && setOpen(index)}
                onClick={(event) => {
                  if (active) return; // раскрытое фото ведёт в профиль
                  event.preventDefault();
                  setOpen(index);
                }}
              >
                <img src={blogger.image} alt={blogger.name} loading="lazy" draggable="false" />
                <span className="face-info" aria-hidden="true">
                  <strong>{blogger.name}</strong>
                  <span>{t(blogger.category)}</span>
                  <span className="face-go">{t("Открыть профиль")} →</span>
                </span>
              </Link>
            </li>
          );
        })}
      </Reveal>
    </section>
  );
}

export default Faces;
