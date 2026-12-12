// Новогодний сезон: с 1 декабря по 14 января.
export function isNewYearSeason(date = new Date()) {
  const month = date.getMonth(); // 0 = январь
  return month === 11 || (month === 0 && date.getDate() <= 14);
}
