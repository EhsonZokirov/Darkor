// Дата и время мероприятия на выбранном языке (для таджикского используем русскую локаль как запасную).
export function formatEventDate(iso, lang) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { day: "", month: "", full: "", time: "" };
  const locales = lang === "tg" ? ["tg-TJ", "ru-RU"] : ["ru-RU"];
  const day = date.toLocaleDateString(locales, { day: "numeric" });
  const month = date.toLocaleDateString(locales, { month: "short" }).replace(".", "");
  const full = date.toLocaleDateString(locales, { day: "numeric", month: "long", year: "numeric" });
  const time = date.toLocaleTimeString(locales, { hour: "2-digit", minute: "2-digit" });
  return { day, month, full, time };
}
