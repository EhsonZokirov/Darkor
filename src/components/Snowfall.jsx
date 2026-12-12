import { useEffect, useRef, useState } from "react";
import { FiWind } from "react-icons/fi";
import { useLocation } from "react-router-dom";
import { useT } from "../i18n/lang";
import { isNewYearSeason } from "../lib/season";

const STORAGE_KEY = "darkor-snow";

function readSaved() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

// Падающий снег на всём сайте (только в новогодний сезон). Не мешает кликам,
// выключается кнопкой и при настройке «уменьшить анимацию».
function Snowfall() {
  const t = useT();
  const { pathname } = useLocation();
  const canvasRef = useRef(null);
  const [season] = useState(() => isNewYearSeason());
  const [enabled, setEnabled] = useState(readSaved);
  const [calm] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

  const visible = season && !calm && enabled && pathname !== "/game";

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let flakes = [];
    let frame = 0;
    let last = 0;

    const make = (spread) => ({
      x: Math.random() * width,
      y: spread ? Math.random() * height : -10,
      r: 1.2 + Math.random() * 2.8,
      speed: 0.35 + Math.random() * 0.9,
      drift: Math.random() * Math.PI * 2,
      sway: 0.3 + Math.random() * 0.7,
      alpha: 0.45 + Math.random() * 0.45,
    });

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(120, Math.max(36, width / 11)));
      flakes = Array.from({ length: count }, () => make(true));
    }

    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (document.hidden) return;
      const dt = Math.min(2.5, (now - (last || now)) / 16.7);
      last = now;
      const light = document.documentElement.dataset.theme === "light";
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.speed * dt * (0.8 + f.r * 0.25);
        f.drift += 0.012 * dt;
        f.x += Math.sin(f.drift) * f.sway * dt;
        if (f.y > height + 10) Object.assign(f, make(false));
        if (f.x < -10) f.x = width + 10;
        if (f.x > width + 10) f.x = -10;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = light ? `rgba(120, 165, 215, ${f.alpha})` : `rgba(255, 255, 255, ${f.alpha})`;
        ctx.fill();
      }
    }

    resize();
    frame = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [visible]);

  function toggle() {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
    } catch {
      /* без хранилища просто не запоминаем выбор */
    }
  }

  if (!season || calm) return null;

  return (
    <>
      {visible && <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />}
      {pathname !== "/game" && (
        <button
          type="button"
          className={`snow-toggle${enabled ? " is-on" : ""}`}
          onClick={toggle}
          aria-pressed={enabled}
          aria-label={enabled ? t("Выключить снег") : t("Включить снег")}
          title={enabled ? t("Выключить снег") : t("Включить снег")}
        >
          <FiWind aria-hidden="true" />
        </button>
      )}
    </>
  );
}

export default Snowfall;
