import { useState } from "react";
import { Link } from "react-router-dom";
import Reveal from "../components/Reveal";
import SmmCard from "../components/SmmCard";
import OrderModal from "../components/OrderModal";
import { useSmm } from "../hooks/useSmm";
import { useT } from "../i18n/lang";

function SMM() {
  const t = useT();
  const { list, loaded } = useSmm();
  const [selected, setSelected] = useState(null);
  return (
    <main className="smm-page">
      <section className="smm-pros section" id="specialists">
        <Reveal as="h2">{t("SMM-специалисты из Душанбе")}</Reveal>
        <p className="smm-pros-sub">
          {t("Помимо блогеров, мы сотрудничаем с SMM-специалистами: они ведут соцсети, запускают рекламу и делают контент для вашего бизнеса.")}
        </p>

        {loaded && list.length === 0 && (
          <div className="no-bloggers">
            <h3>{t("Скоро здесь появятся специалисты")}</h3>
            <p>{t("Вы SMM-специалист из Душанбе? Добавьте свою анкету, и после проверки она появится здесь.")}</p>
            <Link to="/add-smm" className="btn btn-primary">
              {t("Я SMM-специалист")}
            </Link>
          </div>
        )}

        {list.length > 0 && (
          <>
            <div className="smm-pro-grid">
              {list.map((specialist) => (
                <SmmCard key={specialist.id} specialist={specialist} onContact={setSelected} />
              ))}
            </div>

            <p className="smm-pros-join">
              {t("Вы SMM-специалист из Душанбе? Добавьте свою анкету, и после проверки она появится здесь.")}{" "}
              <Link to="/add-smm">{t("Я SMM-специалист")}</Link>
            </p>
          </>
        )}
      </section>

      {selected && (
        <OrderModal
          blogger={{ id: null, name: `SMM: ${selected.name}` }}
          title="Связаться со специалистом"
          label="Специалист:"
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  );
}

export default SMM;
