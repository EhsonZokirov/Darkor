import { Link } from "react-router-dom";
import Hero from "../components/Hero";
import Marquee from "../components/Marquee";
import Directions from "../components/Directions";
import PopularSpecialists from "../components/PopularSpecialists";
import SponsorBanner from "../components/SponsorBanner";
import Reveal from "../components/Reveal";
import { useT } from "../i18n/lang";

const STEPS = [
  {
    title: "Выберите специалиста",
    text: "Используйте поиск и фильтры, чтобы быстро найти подходящего блогера, видеографа или SMM-специалиста.",
  },
  {
    title: "Изучите профиль",
    text: "Посмотрите аудиторию, работы, форматы и стоимость в одном месте.",
  },
  {
    title: "Отправьте заявку",
    text: "Нажмите «Заказать рекламу» или «Связаться» — мы передадим ваше предложение специалисту.",
  },
];

function Home() {
  const t = useT();
  return (
    <>
      <Hero />
      <Marquee />
      <Directions />
      <PopularSpecialists />
      <SponsorBanner />

      <section className="section">
        <Reveal className="game-teaser">
          <div>
            <span className="section-label">{t("МИНИ-ИГРА")}</span>
            <h2>DAVODAVSHIK</h2>
            <p>{t("Беги по ночному Душанбе за любимого блогера, собирай лайки и бей рекорды.")}</p>
          </div>
          <Link to="/game" className="btn btn-primary game-teaser-btn">
            {t("Играть")}
          </Link>
        </Reveal>
      </section>

      <section className="steps section">
        <Reveal className="section-header">
          <div>
            <span className="section-label">{t("КАК ЭТО РАБОТАЕТ")}</span>
            <h2>{t("Три шага до проекта")}</h2>
          </div>
        </Reveal>

        <div className="steps-grid">
          {STEPS.map((step, index) => (
            <Reveal key={step.title} delay={index * 120} className="step-card">
              <span className="step-number">0{index + 1}</span>
              <h3>{t(step.title)}</h3>
              <p>{t(step.text)}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section">
        <Reveal className="cta-banner">
          <div>
            <h2>{t("Вы талант?")}</h2>
            <p>{t("Станьте частью DARKOR: блогеры, видеографы и SMM-специалисты получают предложения от брендов.")}</p>
          </div>

          <Link to="/cabinet" className="btn btn-light">
            {t("Стать частью DARKOR")}
          </Link>
        </Reveal>
      </section>
    </>
  );
}

export default Home;
