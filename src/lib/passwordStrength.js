// Проверка нового пароля: длина важнее символов.
// Всё, что легко угадать (частые слова, «1234», «qwerty», год, своя почта), считается за один символ.

export const MIN_PASSWORD = 8;

const WORDS = [
  "password", "passw", "parol", "пароль", "qwerty", "йцукен", "admin", "админ", "login", "user",
  "welcome", "letmein", "iloveyou", "monkey", "dragon", "football", "hello", "привет", "salom", "салом",
  "darkor", "blogger", "instagram", "telegram", "tiktok",
  "tajikistan", "tojikiston", "точикистон", "тоҷикистон", "таджикистан", "dushanbe", "душанбе", "khujand", "хуҷанд", "худжанд",
];
const ROWS = ["abcdefghijklmnopqrstuvwxyz", "qwertyuiop", "asdfghjkl", "zxcvbnm", "йцукенгшщзхъ", "фывапролджэ", "ячсмитьбю", "01234567890"];
const LINES = [...ROWS, ...ROWS.map((row) => [...row].reverse().join(""))];
const LEET = { "@": "a", 4: "a", 0: "o", 1: "l", 3: "e", $: "s", 5: "s" };

// Убирает подряд идущие клавиши («1234», «qwer») и повторы («aaa»).
function squeezeRuns(text) {
  let result = "";
  let i = 0;
  while (i < text.length) {
    let end = i + 1;
    while (end < text.length && text[end] === text[i]) end += 1;
    for (let next = i + 2; next <= text.length && LINES.some((line) => line.includes(text.slice(i, next))); next += 1) {
      end = Math.max(end, next);
    }
    if (end - i < 3) end = i + 1;
    result += text[i];
    i = end;
  }
  return result;
}

function squeezeWords(text, words) {
  let result = text;
  for (const word of words) {
    for (;;) {
      const plain = [...result].map((char) => LEET[char] ?? char).join("");
      const at = Math.max(result.indexOf(word), plain.indexOf(word));
      if (at < 0) break;
      result = `${result.slice(0, at)}•${result.slice(at + word.length)}`;
    }
  }
  return result;
}

// level: empty | weak | ok | strong; reason (для weak): short | common | email
export function checkPassword(password, email = "") {
  if (!password) return { level: "empty" };
  if (password.length < MIN_PASSWORD) return { level: "weak", reason: "short", missing: MIN_PASSWORD - password.length };

  const text = password.toLowerCase();
  const rest = squeezeRuns(squeezeWords(text, WORDS).replace(/(19|20)\d\d/g, "•"));
  if (rest.length < 6 || new Set(rest).size < 5 || (/^[\d\s+()-]+$/.test(text) && text.length < 16)) {
    return { level: "weak", reason: "common" };
  }

  const name = email.trim().toLowerCase().split("@")[0];
  if (name.length >= 4 && squeezeWords(rest, [name]).length < 6) return { level: "weak", reason: "email" };

  return { level: rest.length >= 12 ? "strong" : "ok" };
}
