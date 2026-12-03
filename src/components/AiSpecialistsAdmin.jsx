import { useCallback, useEffect, useState } from "react";
import { FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import AiSpecialistEditor from "./AiSpecialistEditor";
import {
  adminDeleteAiSpecialist,
  adminListAiSpecialists,
  adminSaveAiSpecialist,
  adminSetAiSpecialistStatus,
} from "../lib/api";
import { ADMIN_CHANGED } from "../hooks/useAdminBadge";
import { useT } from "../i18n/lang";

const STATUS_LABEL = { pending: "На проверке", approved: "Одобрена", rejected: "Отклонена" };
const FILTERS = [
  { value: "pending", label: "На проверке" },
  { value: "approved", label: "Одобрены" },
  { value: "rejected", label: "Отклонены" },
  { value: "", label: "Все" },
];

// Вкладка «AI-специалисты» в админке: модерация, правка, добавление и удаление.
function AiSpecialistsAdmin({ adminId }) {
  const t = useT();
  const [state, setState] = useState({ loaded: false, error: "", list: [] });
  const [filter, setFilter] = useState("pending");
  const [editing, setEditing] = useState(null); // null | "new" | id
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      setState({ loaded: true, error: "", list: await adminListAiSpecialists() });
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
        {t("Чтобы управлять AI-специалистами, один раз выполните в Supabase SQL из файла supabase/ai_specialists.sql (см. README).")} ({state.error})
      </p>
    );
  }

  const visible = state.list.filter((item) => !filter || item.status === filter);
  const save = (id) => (fields, contact) => adminSaveAiSpecialist(id, fields, contact);
  const afterSave = async () => {
    setEditing(null);
    await load();
    changed();
  };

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
        {editing === "new" ? (
          <article className="admin-item card-surface editing">
            <AiSpecialistEditor item={null} ownerId={adminId} mode="admin" onSave={save(null)} onSaved={afterSave} onCancel={() => setEditing(null)} />
          </article>
        ) : (
          <button type="button" className="btn btn-primary admin-add" onClick={() => setEditing("new")}>
            <FiPlus aria-hidden="true" /> {t("Добавить AI-специалиста")}
          </button>
        )}

        {visible.length === 0 && editing !== "new" && <p className="admin-empty">{t("Здесь пока пусто.")}</p>}

        {visible.map((item) =>
          editing === item.id ? (
            <article className="admin-item card-surface editing" key={item.id}>
              <AiSpecialistEditor item={item} ownerId={adminId} mode="admin" onSave={save(item.id)} onSaved={afterSave} onCancel={() => setEditing(null)} />
            </article>
          ) : (
            <article className="admin-item card-surface vg-admin-item" key={item.id} data-vg-id={item.id}>
              {item.image_url && <img src={item.image_url} alt={item.name} />}

              <div className="admin-item-body">
                <div className="admin-item-top">
                  <h3>{item.name}</h3>
                  <span className={`status-badge status-${item.status}`}>{t(STATUS_LABEL[item.status])}</span>
                </div>
                <p className="admin-meta">
                  {item.city} · {item.specialty}
                </p>
                <p className="admin-meta">
                  {t("Контакт:")} <strong>{item.contact || "—"}</strong> · {t("Фото работ:")} {item.gallery?.length || 0}
                </p>
                <p className="admin-text">{item.description}</p>

                {item.gallery?.length > 0 && (
                  <div className="vg-mini-gallery">
                    {item.gallery.map((url) => (
                      <img key={url} src={url} alt="" loading="lazy" />
                    ))}
                  </div>
                )}

                <div className="admin-actions">
                  {item.status !== "approved" && (
                    <button type="button" className="btn btn-primary" disabled={busy === item.id} onClick={() => run(item.id, () => adminSetAiSpecialistStatus(item.id, "approved"))}>
                      {t("Одобрить")}
                    </button>
                  )}
                  {item.status !== "rejected" && (
                    <button type="button" className="btn btn-ghost" disabled={busy === item.id} onClick={() => run(item.id, () => adminSetAiSpecialistStatus(item.id, "rejected"))}>
                      {t("Отклонить")}
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost" disabled={busy === item.id} onClick={() => setEditing(item.id)}>
                    <FiEdit2 aria-hidden="true" /> {t("Редактировать")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={busy === item.id}
                    onClick={() => {
                      if (window.confirm(t("Удалить AI-специалиста «{name}»?", { name: item.name }))) {
                        run(item.id, () => adminDeleteAiSpecialist(item.id));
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

export default AiSpecialistsAdmin;
