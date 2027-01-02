import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { calmMotion, PULL, rollIntoCheck, throwDots } from "../lib/passwordFx";
import { useT } from "../i18n/lang";

const CORNER = 14;
const DEEP = 40; // прогиб перед броском
const SAG = { empty: 0, ok: 5, strong: 0 };

function sagFor(strength) {
  if (!strength) return 0;
  if (strength.level !== "weak") return SAG[strength.level];
  return strength.reason === "short" ? 8 + strength.missing : 15;
}

// Кривая нижней линии: pinch 0 — плавная дуга, 1 — острый угол.
function bottomCurve(width, height, sag, pinch) {
  const left = CORNER;
  const right = width - CORNER;
  const middle = width / 2;
  const inner = 0.35 + pinch * 0.6;
  return { left, right, c1: left + (middle - left) * inner, c2: right - (right - middle) * inner, y: height, dip: height + (sag * 4) / 3 };
}

function curveY(curve, x) {
  // x растёт вместе с t, поэтому t находим делением пополам
  let low = 0;
  let high = 1;
  for (let i = 0; i < 14; i += 1) {
    const t = (low + high) / 2;
    const u = 1 - t;
    if (u ** 3 * curve.left + 3 * u * u * t * curve.c1 + 3 * u * t * t * curve.c2 + t ** 3 * curve.right < x) low = t;
    else high = t;
  }
  return curve.y + 3 * low * (1 - low) * (curve.dip - curve.y);
}

// Поле пароля с упругой нижней линией. Через ref доступны:
//   reject()  — выбросить введённое из поля,
//   succeed() — свернуть линию в галочку посередине карточки.
// Обе функции возвращают промис и завершаются после анимации.
function PasswordField({ ref, id, label, value, onChange, strength, hint, error, autoComplete, placeholder, children }) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const [throwing, setThrowing] = useState(false);

  const box = useRef(null);
  const input = useRef(null);
  const shape = useRef(null);
  const glow = useRef(null);
  const line = useRef(null);
  const effect = useRef(null);
  const motion = useRef({ sag: 0, speed: 0, target: 0, pinch: 0, frame: 0, pulling: false });

  function draw() {
    if (!box.current) return; // страницу уже закрыли
    const { clientWidth: width, clientHeight: height } = box.current;
    const { sag, pinch } = motion.current;
    const curve = bottomCurve(width, height, sag, pinch);
    const bottom = `C${curve.c2} ${curve.dip} ${curve.c1} ${curve.dip} ${curve.left} ${height}`;
    const r = CORNER;
    const outline = `M${r} 0H${width - r}Q${width} 0 ${width} ${r}V${height - r}Q${width} ${height} ${width - r} ${height}${bottom}Q0 ${height} 0 ${height - r}V${r}Q0 0 ${r} 0Z`;
    shape.current.setAttribute("d", outline);
    glow.current.setAttribute("d", outline);
    line.current.setAttribute("d", `M${curve.right} ${height}${bottom}`);
    input.current.style.transform = `translateY(${Math.max(-2, Math.min(sag, 16)) * 0.35}px)`;
  }

  // Пружина: линия стремится к target и немного качается.
  function spring() {
    const state = motion.current;
    cancelAnimationFrame(state.frame);
    if (calmMotion()) {
      Object.assign(state, { sag: state.target, speed: 0, pinch: 0 });
      draw();
      return;
    }
    let last = performance.now();
    const tick = (now) => {
      if (!box.current) return;
      const step = Math.min(0.032, Math.max(0, now - last) / 1000) / 4;
      last = now;
      for (let i = 0; i < 4; i += 1) {
        state.speed += ((state.target - state.sag) * 420 - state.speed * 15) * step;
        state.sag += state.speed * step;
      }
      state.pinch *= 0.8;
      const resting = Math.abs(state.speed) < 2 && Math.abs(state.target - state.sag) < 0.1;
      if (resting) Object.assign(state, { sag: state.target, speed: 0, pinch: 0 });
      draw();
      if (!resting) state.frame = requestAnimationFrame(tick);
    };
    state.frame = requestAnimationFrame(tick);
  }

  // Где стоят точки пароля на экране.
  function measure() {
    const field = input.current;
    const rect = box.current.getBoundingClientRect();
    const style = getComputedStyle(field);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const step = ctx.measureText("•").width || 7;
    const left = rect.left + parseFloat(style.paddingLeft);
    const room = Math.floor((rect.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / step);
    const count = Math.max(1, Math.min(field.value.length, room, 18));
    const y = rect.top + rect.height / 2;
    return {
      rect,
      dots: Array.from({ length: count }, (_, index) => ({ x: left + step * (index + 0.5), y })),
      radius: Math.max(2.4, step * 0.3),
      color: getComputedStyle(box.current).color,
    };
  }

  useImperativeHandle(ref, () => ({
    async reject() {
      if (motion.current.pulling) return;
      if (!input.current.value || calmMotion()) {
        onChange("");
        input.current.focus();
        return;
      }
      const state = motion.current;
      const { rect, dots, radius, color } = measure();
      const from = state.sag;
      const curveAt = (t) => bottomCurve(rect.width, rect.height, from + (DEEP - from) * t, t);
      state.pulling = true;
      setThrowing(true);

      cancelAnimationFrame(state.frame);
      const start = performance.now();
      const pull = (now) => {
        if (!box.current) return;
        const t = Math.min(1, Math.max(0, now - start) / (PULL * 1000));
        state.sag = from + (DEEP - from) * t;
        state.pinch = t;
        draw();
        if (t < 1) state.frame = requestAnimationFrame(pull);
        else {
          state.target = 0;
          state.speed = -900;
          spring();
        }
      };
      state.frame = requestAnimationFrame(pull);

      effect.current = throwDots({
        dots,
        radius,
        color,
        centerX: rect.left + rect.width / 2,
        lineY: (x, t) => rect.top + curveY(curveAt(t), (x || rect.left + rect.width / 2) - rect.left),
      });
      // Поле освобождаем сразу после броска, не дожидаясь, пока точки упадут.
      await Promise.race([effect.current.done, new Promise((resolve) => setTimeout(resolve, PULL * 1000 + 60))]);
      state.pulling = false;
      if (!input.current) return;
      onChange("");
      setThrowing(false);
      input.current.focus();
    },

    async succeed() {
      const card = box.current?.closest(".auth-card");
      if (!card || calmMotion()) return;
      const { rect, dots, radius, color } = measure();
      const area = card.getBoundingClientRect();
      const middle = Math.min(Math.max(area.top + area.height / 2, 120), window.innerHeight - 80);
      effect.current = rollIntoCheck({
        dots,
        radius,
        color,
        lineColor: getComputedStyle(card).getPropertyValue("--ok"),
        line: { x: rect.left, y: rect.bottom, width: rect.width },
        target: { x: area.left + area.width / 2, y: middle },
      });
      await effect.current.done;
    },
  }));

  const sag = sagFor(strength);
  useLayoutEffect(() => {
    const state = motion.current;
    if (state.pulling) return;
    state.target = sag;
    if (value) state.speed += 55; // лёгкий толчок на каждую букву
    spring();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sag, value]);

  useEffect(() => {
    const observer = new ResizeObserver(draw);
    observer.observe(box.current);
    const state = motion.current;
    return () => {
      observer.disconnect();
      cancelAnimationFrame(state.frame);
      effect.current?.stop();
    };
  }, []);

  const level = error ? "weak" : (strength?.level ?? "empty");
  const note = error || hint;

  return (
    <div className="form-group password-group">
      <label htmlFor={id}>{label}</label>
      <div ref={box} className={`password-box is-${level}${throwing ? " is-throwing" : ""}`}>
        <svg aria-hidden="true">
          <path ref={glow} className="password-glow" />
          <path ref={shape} className="password-shape" />
          <path ref={line} className="password-line" />
        </svg>
        <input
          ref={input}
          id={id}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck="false"
          value={value}
          readOnly={throwing}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={note ? `${id}-note` : undefined}
        />
        <button type="button" className="password-eye" onClick={() => setShown(!shown)} aria-label={shown ? t("Скрыть пароль") : t("Показать пароль")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {!shown && <path d="m4 4 16 16" />}
          </svg>
        </button>
      </div>
      <div className="password-foot">
        {note && (
          <span id={`${id}-note`} key={error ? "error" : "hint"} className={`password-note is-${level}`} role={error ? "alert" : undefined}>
            {note}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}

export default PasswordField;
