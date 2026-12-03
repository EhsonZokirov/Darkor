import { useEffect, useState } from "react";
import { BACKEND_ENABLED } from "../lib/supabase";
import { fetchApprovedAiSpecialists, fetchAiSpecialist } from "../lib/api";

// Каталог AI-специалистов. Без подключённой базы список пустой.
export function useAiSpecialists() {
  const [state, setState] = useState({ list: [], loaded: !BACKEND_ENABLED, failed: false });

  useEffect(() => {
    if (!BACKEND_ENABLED) return;

    let alive = true;
    fetchApprovedAiSpecialists()
      .then((list) => alive && setState({ list, loaded: true, failed: false }))
      .catch(() => alive && setState({ list: [], loaded: true, failed: true }));

    return () => {
      alive = false;
    };
  }, []);

  return state;
}

// Один AI-специалист по id (только одобренный).
export function useAiSpecialist(id) {
  const numericId = Number(id);
  const [remote, setRemote] = useState({ id: null, item: null });

  useEffect(() => {
    if (!BACKEND_ENABLED || !Number.isFinite(numericId)) return;

    let alive = true;
    fetchAiSpecialist(numericId)
      .then((item) => alive && setRemote({ id: numericId, item }))
      .catch(() => alive && setRemote({ id: numericId, item: null }));

    return () => {
      alive = false;
    };
  }, [numericId]);

  if (!BACKEND_ENABLED) return { item: null, loading: false };

  const loaded = remote.id === numericId;
  return { item: loaded ? remote.item : null, loading: Number.isFinite(numericId) && !loaded };
}
