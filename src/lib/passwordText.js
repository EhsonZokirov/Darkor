// Подписи к проверке пароля. t — функция перевода.
export function strengthHint({ level, reason, missing }, t) {
  if (level === "empty") return t("От 8 символов. Проще всего запомнить три слова.");
  if (level === "ok") return t("Подойдёт. Ещё одно слово, и будет надёжным.");
  if (level === "strong") return t("Надёжный пароль.");
  if (reason === "short") return t("Слабый. Ещё символов: {n}.", { n: missing });
  if (reason === "email") return t("Слабый. Не используйте в пароле свою почту.");
  return t("Слабый, легко угадать. Добавьте пару слов.");
}

export function rejectText(reason, t) {
  if (reason === "short") return t("Не подошёл: слишком короткий. Нужно от 8 символов.");
  if (reason === "email") return t("Не подошёл: похож на вашу почту. Придумайте три слова.");
  return t("Не подошёл: легко угадать. Придумайте три слова.");
}
