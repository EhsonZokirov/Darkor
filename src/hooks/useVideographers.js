import { useEffect, useState } from "react";
import { BACKEND_ENABLED } from "../lib/supabase";
import { fetchApprovedVideographers, fetchVideographer } from "../lib/api";

// Каталог видеографов. Без подключённой базы список пустой.
export function useVideographers() {
  const [state, setState] = useState({ list: [], loaded: !BACKEND_ENABLED, failed: false });

  useEffect(() => {
    if (!BACKEND_ENABLED) return;

    let alive = true;
    fetchApprovedVideographers()
      .then((list) => alive && setState({ list, loaded: true, failed: false }))
      .catch(() => alive && setState({ list: [], loaded: true, failed: true }));

    return () => {
      alive = false;
    };
  }, []);

  return state;
}

// Один видеограф по id (только одобренный).
export function useVideographer(id) {
  const numericId = Number(id);
  const [remote, setRemote] = useState({ id: null, item: null });

  useEffect(() => {
    if (!BACKEND_ENABLED || !Number.isFinite(numericId)) return;

    let alive = true;
    fetchVideographer(numericId)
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
