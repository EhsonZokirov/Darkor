import { useCallback, useEffect, useState } from "react";
import { FiEdit2, FiMail, FiTrash2 } from "react-icons/fi";
import { adminDeleteSmmApplication, adminListSmmApplications, adminSetSmmApplicationStatus, saveMySmmApplication } from "../lib/api";
import SmmApplicationForm from "./SmmApplicationForm";
import { ADMIN_CHANGED } from "../hooks/useAdminBadge";
import { useT } from "../i18n/lang";

const STATUS_LABEL = { pending: "На проверке", approved: "Одобрена", rejected: "Отклонена" };
const FILTERS = [
  { value: "pending", label: "На проверке" },
  { value: "approved", label: "Одобрены" },
  { value: "rejected", label: "Отклонены" },
  { value: "", label: "Все" },
];

// Заявки SMM-специалистов в админке: модерация и удаление.
function SmmApplicationsAdmin({ adminId, onWrite }) {
  const t = useT();
  const [state, setState] = useState({ loaded: false, error: "", list: [] });
  const [filter, setFilter] = useState("pending");
  const [busy, setBusy] = useState(null);
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    try {
      setState({ loaded: true, error: "", list: await adminListSmmApplications() });
    } catch (error) {
      setState({ loaded: true, error: error.message, list: [] });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const changed = () => window.dispatchEvent(new Event(ADMIN_CHANGED));

  async function run(id, job) {
    setBusy(id);
    try {
      await job();
      await load();
      changed();
    } catch (error) {
      setState((s) => ({ ...s, error: error.message }));
    } finally {
      setBusy(null);
    }
  }

  if (!state.loaded) return <p className="admin-empty">{t("Загружаем...")}</p>;

  if (state.error && state.list.length === 0) {
    return (
      <p className="form-note admin-setup">
        {t("Чтобы принимать заявки SMM-специалистов, один раз выполните в Supabase SQL из файла supabase/smm_applications.sql (см. README).")} ({state.error})
      </p>
    );
  }

  const visible = state.list.filter((item) => !filter || item.status === filter);

  return (
    <>
      {state.error && <p className="form-error">{t("Ошибка:")} {state.error}</p>}

      <div className="chips admin-filters">
        {FILTERS.map((item) => (
          <button
            key={item.label}
            type="button"
            className={`chip ${filter === item.value ? "active" : ""}`}
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
          >
            {t(item.label)}
          </button>
        ))}
      </div>

      <div className="admin-list vg-admin">
        {visible.length === 0 && <p className="admin-empty">{t("Здесь пока пусто.")}</p>}

        {visible.map((item) =>
          editing === item.id ? (
            <article className="admin-item card-surface editing" key={item.id}>
              <SmmApplicationForm
                item={item}
                ownerId={adminId}
                onSave={(fields, contact) => saveMySmmApplication(item.user_id, item.id, fields, contact)}
                onSaved={async () => {
                  setEditing(null);
                  await load();
                }}
                onCancel={() => setEditing(null)}
                submitLabel={t("Сохранить изменения")}
              />
            </article>
          ) : (
            <article className="admin-item card-surface vg-admin-item" key={item.id} data-vg-id={item.id}>
              {item.image_url && <img src={item.image_url} alt={item.name} />}

              <div className="admin-item-body">
                <div className="admin-item-top">
                  <h3>{item.name}</h3>
                  <span className={`status-badge status-${item.status}`}>{t(STATUS_LABEL[item.status])}</span>
                </div>
                <p className="admin-meta">{item.specialty}</p>

                <button type="button" className="admin-more" aria-expanded={open === item.id} onClick={() => setOpen(open === item.id ? null : item.id)}>
                  {open === item.id ? t("Свернуть") : t("Подробнее")}
                </button>
                {open === item.id && (
                  <div className="admin-details">
                    <p className="admin-meta">
                      {item.city}{item.price > 0 ? ` · ${t("от")} ${item.price}` : ""}
                    </p>
                    <p className="admin-meta">
                      {t("Контакт:")} <strong>{item.contact || "—"}</strong>
                    </p>
                    {item.services?.length > 0 && <p className="admin-meta">{item.services.join(", ")}</p>}
                    <p className="admin-text">{item.description}</p>
                  </div>
                )}

                <div className="admin-actions">
                  {onWrite && item.user_id && (
                    <button type="button" className="btn btn-ghost" onClick={() => onWrite(item.user_id, item.name)}>
                      <FiMail aria-hidden="true" /> {t("Написать")}
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost" onClick={() => setEditing(item.id)}>
                    <FiEdit2 aria-hidden="true" /> {t("Редактировать")}
                  </button>
                  {item.status !== "approved" && (
                    <button type="button" className="btn btn-primary" disabled={busy === item.id} onClick={() => run(item.id, () => adminSetSmmApplicationStatus(item.id, "approved"))}>
                      {t("Одобрить")}
                    </button>
                  )}
                  {item.status !== "rejected" && (
                    <button type="button" className="btn btn-ghost" disabled={busy === item.id} onClick={() => run(item.id, () => adminSetSmmApplicationStatus(item.id, "rejected"))}>
                      {t("Отклонить")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={busy === item.id}
                    onClick={() => {
                      if (window.confirm(t("Удалить заявку «{name}»?", { name: item.name }))) {
                        run(item.id, () => adminDeleteSmmApplication(item.id));
                      }
                    }}
                  >
                    <FiTrash2 aria-hidden="true" /> {t("Удалить")}
                  </button>
                </div>
              </div>
            </article>
          )
        )}
      </div>
    </>
  );
}

export default SmmApplicationsAdmin;
