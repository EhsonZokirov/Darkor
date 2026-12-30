import { useEffect, useRef } from "react";
import { drawCharacter } from "../drawer";
import { drawSprite } from "../sprites";

// Рисуем в координатах 220×170, а холст вдвое плотнее, чтобы на большом экране не было мыла.
const W = 220;
const H = 170;
const DENSITY = 2;

// Живое превью выбранного блогера: бежит на месте, по нажатию прыгает.
function RunnerPreview({ face, skin, sprite }) {
  const ref = useRef(null);
  const jump = useRef(0);

  useEffect(() => {
    const c = ref.current;
    const g = c.getContext("2d");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;
    let phase = 0;

    const frame = (ts) => {
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      phase += dt * (reduced ? 0 : 11);
      let lift = 0;
      if (jump.current > 0) {
        jump.current -= dt;
        lift = Math.sin((1 - Math.max(0, jump.current) / 0.55) * Math.PI) * 38;
      }
      g.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
      g.clearRect(0, 0, W, H);
      // свечение под ногами
      const glow = g.createRadialGradient(W / 2, H - 14, 4, W / 2, H - 14, 70);
      glow.addColorStop(0, "rgba(255,43,58,.55)");
      glow.addColorStop(1, "rgba(255,43,58,0)");
      g.fillStyle = glow;
      g.fillRect(0, H - 90, W, 90);
      if (sprite) {
        // готовый спрайт: стоит и «дышит», по нажатию прыгает
        const breathe = reduced ? 1 : 1 + Math.sin(ts / 380) * 0.012;
        const frame = lift > 1 ? 6 : 0;
        drawSprite(g, { sprite, frame, x: W / 2, y: H - 14 - lift, scale: 1.05 * breathe });
      } else {
        drawCharacter(g, { face, skin, x: W / 2, y: H - 14 - lift, phase, air: lift > 1, scale: 1.25 });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [face, skin, sprite]);

  return (
    <canvas
      ref={ref}
      className="runner-preview"
      width={W * DENSITY}
      height={H * DENSITY}
      onClick={() => (jump.current = 0.55)}
      aria-hidden="true"
    />
  );
}

export default RunnerPreview;
