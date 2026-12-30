// Все числа игры в одном месте. Мир измеряется в «условных пикселях»:
// высота всегда 480, ширина подстраивается под экран.

export const WORLD_H = 480;
export const GROUND_Y = Math.round(WORLD_H * 0.8); // линия земли (y сверху вниз)
export const STEP = 1 / 60; // фиксированный шаг физики, секунды

export const PHYSICS = {
  gravity: 2200,
  jump: 760,
  doubleJump: 680,
  jumpBuffer: 0.12, // нажатие чуть раньше приземления не пропадает
};

export const SPEED = {
  start: 280,
  max: 640,
  growth: 9, // +единиц скорости за секунду
};

// Хитбокс игрока (от ног вверх) и «щадящее» сжатие хитбоксов препятствий.
export const PLAYER = { w: 30, h: 74, duckH: 40, x: 0.2 };
export const HIT_SHRINK = 5;

export const OBSTACLES = [
  { kind: "bin", w: 38, h: 62 }, // мусорный бак
  { kind: "barrel", w: 36, h: 56 }, // бочка
  { kind: "dumpster", w: 58, h: 54 }, // большой контейнер
];

// Дрон с посылкой висит над дорогой: под ним нужно пригнуться (или перелететь двойным прыжком).
export const DRONE = { kind: "drone", w: 48, h: 96, lift: 58, level: 2, chance: 0.26 };
// Такси длиннее остальных препятствий, но ниже: хватает одного прыжка.
export const TAXI = { kind: "taxi", w: 112, h: 48, level: 3, chance: 0.16 };

// Приседание: короткое нажатие держит минимум hold секунд; в воздухе кнопка быстро опускает на землю.
export const DUCK = { hold: 0.45, fall: 1100 };

// Усилители очков не дают, поэтому серверная проверка счёта их не замечает.
export const POWERS = {
  kinds: ["shield", "magnet"],
  first: 9, // секунда, с которой они появляются
  every: [13, 20], // пауза между ними, секунды
  magnetTime: 7,
  magnetRadius: 210,
  safeTime: 1.1, // неуязвимость после удара в щит
};

// Время суток меняется по кругу.
export const SCENES = ["night", "dawn", "day", "sunset"];
export const SCENE_TIME = 20; // секунд на каждую сцену
export const SCENE_FADE = 4; // из них последние — плавный переход к следующей

// Бонусы: очки за подбор. Сумма ограничена и проверяется на сервере.
export const PICKUPS = {
  like: { value: 2, weight: 45 },
  follower: { value: 5, weight: 25 },
  view: { value: 4, weight: 22 },
  diamond: { value: 20, weight: 8 },
};

export const DIST_PER_POINT = 40; // 40 единиц пути = 1 очко
export const MAX_LEVEL = 10;
