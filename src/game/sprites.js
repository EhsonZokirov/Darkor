// Готовая графика персонажей: public/game/sprites/<id>.webp — 8 кадров в ряд:
// 0 стоит, 1–4 бег, 5 толчок, 6 в воздухе, 7 приземление.
// Если файла нет, игра рисует персонажа кодом (drawer.js).
export const PPU = 1.9; // пикселей атласа на одну единицу игрового мира
export const FRAMES = 8;
const cache = new Map();

export function loadSprite(character) {
  if (cache.has(character.id)) return cache.get(character.id);
  const job = new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (img.width < FRAMES * 20) return resolve(null);
      const cw = Math.round(img.width / FRAMES);
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = img.height;
      c.getContext("2d").drawImage(img, 0, 0, cw, img.height, 0, 0, cw, img.height);
      resolve({ id: character.id, img, cw, ch: img.height, idleUrl: c.toDataURL("image/png") });
    };
    img.onerror = () => resolve(null);
    img.src = `/game/sprites/${character.id}.webp`;
  });
  cache.set(character.id, job);
  return job;
}

// Какой кадр показать в данный момент.
export function pickFrame(state) {
  const p = state.player;
  if (p.duck) return 7;
  const t = state.time || 0;
  if (!p.grounded) return t - (p.airStart || 0) < 0.08 ? 5 : 6;
  if (p.landed && t - p.landed < 0.1) return 7;
  return 1 + (Math.floor(state.dist / 30) % 4);
}

// x, y — точка между ступнями. scale — общий масштаб, squash — сплющивание при приседании (1 — нет).
export function drawSprite(ctx, { sprite, frame, x, y, spin = 0, scale = 1, squash = 1, alpha = 1 }) {
  const w = sprite.cw / PPU;
  const h = sprite.ch / PPU;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (2 - squash) ** 0.5, scale * squash);
  if (spin) {
    ctx.translate(0, -h / 2);
    ctx.rotate(spin);
    ctx.translate(0, h / 2);
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite.img, frame * sprite.cw, 0, sprite.cw, sprite.ch, -w / 2, -h, w, h);
  ctx.restore();
}
