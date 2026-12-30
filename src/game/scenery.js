// Город в четырёх вариантах освещения: ночь, рассвет, день, закат.
// Слои каждой сцены один раз рисуются в «плитки» (offscreen canvas), потом только сдвигаются.
import { WORLD_H, GROUND_Y, SCENES, SCENE_TIME, SCENE_FADE } from "./constants";
import { createRng } from "./rng";

export const TILE_W = 960;

// light: насколько светло (0 — ночь). От него зависят звёзды и тёмная подложка под бонусами.
export const THEMES = {
  night: {
    light: 0, stars: 1,
    sky: ["#07040d", "#1b0b1c", "#3a1424"],
    body: { x: 0.78, y: 90, r: 26, color: "#ff5a5f", glow: "255,70,80" },
    hills: ["#2a1530", "#0c0710"], ridge: "rgba(255,90,100,.22)", snow: null,
    far: "#150d1c", block: "#0f0a15", edge: "#1a1124", fence: "#08060c", pole: "#07050b",
    windows: ["rgba(255,65,75,.68)", "rgba(255,205,145,.52)"], lit: 0.32, lamp: 0.55,
    ground: ["#1a1220", "#06040a"],
  },
  dawn: {
    light: 0.45, stars: 0.25,
    sky: ["#2a2352", "#9a4f78", "#ffb283"],
    body: { x: 0.72, y: 236, r: 34, color: "#ffd9a0", glow: "255,190,120" },
    hills: ["#6b4a78", "#3a2849"], ridge: "rgba(255,205,170,.45)", snow: "rgba(255,214,200,.55)",
    far: "#4a3358", block: "#2f213f", edge: "#46315a", fence: "#1c1428", pole: "#191122",
    windows: ["rgba(255,190,130,.6)", "rgba(255,225,190,.45)"], lit: 0.2, lamp: 0.25,
    ground: ["#33263d", "#150e1b"],
  },
  day: {
    light: 1, stars: 0,
    sky: ["#2f7fc4", "#7dbce6", "#f0e2c6"],
    body: { x: 0.78, y: 84, r: 28, color: "#fff3c9", glow: "255,240,190" },
    hills: ["#8aa0bd", "#5d7593"], ridge: "rgba(255,255,255,.55)", snow: "rgba(255,255,255,.85)",
    far: "#7f8fa9", block: "#53617c", edge: "#6b7a97", fence: "#2d3648", pole: "#2a3242",
    windows: ["rgba(214,236,255,.6)", "rgba(33,44,64,.45)"], lit: 0.6, lamp: 0,
    ground: ["#474c5a", "#23262f"],
  },
  sunset: {
    light: 0.5, stars: 0.15,
    sky: ["#2b1a4a", "#c23b57", "#ff9d47"],
    body: { x: 0.7, y: 226, r: 40, color: "#ffcf5e", glow: "255,150,70" },
    hills: ["#5e2a4c", "#331a33"], ridge: "rgba(255,170,110,.5)", snow: "rgba(255,170,140,.45)",
    far: "#40203c", block: "#2a1730", edge: "#4a2744", fence: "#190d1c", pole: "#170b1a",
    windows: ["rgba(255,170,90,.75)", "rgba(255,220,150,.6)"], lit: 0.3, lamp: 0.4,
    ground: ["#35202f", "#140b14"],
  },
};

// Какая сцена сейчас и насколько проступила следующая (0..1).
export function sceneAt(time) {
  const i = Math.floor(time / SCENE_TIME);
  const k = Math.max(0, (time - i * SCENE_TIME - (SCENE_TIME - SCENE_FADE)) / SCENE_FADE);
  return { a: SCENES[i % SCENES.length], b: SCENES[(i + 1) % SCENES.length], k };
}

function tile(draw) {
  const c = document.createElement("canvas");
  c.width = TILE_W;
  c.height = WORLD_H;
  draw(c.getContext("2d"));
  return c;
}

const hillHeight = (x) => {
  const a = (2 * Math.PI * x) / TILE_W;
  return 70 * Math.sin(a * 2 + 0.7) + 44 * Math.sin(a * 5 + 2) + 20 * Math.sin(a * 11 + 4) + 90;
};

function hills(th) {
  return tile((g) => {
    const base = GROUND_Y - 110;
    const ridge = () => {
      for (let x = 0; x <= TILE_W; x += 8) g.lineTo(x, base - hillHeight(x));
    };
    const grad = g.createLinearGradient(0, base - 160, 0, GROUND_Y);
    grad.addColorStop(0, th.hills[0]);
    grad.addColorStop(1, th.hills[1]);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, GROUND_Y);
    ridge();
    g.lineTo(TILE_W, GROUND_Y);
    g.fill();
    if (th.snow) {
      // снег только на вершинах: ниже линии он растворяется
      const snow = g.createLinearGradient(0, base - 215, 0, base - 125);
      snow.addColorStop(0, th.snow);
      snow.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = snow;
      g.beginPath();
      g.moveTo(0, GROUND_Y);
      ridge();
      g.lineTo(TILE_W, GROUND_Y);
      g.fill();
    }
    g.strokeStyle = th.ridge;
    g.lineWidth = 1.5;
    g.beginPath();
    ridge();
    g.stroke();
  });
}

function farCity(th, rng) {
  return tile((g) => {
    let x = 0;
    while (x < TILE_W) {
      const w = rng.range(38, 78);
      const h = rng.range(50, 150);
      g.fillStyle = th.far;
      g.fillRect(x, GROUND_Y - h, w, h);
      for (let wy = GROUND_Y - h + 8; wy < GROUND_Y - 8; wy += 12) {
        for (let wx = x + 6; wx < x + w - 6; wx += 10) {
          // оба числа берём всегда: тогда дома во всех сценах одинаковые
          const on = rng.next();
          const color = rng.next();
          if (on < th.lit * 0.9) {
            g.fillStyle = th.windows[color < 0.3 ? 0 : 1];
            g.fillRect(wx, wy, 4, 5);
          }
        }
      }
      x += w + rng.range(2, 10);
    }
  });
}

// Крупные дома без вывесок и надписей: только окна.
function blocks(th, rng) {
  const items = [
    { x: 20, w: 110, h: 210 },
    { x: 220, w: 150, h: 170 },
    { x: 470, w: 100, h: 240 },
    { x: 650, w: 170, h: 190 },
  ];
  return tile((g) => {
    for (const b of items) {
      g.fillStyle = th.block;
      g.fillRect(b.x, GROUND_Y - b.h, b.w, b.h);
      g.fillStyle = th.edge;
      g.fillRect(b.x, GROUND_Y - b.h, 5, b.h);
      for (let wy = GROUND_Y - b.h + 14; wy < GROUND_Y - 20; wy += 18) {
        for (let wx = b.x + 14; wx < b.x + b.w - 12; wx += 16) {
          const on = rng.next();
          const color = rng.next();
          if (on < th.lit * 1.1) {
            g.fillStyle = th.windows[color < 0.4 ? 0 : 1];
            g.fillRect(wx, wy, 6, 8);
          }
        }
      }
    }
  });
}

function street(th) {
  return tile((g) => {
    // фонарные столбы с тёплым светом
    for (let x = 120; x < TILE_W; x += 320) {
      g.fillStyle = th.pole;
      g.fillRect(x, GROUND_Y - 150, 5, 150);
      g.fillRect(x - 18, GROUND_Y - 152, 40, 5);
      if (!th.lamp) continue;
      const glow = g.createRadialGradient(x - 14, GROUND_Y - 140, 2, x - 14, GROUND_Y - 140, 70);
      glow.addColorStop(0, `rgba(255,140,90,${th.lamp})`);
      glow.addColorStop(1, "rgba(255,140,90,0)");
      g.fillStyle = glow;
      g.fillRect(x - 90, GROUND_Y - 210, 160, 160);
    }
    // красные неоновые полосы на заборе
    g.fillStyle = th.fence;
    g.fillRect(0, GROUND_Y - 34, TILE_W, 34);
    g.fillStyle = "rgba(255,43,58,.9)";
    for (let x = 30; x < TILE_W; x += 200) g.fillRect(x, GROUND_Y - 20, 70, 3);
  });
}

const cache = new Map();

// Слои сцены от дальнего к ближнему; f — доля скорости мира.
export function sceneLayers(name) {
  if (!cache.has(name)) {
    const th = THEMES[name];
    cache.set(name, [
      { f: 0.03, img: hills(th) },
      { f: 0.1, img: farCity(th, createRng(77)) },
      { f: 0.24, img: blocks(th, createRng(91)) },
      { f: 0.5, img: street(th) },
    ]);
  }
  return cache.get(name);
}
