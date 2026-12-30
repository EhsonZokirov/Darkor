// Рисует мир: многослойный параллакс Душанбе (scenery.js), землю, препятствия, бонусы, персонажа.
import { WORLD_H, GROUND_Y, PLAYER, POWERS } from "./constants";
import { drawCharacter } from "./drawer";
import { drawSprite, pickFrame } from "./sprites";
import { createRng } from "./rng";
import { TILE_W, THEMES, sceneAt, sceneLayers } from "./scenery";

const MIN_W = 400; // уже мир делать нельзя: игроку нужно время на реакцию
const RED = "#ff2b3a";
const ORANGE = "#ff7a3d";
const POWER_COLORS = { shield: "#59d0ff", magnet: "#ffd166" };

export function createRenderer(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas.getContext("2d");
  let W = 360;
  let dpr = 1;
  const stars = [];
  const particles = [];
  let shake = 0;
  let face = null;
  let skin = null;
  let sprite = null;
  let lastNow = 0;
  let scale = 1;
  let visibleH = WORLD_H;
  let offY = 0;

  const rng = createRng(5);
  for (let i = 0; i < 70; i++) {
    stars.push({ x: rng.next(), y: rng.next() * (GROUND_Y - 200), s: rng.range(0.6, 1.8), p: rng.next() * 6 });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    // на больших экранах ограничиваем число пикселей, чтобы игра оставалась плавной
    dpr = Math.min(2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(3.2e6 / (w * h))));
    W = Math.max(MIN_W, Math.min(900, Math.round((WORLD_H * w) / h)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    // Масштаб одинаковый по X и Y. Если экран высокий (телефон), сверху остаётся лишнее небо.
    scale = canvas.width / W;
    visibleH = canvas.height / scale;
    offY = Math.max(0, visibleH - WORLD_H);
    return W;
  }

  function burst(x, y, color, n = 10, power = 160) {
    const count = reducedMotion ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = power * (0.4 + Math.random() * 0.8);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.5, max: 0.5, color, size: 2 + Math.random() * 3 });
    }
  }

  function handleEvents(events, px) {
    for (const e of events) {
      if (e.type === "pickup") {
        const colors = { like: RED, follower: ORANGE, view: "#fff", diamond: "#ff6a78" };
        burst(e.x, GROUND_Y - e.lift, colors[e.kind], e.kind === "diamond" ? 18 : 9);
      } else if (e.type === "land") {
        burst(px, GROUND_Y, "rgba(255,255,255,.5)", 6, 90);
      } else if (e.type === "jump" || e.type === "double") {
        burst(px, GROUND_Y - 4, e.type === "double" ? ORANGE : "rgba(255,255,255,.5)", 5, 80);
      } else if (e.type === "power") {
        burst(e.x, GROUND_Y - e.lift, POWER_COLORS[e.kind], 20, 200);
      } else if (e.type === "shieldBreak") {
        burst(e.x, GROUND_Y - e.lift, POWER_COLORS.shield, 26, 260);
        if (!reducedMotion) shake = 0.2;
      } else if (e.type === "crash") {
        burst(e.x, GROUND_Y - e.y - 40, RED, 30, 260);
        if (!reducedMotion) shake = 0.35;
      }
    }
  }

  function drawLayer(img, factor, dist) {
    const off = -((dist * factor) % TILE_W);
    for (let x = off; x < W; x += TILE_W) ctx.drawImage(img, x, 0);
  }

  // Рисует одно и то же для текущей сцены и поверх — для следующей, пока она проступает.
  function eachScene(scene, paint) {
    paint(scene.a);
    if (scene.k > 0) {
      ctx.globalAlpha = scene.k;
      paint(scene.b);
      ctx.globalAlpha = 1;
    }
  }

  const mix = (scene, key) => THEMES[scene.a][key] * (1 - scene.k) + THEMES[scene.b][key] * scene.k;

  function drawSky(name) {
    const th = THEMES[name];
    const sky = ctx.createLinearGradient(0, -offY, 0, GROUND_Y);
    sky.addColorStop(0, th.sky[0]);
    sky.addColorStop(0.6, th.sky[1]);
    sky.addColorStop(1, th.sky[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, -offY - 2, W, WORLD_H + offY + 4);
  }

  // луна или солнце
  function drawBody(name) {
    const { x, y, r, color, glow } = THEMES[name].body;
    const mx = W * x;
    const halo = ctx.createRadialGradient(mx, y, 8, mx, y, 120);
    halo.addColorStop(0, `rgba(${glow},.55)`);
    halo.addColorStop(1, `rgba(${glow},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(mx - 130, y - 130, 260, 260);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mx, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBackground(dist, now, scene) {
    eachScene(scene, drawSky);

    const starry = mix(scene, "stars");
    if (starry > 0.02) {
      for (const s of stars) {
        const tw = reducedMotion ? 0.7 : 0.5 + 0.5 * Math.sin(now * 2 + s.p);
        ctx.fillStyle = `rgba(255,255,255,${(0.25 + tw * 0.5) * starry})`;
        ctx.fillRect(s.x * W, -offY + s.y * ((GROUND_Y - 200 + offY) / (GROUND_Y - 200)), s.s, s.s);
      }
    }
    if (scene.k > 0) ctx.globalAlpha = 1 - scene.k;
    drawBody(scene.a);
    if (scene.k > 0) {
      ctx.globalAlpha = scene.k;
      drawBody(scene.b);
    }
    ctx.globalAlpha = 1;

    const from = sceneLayers(scene.a);
    const to = sceneLayers(scene.b); // готовим заранее, чтобы в момент перехода не было рывка
    from.forEach((layer, i) => {
      drawLayer(layer.img, layer.f, dist);
      if (scene.k > 0) {
        ctx.globalAlpha = scene.k;
        drawLayer(to[i].img, layer.f, dist);
        ctx.globalAlpha = 1;
      }
    });
  }

  function drawGround(dist, scene) {
    eachScene(scene, (name) => {
      const g = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_H);
      g.addColorStop(0, THEMES[name].ground[0]);
      g.addColorStop(1, THEMES[name].ground[1]);
      ctx.fillStyle = g;
      ctx.fillRect(0, GROUND_Y, W, WORLD_H - GROUND_Y);
    });
    ctx.fillStyle = RED;
    ctx.fillRect(0, GROUND_Y, W, 3);
    ctx.fillStyle = "rgba(255,43,58,.18)";
    ctx.fillRect(0, GROUND_Y + 3, W, 10);
    // разметка дороги
    ctx.fillStyle = "rgba(255,255,255,.28)";
    const gap = 120;
    const off = -(dist % gap);
    for (let x = off; x < W; x += gap) ctx.fillRect(x, GROUND_Y + 46, 56, 4);
  }

  // Дрон с посылкой: низ посылки — нижняя граница препятствия.
  function drawDrone(o, now) {
    const w = o.w;
    const sway = reducedMotion ? 0 : Math.sin(now * 4 + o.id) * 2;
    const top = -(o.lift + o.h);
    const boxTop = -(o.lift + 46);
    ctx.save();
    ctx.translate(o.x, GROUND_Y);
    ctx.lineCap = "round";
    // стропы
    ctx.strokeStyle = "rgba(255,255,255,.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 10 + sway, top + 24);
    ctx.lineTo(5, boxTop);
    ctx.moveTo(w / 2 + 10 + sway, top + 24);
    ctx.lineTo(w - 5, boxTop);
    ctx.stroke();
    // посылка
    ctx.shadowColor = RED;
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#c98b4b";
    ctx.strokeStyle = "#ff5a5f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(1, boxTop, w - 2, 46, 4);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#e9c188";
    ctx.fillRect(w / 2 - 5, boxTop + 1, 10, 44);
    ctx.fillStyle = "#7d4f22";
    ctx.fillRect(7, boxTop + 32, 9, 7);
    // корпус и винты
    ctx.translate(sway, 0);
    ctx.fillStyle = "#e8ecf4";
    ctx.strokeStyle = "#1a1f2c";
    ctx.beginPath();
    ctx.roundRect(w / 2 - 14, top + 10, 28, 15, 7);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#39425a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-2, top + 12);
    ctx.lineTo(w + 2, top + 12);
    ctx.stroke();
    const blade = reducedMotion ? 15 : 6 + 10 * Math.abs(Math.sin(now * 38));
    ctx.fillStyle = "rgba(235,240,250,.8)";
    for (const cx of [-2, w + 2]) {
      ctx.beginPath();
      ctx.ellipse(cx, top + 5, blade, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(w / 2, top + 18, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(-sway, 0);
    // первые дроны подсказывают, что делать
    if (o.hint) {
      const dip = reducedMotion ? 0 : Math.abs(Math.sin(now * 6)) * 5;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 5;
      ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(0,0,0,.8)";
      ctx.shadowBlur = 6;
      for (const y of [-o.lift + 12, -o.lift + 25]) {
        ctx.beginPath();
        ctx.moveTo(w / 2 - 11, y + dip);
        ctx.lineTo(w / 2, y + 10 + dip);
        ctx.lineTo(w / 2 + 11, y + dip);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Жёлтое такси, стоит на обочине носом к игроку.
  function drawTaxi(o) {
    const { w, h } = o;
    ctx.save();
    ctx.translate(o.x, GROUND_Y);
    ctx.lineJoin = "round";
    ctx.shadowColor = RED;
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#f5b91f";
    ctx.strokeStyle = "#ff5a5f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2, -10);
    ctx.lineTo(3, -25);
    ctx.quadraticCurveTo(14, -30, 28, -30);
    ctx.lineTo(40, -h + 7);
    ctx.lineTo(82, -h + 7);
    ctx.lineTo(96, -30);
    ctx.quadraticCurveTo(w - 3, -29, w - 2, -22);
    ctx.lineTo(w - 2, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    // стёкла
    ctx.fillStyle = "#22304a";
    ctx.beginPath();
    ctx.moveTo(33, -30);
    ctx.lineTo(43, -h + 11);
    ctx.lineTo(59, -h + 11);
    ctx.lineTo(59, -30);
    ctx.closePath();
    ctx.moveTo(63, -30);
    ctx.lineTo(63, -h + 11);
    ctx.lineTo(80, -h + 11);
    ctx.lineTo(90, -30);
    ctx.closePath();
    ctx.fill();
    // шашечки
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? "#fff" : "#15151b";
      ctx.fillRect(26 + i * 5, -22, 5, 4);
      ctx.fillStyle = i % 2 ? "#15151b" : "#fff";
      ctx.fillRect(26 + i * 5, -18, 5, 4);
    }
    // плафон, фары
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.roundRect(53, -h, 18, 7, 2);
    ctx.fill();
    ctx.fillStyle = "#fff6cf";
    ctx.fillRect(3, -23, 7, 6);
    ctx.fillStyle = RED;
    ctx.fillRect(w - 8, -23, 6, 6);
    // колёса
    for (const cx of [25, w - 25]) {
      ctx.fillStyle = "#0a0a10";
      ctx.beginPath();
      ctx.arc(cx, -9, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#aab2c2";
      ctx.beginPath();
      ctx.arc(cx, -9, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function shieldPath(r) {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.62, r * 0.85, -r * 0.62);
    ctx.quadraticCurveTo(r * 0.95, r * 0.45, 0, r);
    ctx.quadraticCurveTo(-r * 0.95, r * 0.45, -r * 0.85, -r * 0.62);
    ctx.quadraticCurveTo(-r * 0.55, -r * 0.62, 0, -r);
    ctx.closePath();
  }

  // Подкова магнита с центром в начале координат.
  function magnetIcon(r) {
    ctx.lineCap = "butt";
    ctx.lineWidth = r * 0.52;
    ctx.strokeStyle = RED;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, r * 0.5);
    ctx.lineTo(-r * 0.6, -r * 0.1);
    ctx.arc(0, -r * 0.1, r * 0.6, Math.PI, 0);
    ctx.lineTo(r * 0.6, r * 0.5);
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, r * 0.45);
    ctx.lineTo(-r * 0.6, r * 0.85);
    ctx.moveTo(r * 0.6, r * 0.45);
    ctx.lineTo(r * 0.6, r * 0.85);
    ctx.stroke();
  }

  // Щит или магнит на дороге: крупнее обычных бонусов и в кольце, чтобы не спутать.
  function drawPower(b, now) {
    const color = POWER_COLORS[b.kind];
    const pulse = reducedMotion ? 0 : Math.sin(now * 6) * 2;
    ctx.save();
    ctx.translate(b.x, GROUND_Y - b.lift);
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(10,6,18,.78)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 23 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (b.kind === "shield") {
      ctx.fillStyle = color;
      shieldPath(14);
      ctx.fill();
    } else magnetIcon(13);
    ctx.restore();
  }

  // Действующие усилители вокруг персонажа: пузырь щита и магнит с убывающим кольцом времени.
  function drawAura(state, px, now) {
    const feet = GROUND_Y - state.player.y;
    const tall = state.player.duck ? 60 : 104;
    if (state.shield) {
      ctx.save();
      ctx.strokeStyle = POWER_COLORS.shield;
      ctx.fillStyle = "rgba(89,208,255,.14)";
      ctx.shadowColor = POWER_COLORS.shield;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(px, feet - tall / 2, 46, tall / 2 + 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    const left = (state.magnetUntil || 0) - state.time;
    if (left > 0 && (left > 1.5 || reducedMotion || Math.sin(now * 20) > -0.3)) {
      ctx.save();
      ctx.translate(px, feet - tall - 34);
      ctx.fillStyle = "rgba(10,6,18,.78)";
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = POWER_COLORS.magnet;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * left) / POWERS.magnetTime);
      ctx.stroke();
      magnetIcon(9);
      ctx.restore();
    }
  }

  // Препятствия: мусорные баки, контейнеры и бочки.
  function drawObstacle(o, now) {
    if (o.kind === "drone") return drawDrone(o, now);
    if (o.kind === "taxi") return drawTaxi(o);
    ctx.save();
    ctx.translate(o.x, GROUND_Y);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = RED;
    ctx.shadowBlur = 8;
    const w = o.w;
    const h = o.h;

    const wheel = (cx) => {
      ctx.fillStyle = "#0a0a10";
      ctx.beginPath();
      ctx.arc(cx, -4, 5, 0, Math.PI * 2);
      ctx.fill();
    };

    if (o.kind === "barrel") {
      ctx.fillStyle = "#3a4a63";
      ctx.strokeStyle = "#ff5a5f";
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.quadraticCurveTo(-3, -h / 2, 3, -h + 6);
      ctx.lineTo(w - 3, -h + 6);
      ctx.quadraticCurveTo(w + 3, -h / 2, w - 3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      // обручи
      ctx.strokeStyle = "rgba(255,255,255,.4)";
      ctx.lineWidth = 2.5;
      for (const y of [-h * 0.25, -h * 0.55, -h * 0.85]) {
        ctx.beginPath();
        ctx.moveTo(1, y);
        ctx.lineTo(w - 1, y);
        ctx.stroke();
      }
      // крышка
      ctx.fillStyle = "#566884";
      ctx.beginPath();
      ctx.ellipse(w / 2, -h + 6, w / 2 - 3, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === "bin") {
      ctx.fillStyle = "#1f4a36";
      ctx.strokeStyle = "#ff5a5f";
      // корпус немного сужается книзу
      ctx.beginPath();
      ctx.moveTo(3, -h + 10);
      ctx.lineTo(w - 3, -h + 10);
      ctx.lineTo(w - 7, -8);
      ctx.lineTo(7, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      // крышка с ручкой
      ctx.fillStyle = "#2b6a4c";
      ctx.beginPath();
      ctx.roundRect(0, -h, w, 11, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.5)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 7, -h - 1);
      ctx.lineTo(w / 2 + 7, -h - 1);
      ctx.stroke();
      // рёбра
      ctx.strokeStyle = "rgba(0,0,0,.35)";
      ctx.lineWidth = 2;
      for (const x of [w * 0.3, w * 0.5, w * 0.7]) {
        ctx.beginPath();
        ctx.moveTo(x, -h + 16);
        ctx.lineTo(x + (x - w / 2) * -0.12, -14);
        ctx.stroke();
      }
      wheel(9);
      wheel(w - 9);
    } else {
      // большой контейнер
      ctx.fillStyle = "#24385a";
      ctx.strokeStyle = "#ff5a5f";
      ctx.beginPath();
      ctx.roundRect(0, -h + 8, w, h - 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      // скошенная крышка
      ctx.fillStyle = "#2f4a78";
      ctx.beginPath();
      ctx.moveTo(-2, -h + 10);
      ctx.lineTo(w + 2, -h + 10);
      ctx.lineTo(w - 4, -h);
      ctx.lineTo(4, -h);
      ctx.closePath();
      ctx.fill();
      // горизонтальные рёбра
      ctx.strokeStyle = "rgba(255,255,255,.22)";
      ctx.lineWidth = 2;
      for (const y of [-h * 0.62, -h * 0.34]) {
        ctx.beginPath();
        ctx.moveTo(3, y);
        ctx.lineTo(w - 3, y);
        ctx.stroke();
      }
      wheel(9);
      wheel(w - 9);
    }
    ctx.restore();
  }

  function drawPickup(b, now, light) {
    const bob = reducedMotion ? 0 : Math.sin(now * 5 + b.x * 0.05) * 3;
    const x = b.x;
    const y = GROUND_Y - b.lift + bob;
    ctx.save();
    ctx.translate(x, y);
    // на светлом небе бонусам нужна тёмная подложка
    if (light > 0.05) {
      ctx.fillStyle = `rgba(16,10,26,${0.6 * light})`;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
    }
    const color = { like: RED, follower: ORANGE, view: "#ffffff", diamond: "#ff6a78" }[b.kind];
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    if (b.kind === "like") {
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-18, -4, -10, -16, 0, -7);
      ctx.bezierCurveTo(10, -16, 18, -4, 0, 8);
      ctx.fill();
    } else if (b.kind === "follower") {
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-6, 2, 12, 5);
    } else if (b.kind === "view") {
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(13, -4);
      ctx.lineTo(0, 17);
      ctx.lineTo(-13, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(0, -13);
      ctx.lineTo(4, -6);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  // state — снимок движка (или похожий объект для превью)
  function draw(state, now, opts = {}) {
    // меню и отсчёт всегда ночные, дальше сцена зависит от времени забега
    const scene = sceneAt(opts.intro ? 0 : state.time);
    const dt = lastNow ? Math.min(0.05, now - lastNow) : 0.016;
    lastNow = now;
    const px = opts.playerX ?? Math.max(70, Math.round(W * PLAYER.x));

    if (opts.events) handleEvents(opts.events, px);

    // мир прижат к низу экрана; лишняя высота — небо сверху
    ctx.setTransform(scale, 0, 0, scale, 0, offY * scale);

    ctx.save();
    if (shake > 0) {
      shake -= dt;
      ctx.translate((Math.random() - 0.5) * 10 * shake * 3, (Math.random() - 0.5) * 10 * shake * 3);
    }

    drawBackground(state.dist, now, scene);
    drawGround(state.dist, scene);

    const light = mix(scene, "light");
    for (const b of state.pickups || []) drawPickup(b, now, light);
    for (const o of state.obstacles || []) drawObstacle(o, now);
    for (const b of state.powers || []) drawPower(b, now);

    // тень и персонаж
    const p = state.player;
    if (!opts.hidePlayer) {
      const shadowW = 24 - Math.min(14, p.y / 12);
      ctx.fillStyle = "rgba(0,0,0,.45)";
      ctx.beginPath();
      ctx.ellipse(px, GROUND_Y + 3, shadowW, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // после удара в щит персонаж мигает: в это время он неуязвим
    const blink = !state.over && state.time < (state.safeUntil || 0) && (reducedMotion || Math.sin(now * 30) > 0);
    if (blink) ctx.globalAlpha = 0.45;

    if (sprite && !opts.hidePlayer) {
      drawSprite(ctx, {
        sprite,
        frame: pickFrame(state),
        x: px,
        y: GROUND_Y - p.y,
        spin: p.spin,
        squash: p.duck ? 0.68 : 1,
        alpha: blink ? 0.45 : 1,
      });
    } else if (skin && !opts.hidePlayer) {
      drawCharacter(ctx, {
        face,
        skin,
        x: px,
        y: GROUND_Y - p.y,
        phase: state.dist / 22,
        air: !p.grounded,
        spin: p.spin,
        dead: state.over,
        squash: p.duck ? 0.6 : 1,
      });
    }
    ctx.globalAlpha = 1;
    if (!opts.hidePlayer && !state.over) drawAura(state, px, now);

    drawParticles(dt);

    // быстрые полосы на высокой скорости
    if (!reducedMotion && state.speed > 480 && !state.over) {
      ctx.strokeStyle = "rgba(255,255,255,.07)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const y = -offY + 40 + ((i * 67 + now * 300) % (GROUND_Y - 60 + offY));
        const x = (i * 211 + now * 900) % W;
        ctx.beginPath();
        ctx.moveTo(W - x, y);
        ctx.lineTo(W - x + 60, y);
        ctx.stroke();
      }
    }
    ctx.restore();

    // виньетка
    const vg = ctx.createRadialGradient(W / 2, WORLD_H / 2 - offY / 2, WORLD_H * 0.4, W / 2, WORLD_H / 2 - offY / 2, Math.max(W, visibleH) * 0.8);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, -offY, W, visibleH);

    // днём затемняем верх, чтобы белые цифры счёта читались
    if (light > 0.05) {
      const shade = ctx.createLinearGradient(0, -offY, 0, -offY + 110);
      shade.addColorStop(0, `rgba(10,6,18,${0.62 * light})`);
      shade.addColorStop(1, "rgba(10,6,18,0)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, -offY, W, 110);
    }
  }

  return {
    resize,
    draw,
    burst,
    get width() {
      return W;
    },
    setLook(nextFace, nextSkin, nextSprite = null) {
      face = nextFace;
      skin = nextSkin;
      sprite = nextSprite;
    },
  };
}
