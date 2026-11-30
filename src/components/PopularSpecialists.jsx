import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaInstagram, FaTiktok, FaYoutube } from "react-icons/fa";
import BloggerCard from "./BloggerCard";
import VideographerCard from "./VideographerCard";
import SmmCard from "./SmmCard";
import OrderModal from "./OrderModal";
import Reveal from "./Reveal";
import { useBloggers } from "../hooks/useBloggers";
import { useVideographers } from "../hooks/useVideographers";
import { useSmm } from "../hooks/useSmm";
import { PLACEHOLDER_IMAGE, formatPrice, hasValue } from "../lib/format";
import { useT } from "../i18n/lang";

const TABS = [
  { key: "all", label: "Все" },
  { key: "bloggers", label: "Блогеры" },
  { key: "videographers", label: "Видеографы" },
  { key: "smm", label: "SMM" },
];

const LIMIT = 6;

// Компактная карточка для вкладки «Все»: одинаковая для блогеров, видеографов и SMM.
function SpecialistCard({ item }) {
  const t = useT();
  const socials = [
    { icon: <FaInstagram />, name: "Instagram", value: item.instagram },
    { icon: <FaTiktok />, name: "TikTok", value: item.tiktok },
    { icon: <FaYoutube />, name: "YouTube", value: item.youtube },
  ].filter((s) => hasValue(s.value));

  return (
    <article className="blogger-card spec-card">
      <Link to={item.to} className="blogger-image-wrapper" aria-label={t("Профиль: {name}", { name: item.name })}>
        <img src={item.image || PLACEHOLDER_IMAGE} alt={item.name} loading="lazy" />
        <span className="category-badge">{t(item.kind)}</span>
      </Link>

      <div className="blogger-info">
        <div className="name-row">
          <h3>{item.name}</h3>
          <span className="verified" title={t("Проверено DARKOR")}>✓</span>
        </div>

        {item.sub && <p className="location">{item.sub}</p>}

        {socials.length > 0 && (
          <div className="social-stats">
            {socials.map((s) => (
              <div className="social-item" key={s.name} title={s.name} aria-label={`${s.name}: ${s.value}`}>
                {s.icon}
                <strong>{s.value}</strong>
              </div>
            ))}
          </div>
        )}

        <div className="card-bottom">
          <div>
            {item.price > 0 ? (
              <>
                <span>{t("от")}</span>
                <strong>{formatPrice(item.price, t)}</strong>
              </>
            ) : (
              <span>{item.city}</span>
            )}
          </div>
          <Link to={item.to} className="details-button">
            {t("Профиль")}
          </Link>
        </div>
      </div>
    </article>
  );
}

// Популярные специалисты: только реальные анкеты из каталога, по вкладкам.
function PopularSpecialists() {
  const t = useT();
  const bloggers = useBloggers();
  const videographers = useVideographers().list;
  const smm = useSmm().list;
  const [tab, setTab] = useState("all");
  const [contact, setContact] = useState(null); // { kind, name }

  const mixed = useMemo(() => {
    const a = bloggers.map((b) => ({
      id: `b${b.id}`, kind: "Блогер", name: b.name, city: b.city, sub: b.city, image: b.image,
      to: `/blogger/${b.id}`, price: Number(b.price) || 0,
      instagram: b.instagram, tiktok: b.tiktok, youtube: b.youtube,
    }));
    const v = videographers.map((x) => ({
      id: `v${x.id}`, kind: "Видеограф", name: x.name, city: x.city, sub: x.specialty, image: x.image, to: `/videographer/${x.id}`,
    }));
    const s = smm.map((x) => ({
      id: `s${x.id}`, kind: "SMM", name: x.name, city: x.city, sub: x.specialty, image: x.image_url, to: "/smm",
      price: Number(x.price) || 0,
    }));
    // чередуем направления, чтобы на вкладке «Все» были все, где есть анкеты
    const out = [];
    for (let i = 0; out.length < LIMIT && i < LIMIT; i++) {
      for (const list of [a, v, s]) if (list[i] && out.length < LIMIT) out.push(list[i]);
    }
    return out;
  }, [bloggers, videographers, smm]);

  const counts = { all: mixed.length, bloggers: bloggers.length, videographers: videographers.length, smm: smm.length };
  const tabs = TABS.filter((item) => item.key === "all" || counts[item.key] > 0);
  const active = tabs.some((item) => item.key === tab) ? tab : "all";

  const more = { all: "/bloggers", bloggers: "/bloggers", videographers: "/videographers", smm: "/smm" }[active];

  return (
    <section className="popular section">
      <Reveal className="section-header">
        <div>
          <span className="section-label">DARKOR</span>
          <h2>{t("Популярные специалисты DARKOR")}</h2>
        </div>

        <Link to={more} className="view-all">
          {t("Смотреть всех →")}
        </Link>
      </Reveal>

      <div className="chips popular-tabs" role="tablist" aria-label={t("Категории специалистов")}>
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active === item.key}
            className={`chip ${active === item.key ? "active" : ""}`}
            onClick={() => setTab(item.key)}
          >
            {t(item.label)}
          </button>
        ))}
      </div>

      <div className="blogger-grid popular-grid" key={active}>
        {active === "all" && mixed.map((item) => (
          <div className="popular-item" key={item.id}>
            <SpecialistCard item={item} />
          </div>
        ))}

        {active === "bloggers" && bloggers.slice(0, LIMIT).map((b) => (
          <div className="popular-item" key={b.id}>
            <BloggerCard blogger={b} />
          </div>
        ))}

        {active === "videographers" && videographers.slice(0, LIMIT).map((v) => (
          <div className="popular-item" key={v.id}>
            <VideographerCard videographer={v} onContact={(x) => setContact({ kind: "Видеограф", name: x.name })} />
          </div>
        ))}

        {active === "smm" && smm.slice(0, LIMIT).map((s) => (
          <div className="popular-item" key={s.id}>
            <SmmCard specialist={s} onContact={(x) => setContact({ kind: "SMM", name: x.name })} />
          </div>
        ))}
      </div>

      {contact && (
        <OrderModal
          blogger={{ id: null, name: `${contact.kind}: ${contact.name}` }}
          title={contact.kind === "SMM" ? "Связаться со специалистом" : "Связаться с видеографом"}
          label={contact.kind === "SMM" ? "Специалист:" : "Видеограф:"}
          onClose={() => setContact(null)}
        />
      )}
    </section>
  );
}

export default PopularSpecialists;
