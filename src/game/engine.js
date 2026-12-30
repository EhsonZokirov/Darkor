// Игровая логика без DOM и без React: физика, препятствия, бонусы, счёт.
// Отрисовка и звук только читают состояние и события отсюда.
import {
  WORLD_H,
  GROUND_Y,
  STEP,
  PHYSICS,
  SPEED,
  PLAYER,
  HIT_SHRINK,
  OBSTACLES,
  PICKUPS,
  DIST_PER_POINT,
  MAX_LEVEL,
  DRONE,
  TAXI,
  DUCK,
  POWERS,
} from "./constants";
import { createRng } from "./rng";

const PICKUP_KINDS = Object.keys(PICKUPS);

export function createEngine({ width = 360, seed = Date.now() } = {}) {
  const rng = createRng(seed);
  let width_ = width;
  let acc = 0;
  let uid = 1;

  const state = {
    time: 0, // игровое время, секунды (без пауз)
    dist: 0,
    speed: SPEED.start,
    level: 1,
    over: false,
    distScore: 0,
    bonusScore: 0,
    score: 0,
    counts: { like: 0, follower: 0, view: 0, diamond: 0 },
    pickedTotal: 0,
    player: { y: 0, vy: 0, jumps: 0, grounded: true, spin: 0, landed: 0, airStart: 0, duck: false },
    obstacles: [],
    pickups: [],
    powers: [], // щиты и магниты на дороге
    shield: false,
    magnetUntil: 0,
    safeUntil: 0, // до этого времени столкновения не считаются
    dronesSeen: 0,
    events: [], // очередь для звука и частиц; её забирает отрисовка
  };

  let nextObstacleIn = 700; // путь до следующего препятствия
  let nextPickupIn = 420;
  let buffer = 0;
  let duckHeld = false;
  let duckUntil = 0;
  let nextPowerAt = POWERS.first;
  let lastPower = null;
  let droneNext = false;

  const playerX = () => Math.max(70, Math.round(width_ * PLAYER.x));
  const emit = (type, extra) => state.events.push({ type, ...extra });

  function levelFor(time) {
    return Math.min(MAX_LEVEL, 1 + Math.floor(time / 10));
  }

  // Какое препятствие будет следующим, решаем заранее: перед дроном нужно чуть больше места.
  function planNext(usedW) {
    droneNext = state.level >= DRONE.level && !droneNext && rng.next() < DRONE.chance;
    const timeGap = rng.range(Math.max(0.78, 1.0 - state.level * 0.025), 1.55 - state.level * 0.03);
    nextObstacleIn = usedW + state.speed * (timeGap + (droneNext ? 0.25 : 0));
  }

  function spawnDrone() {
    const x = width_ + 60;
    state.obstacles.push({ id: uid++, kind: DRONE.kind, x, w: DRONE.w, h: DRONE.h, lift: DRONE.lift, hint: state.dronesSeen < 3 });
    state.dronesSeen += 1;
    // бонусы под дроном — награда за приседание
    if (rng.next() < 0.6) {
      const kind = rng.pick(["like", "follower", "view"]);
      for (let i = -1; i <= 1; i++) {
        state.pickups.push({ id: uid++, kind, x: x + DRONE.w / 2 + i * 38, lift: 24, taken: false });
      }
    }
    planNext(DRONE.w);
  }

  function spawnObstacle() {
    if (droneNext) {
      spawnDrone();
      return;
    }
    const def = state.level >= TAXI.level && rng.next() < TAXI.chance ? TAXI : rng.pick(OBSTACLES);
    const x = width_ + 60;
    state.obstacles.push({ id: uid++, kind: def.kind, x, w: def.w, h: def.h });
    let usedW = def.w;

    // С третьего уровня иногда ставим две вещи рядом: перепрыгнуть можно одним прыжком.
    if (state.level >= 3 && rng.next() < 0.28) {
      const second = rng.pick(OBSTACLES);
      if (second.w + def.w < 100) {
        state.obstacles.push({
          id: uid++,
          kind: second.kind,
          x: x + def.w + 14,
          w: second.w,
          h: second.h,
        });
        usedW += second.w + 14;
      }
    }

    // Дуга бонусов над препятствием — награда за прыжок.
    if (rng.next() < 0.7) {
      const kind = rng.next() < 0.15 ? "diamond" : rng.pick(["like", "like", "follower", "view"]);
      const cx = x + usedW / 2;
      for (let i = -1; i <= 1; i++) {
        state.pickups.push({
          id: uid++,
          kind,
          x: cx + i * 38,
          lift: 118 + (i === 0 ? 24 : 0),
          taken: false,
        });
      }
    }

    planNext(usedW);
  }

  const nearObstacle = (x) => state.obstacles.some((o) => o.x < x + 160 && o.x + o.w > x - 60);

  function spawnPower() {
    const x = width_ + 40;
    if (nearObstacle(x)) return; // попробуем на следующем шаге
    // чередуем; второй щит, пока цел первый, не нужен
    let kind = lastPower === "shield" ? "magnet" : "shield";
    if (!lastPower) kind = rng.pick(POWERS.kinds);
    if (kind === "shield" && state.shield) kind = "magnet";
    lastPower = kind;
    state.powers.push({ id: uid++, kind, x, lift: 96, taken: false });
    nextPowerAt = state.time + rng.range(...POWERS.every);
  }

  function spawnPickupRow() {
    const x = width_ + 40;
    if (nearObstacle(x)) {
      nextPickupIn = 120;
      return;
    }
    const roll = rng.next() * 100;
    let acc2 = 0;
    let kind = "like";
    for (const k of PICKUP_KINDS) {
      acc2 += PICKUPS[k].weight;
      if (roll <= acc2) {
        kind = k;
        break;
      }
    }
    const high = kind === "diamond" || rng.next() < 0.25;
    const lift = high ? 150 : 34;
    const n = kind === "diamond" ? 1 : 2 + Math.floor(rng.next() * 3);
    for (let i = 0; i < n; i++) {
      state.pickups.push({ id: uid++, kind, x: x + i * 40, lift, taken: false });
    }
    nextPickupIn = state.speed * rng.range(1.0, 1.9);
  }

  function collides(o) {
    const px = playerX();
    const pl = px - PLAYER.w / 2 + HIT_SHRINK;
    const pr = px + PLAYER.w / 2 - HIT_SHRINK;
    const pb = state.player.y; // высота ног над землёй
    const pt = state.player.y + (state.player.duck ? PLAYER.duckH : PLAYER.h) - HIT_SHRINK;
    const ol = o.x + HIT_SHRINK;
    const or = o.x + o.w - HIT_SHRINK;
    const lift = o.lift || 0;
    const ob = lift ? lift + HIT_SHRINK : 0; // низ препятствия: у дрона он над землёй
    const ot = lift + o.h - HIT_SHRINK;
    return pr > ol && pl < or && pb < ot && pt > ob;
  }

  function step(dt) {
    if (state.over) return;
    const p = state.player;

    state.time += dt;
    state.level = levelFor(state.time);
    state.speed = Math.min(SPEED.max, SPEED.start + SPEED.growth * state.time);
    const dx = state.speed * dt;
    state.dist += dx;

    // Физика прыжка
    if (!p.grounded) {
      p.vy -= PHYSICS.gravity * dt;
      p.y += p.vy * dt;
      p.spin = p.jumps >= 2 ? p.spin + dt * 14 : 0;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.grounded = true;
        p.jumps = 0;
        p.spin = 0;
        p.landed = state.time;
        emit("land");
        if (buffer > 0) {
          buffer = 0;
          jump();
        }
      }
    }
    if (buffer > 0) buffer -= dt;

    const wasDuck = p.duck;
    p.duck = p.grounded && (duckHeld || state.time < duckUntil);
    if (p.duck && !wasDuck) emit("duck");

    // Движение мира
    for (const o of state.obstacles) o.x -= dx;
    for (const b of state.pickups) b.x -= dx;
    for (const b of state.powers) b.x -= dx;
    state.obstacles = state.obstacles.filter((o) => o.x + o.w > -80);
    state.pickups = state.pickups.filter((b) => !b.taken && b.x > -60);

    state.powers = state.powers.filter((b) => !b.taken && b.x > -60);

    nextObstacleIn -= dx;
    if (nextObstacleIn <= 0) spawnObstacle();
    nextPickupIn -= dx;
    if (nextPickupIn <= 0) spawnPickupRow();
    if (state.time >= nextPowerAt) spawnPower();

    // Бонусы
    const px = playerX();
    const cy = p.y + PLAYER.h / 2;
    const reach = (b) => Math.abs(b.x - px) < PLAYER.w / 2 + 22 && Math.abs(b.lift - cy) < PLAYER.h / 2 + 22;

    for (const b of state.powers) {
      if (!reach(b)) continue;
      b.taken = true;
      if (b.kind === "shield") state.shield = true;
      else state.magnetUntil = state.time + POWERS.magnetTime;
      emit("power", { kind: b.kind, x: b.x, lift: b.lift });
    }

    // Магнит подтягивает бонусы к игроку
    if (state.time < state.magnetUntil) {
      for (const b of state.pickups) {
        const ddx = px - b.x;
        const ddy = cy - b.lift;
        const d = Math.hypot(ddx, ddy);
        if (d < 1 || d > POWERS.magnetRadius) continue;
        const move = Math.min(d, (state.speed + 260) * dt);
        b.x += (ddx / d) * move;
        b.lift += (ddy / d) * move;
      }
    }

    for (const b of state.pickups) {
      if (b.taken) continue;
      if (reach(b)) {
        b.taken = true;
        state.counts[b.kind] += 1;
        state.pickedTotal += 1;
        state.bonusScore += PICKUPS[b.kind].value;
        emit("pickup", { kind: b.kind, x: b.x, lift: b.lift });
      }
    }

    // Очки
    state.distScore = Math.floor(state.dist / DIST_PER_POINT);
    state.score = state.distScore + state.bonusScore;

    // Столкновения
    if (state.time < state.safeUntil) return;
    for (const o of state.obstacles) {
      if (collides(o)) {
        if (state.shield) {
          // щит разбивает препятствие и исчезает
          state.shield = false;
          state.safeUntil = state.time + POWERS.safeTime;
          state.obstacles = state.obstacles.filter((other) => other !== o);
          emit("shieldBreak", { x: o.x + o.w / 2, lift: (o.lift || 0) + o.h / 2 });
          return;
        }
        state.over = true;
        emit("crash", { x: px, y: p.y });
        return;
      }
    }
  }

  function jump() {
    if (state.over) return false;
    const p = state.player;
    if (p.jumps >= 2) {
      buffer = PHYSICS.jumpBuffer;
      return false;
    }
    // прыжок важнее приседания; удерживаемая кнопка снова сработает после приземления
    p.duck = false;
    duckUntil = 0;
    if (p.jumps === 0) p.airStart = state.time;
    p.vy = p.jumps === 0 ? PHYSICS.jump : PHYSICS.doubleJump;
    p.jumps += 1;
    p.grounded = false;
    emit(p.jumps === 1 ? "jump" : "double");
    return true;
  }

  function duck(on) {
    duckHeld = Boolean(on);
    if (!on || state.over) return;
    const p = state.player;
    duckUntil = state.time + DUCK.hold;
    if (!p.grounded) {
      p.vy = Math.min(p.vy, -DUCK.fall);
      buffer = 0;
    }
  }

  // Прокручивает физику фиксированными шагами; возвращает, сколько шагов сделано.
  function update(frameDt) {
    acc += Math.min(frameDt, 0.1);
    let steps = 0;
    while (acc >= STEP && steps < 6 && !state.over) {
      step(STEP);
      acc -= STEP;
      steps++;
    }
    if (state.over) acc = 0;
    return steps;
  }

  return {
    state,
    jump,
    duck,
    step,
    update,
    playerX,
    setWidth(w) {
      width_ = w;
    },
    drainEvents() {
      const list = state.events;
      state.events = [];
      return list;
    },
    summary() {
      return {
        score: state.score,
        distScore: state.distScore,
        bonusScore: state.bonusScore,
        coins: state.pickedTotal,
        counts: { ...state.counts },
        duration: state.time,
        level: state.level,
      };
    },
    GROUND_Y,
    WORLD_H,
  };
}
