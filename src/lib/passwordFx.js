// Анимации поля пароля. Рисуются на холсте поверх страницы и никогда не показывают сам пароль, только точки.

const clamp = (value) => Math.min(1, Math.max(0, value));
const easeIn = (t) => t * t * t;
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, t) => a + (b - a) * t;

export const calmMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Крутит draw(ctx, секунды), пока не пройдёт duration. Промис завершится, даже если вкладка скрыта.
function play(duration, draw) {
  const canvas = document.createElement("canvas");
  canvas.className = "password-fx";
  canvas.setAttribute("aria-hidden", "true");
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");

  let stop;
  const done = new Promise((resolve) => {
    let frame;
    let timer;
    const start = performance.now();
    stop = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      canvas.remove();
      resolve();
    };
    const tick = (now) => {
      const time = Math.max(0, now - start) / 1000;
      if (time >= duration) return stop();
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, width, height);
      draw(ctx, time);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    timer = setTimeout(stop, duration * 1000 + 400);
  });
  return { done, stop };
}

function dot(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export const PULL = 0.36; // сколько секунд линия натягивается перед броском

// Бросок: точки скатываются в прогиб линии, затем она выстреливает ими вверх.
export function throwDots({ dots, radius, color, centerX, lineY }) {
  const middle = (dots.length - 1) / 2;
  const reach = Math.max(middle, 1);
  // на узком экране разлёт меньше, на низком — ниже прыжок
  const spread = Math.min(320, window.innerWidth * 0.5);
  const jump = Math.min(980, Math.sqrt(2 * 2100 * Math.max(120, lineY(0, 1) - 40)));

  return play(1.75, (ctx, time) => {
    ctx.fillStyle = color;
    dots.forEach((from, index) => {
      const side = (index - middle) / reach;
      const packedX = centerX + (index - middle) * Math.min(4.5, 40 / reach);
      if (time < PULL) {
        const t = easeIn(time / PULL);
        const x = mix(from.x, packedX, t);
        dot(ctx, x, Math.max(from.y, mix(from.y, lineY(x, time / PULL) - radius - 2, t)), radius);
        return;
      }
      const t = time - PULL;
      const y = lineY(packedX, 1) - radius - 2;
      ctx.globalAlpha = clamp((1.3 - t) / 0.35);
      dot(ctx, packedX + side * spread * t, y - jump * (1 - 0.16 * side * side) * t + 1050 * t * t, radius * (1 + Math.min(t, 0.5) * 2.4));
      ctx.globalAlpha = 1;
    });
  });
}

// Успех: линия сворачивается в круг, точки складываются в галочку.
export function rollIntoCheck({ dots, radius, color, lineColor, line, target }) {
  const ring = 38;
  const bend = 0.62;
  const check = [[-15, 1], [-4.5, 12], [16, -11]];
  const firstPart = Math.hypot(10.5, 11) / (Math.hypot(10.5, 11) + Math.hypot(20.5, 23));
  const checkPoint = (t) => {
    const [a, b, k] = t < firstPart ? [check[0], check[1], t / firstPart] : [check[1], check[2], (t - firstPart) / (1 - firstPart)];
    return [mix(a[0], b[0], k), mix(a[1], b[1], k)];
  };

  return play(1.3, (ctx, time) => {
    const t = easeInOut(clamp(time / bend));
    const length = mix(line.width, Math.PI * 2 * ring, t);
    const curve = (t * Math.PI * 2) / length; // 0 — прямая, в конце — полный круг
    const bottomX = mix(line.x + line.width / 2, target.x, t);
    const bottomY = mix(line.y, target.y + ring, t);
    // точка на линии: s — расстояние от середины, inside — отступ внутрь круга
    const at = (s, inside = 0) => {
      if (curve < 1e-5) return [bottomX + s, bottomY - inside];
      const r = 1 / curve;
      return [bottomX + Math.sin(s * curve) * (r - inside), bottomY - r + Math.cos(s * curve) * (r - inside)];
    };

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = mix(2, 4, t);
    ctx.beginPath();
    for (let i = 0; i <= 64; i += 1) ctx.lineTo(...at((i / 64 - 0.5) * length));
    ctx.stroke();

    const gather = easeOut(clamp((time - bend * 0.8) / 0.3));
    ctx.fillStyle = color;
    dots.forEach((from, index) => {
      const s = (from.x - line.x - line.width / 2) * (length / line.width);
      const [x, y] = at(s, mix(line.y - from.y, radius + 6, t));
      const [checkX, checkY] = checkPoint(dots.length > 1 ? index / (dots.length - 1) : 0);
      dot(ctx, mix(x, target.x + checkX, gather), mix(y, target.y + checkY, gather), mix(radius, 2.6, gather));
    });

    const solid = clamp((time - bend - 0.1) / 0.16);
    if (solid > 0) {
      ctx.globalAlpha = solid;
      ctx.strokeStyle = color;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      check.forEach(([x, y]) => ctx.lineTo(target.x + x, target.y + y));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  });
}
