import { Link } from "react-router-dom";
import Hero from "../components/Hero";
import Marquee from "../components/Marquee";
import Faces from "../components/Faces";
import Directions from "../components/Directions";
import SponsorBanner from "../components/SponsorBanner";
import Reveal from "../components/Reveal";
import { useT } from "../i18n/lang";

function Home() {
  const t = useT();
  return (
    <>
      <Hero />
      <Marquee />
      <Faces />
      <Directions />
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
    </>
  );
}

export default Home;
