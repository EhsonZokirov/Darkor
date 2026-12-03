import { Link } from "react-router-dom";
import { FaBullhorn, FaCalendarAlt, FaMagic, FaTheaterMasks, FaStar, FaVideo } from "react-icons/fa";
import Reveal from "./Reveal";
import { Flower } from "./Ornament";
import { useBloggers } from "../hooks/useBloggers";
import { useVideographers } from "../hooks/useVideographers";
import { useSmm } from "../hooks/useSmm";
import { useAiSpecialists } from "../hooks/useAiSpecialists";
import { useActors } from "../hooks/useActors";
import { useEvents } from "../hooks/useEvents";
import { PLACEHOLDER_IMAGE } from "../lib/format";
import { useT } from "../i18n/lang";

// Реальное фото из каталога (если у направления уже есть анкеты с фото).
const real = (url) => (url && url !== PLACEHOLDER_IMAGE ? url : "");

function Art({ icon: Icon }) {
  return (
    <div className="dir-art" aria-hidden="true">
      <span className="dir-art-flower"><Flower /></span>
      <Icon />
    </div>
  );
}

function Directions() {
  const t = useT();
  const bloggers = useBloggers();
  const videographers = useVideographers().list;
  const smm = useSmm().list;
  const aiList = useAiSpecialists().list;
  const actorList = useActors().list;
  const eventList = useEvents().list;

  const bloggerPhotos = bloggers.slice(0, 3).map((b) => real(b.image)).filter(Boolean);
  const videoPhoto = videographers.map((v) => real(v.image) || real(v.gallery?.[0])).find(Boolean);
  const smmPhoto = smm.map((s) => real(s.image_url)).find(Boolean);
  const aiPhoto = aiList.map((v) => real(v.image) || real(v.gallery?.[0])).find(Boolean);
  const actorPhoto = actorList.map((v) => real(v.image) || real(v.gallery?.[0])).find(Boolean);
  const eventPhoto = eventList.map((v) => real(v.image)).find(Boolean);

  const items = [
    {
      key: "bloggers",
      title: "Блогеры",
      text: "Блогеры и инфлюенсеры для рекламных интеграций и сотрудничества.",
      to: "/bloggers",
      icon: FaStar,
      media: bloggerPhotos.length > 0 && (
        <div className={`dir-collage n${bloggerPhotos.length}`}>
          {bloggerPhotos.map((src) => (
            <img key={src} src={src} alt="" loading="lazy" />
          ))}
        </div>
      ),
    },
    {
      key: "videographers",
      title: "Видеографы",
      text: "Видеографы, операторы и специалисты по созданию видеоконтента.",
      to: "/videographers",
      icon: FaVideo,
      media: videoPhoto && <img className="dir-photo" src={videoPhoto} alt="" loading="lazy" />,
    },
    {
      key: "smm",
      title: "SMM",
      text: "SMM-специалисты, маркетологи и эксперты по продвижению.",
      to: "/smm",
      icon: FaBullhorn,
      media: smmPhoto && <img className="dir-photo" src={smmPhoto} alt="" loading="lazy" />,
    },
    {
      key: "ai",
      title: "AI",
      text: "AI-специалисты: нейро-видео, AI-реклама, чат-боты и автоматизация.",
      to: "/ai",
      icon: FaMagic,
      media: aiPhoto && <img className="dir-photo" src={aiPhoto} alt="" loading="lazy" />,
    },
    {
      key: "actors",
      title: "Актёры/Модели",
      text: "Актёры и модели для рекламы, клипов, фильмов и съёмок.",
      to: "/actors",
      icon: FaTheaterMasks,
      media: actorPhoto && <img className="dir-photo" src={actorPhoto} alt="" loading="lazy" />,
    },
    {
      key: "events",
      title: "Мероприятия",
      text: "Концерты, фестивали, мероприятия и события Таджикистана.",
      to: "/events",
      icon: FaCalendarAlt,
      media: eventPhoto && <img className="dir-photo" src={eventPhoto} alt="" loading="lazy" />,
    },
  ];

  return (
    <section className="directions section" id="directions">
      <Reveal className="section-header">
        <div>
          <span className="section-label">DARKOR</span>
          <h2>{t("Открой возможности DARKOR")}</h2>
        </div>
      </Reveal>

      <div className="dir-grid">
        {items.map((item, index) => {
          const Icon = item.icon;
          const body = (
            <>
              <div className="dir-media">
                {item.media || <Art icon={Icon} />}
                {item.soon && <span className="dir-soon">{t("Скоро")}</span>}
              </div>
              <div className="dir-body">
                <h3>
                  <Icon aria-hidden="true" /> {item.title}
                </h3>
                <p>{t(item.text)}</p>
                {!item.soon && <span className="dir-go">{t("Смотреть →")}</span>}
              </div>
            </>
          );

          return (
            <Reveal key={item.key} delay={index * 90} className="dir-item">
              {item.soon ? (
                <div className="dir-card soon" aria-disabled="true">
                  {body}
                </div>
              ) : (
                <Link to={item.to} className="dir-card">
                  {body}
                </Link>
              )}
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

export default Directions;
