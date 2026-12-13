import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { fetchMyNotifications } from "../lib/api";

// Событие: уведомления прочитаны — обновить значок.
export const NOTIFICATIONS_CHANGED = "darkor:notifications-changed";

// Число непрочитанных уведомлений для колокольчика в меню.
export function useUnreadNotifications(enabled) {
  const [count, setCount] = useState(0);
  const { pathname } = useLocation();

  const refresh = useCallback(async () => {
    try {
      const list = await fetchMyNotifications();
      setCount(list.filter((item) => !item.read).length);
    } catch {
      /* значок необязателен: если таблиц ещё нет, просто ничего не показываем */
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 60000);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, refresh, pathname]);

  return enabled ? count : 0;
}
