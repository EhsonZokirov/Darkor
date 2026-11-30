import { useEffect, useRef } from "react";
import { FaStar, FaVideo, FaBullhorn } from "react-icons/fa";

const D_STEM = "M6 6H17L10 34H6Z";
const D_BOWL = "M21 6H24C32 6 37 12 37 20S32 34 24 34H14L16.2 28H24C28.4 28 31.4 24.8 31.4 20S28.4 12 24 12H19.6Z";

// 3D-знак DARKOR: слои буквы D на разной глубине, наклон следом за курсором,
// вокруг — три направления. Только декор (aria-hidden).
function HeroMark() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fine = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!fine || calm) return undefined;

    let frame = 0;
    const onMove = (event) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const x = event.clientX / window.innerWidth - 0.5;
        const y = event.clientY / window.innerHeight - 0.5;
        el.style.setProperty("--ry", `${x * 22}deg`);
        el.style.setProperty("--rx", `${-y * 18}deg`);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  const layers = [-60, -40, -20, 0, 20, 40];

  return (
    <div className="hero-mark" ref={ref} aria-hidden="true">
      <span className="hero-mark-glow" />
      <span className="hero-mark-ring hero-mark-ring-1" />
      <span className="hero-mark-ring hero-mark-ring-2" />

      <div className="hero-mark-stage">
        {layers.map((z, i) => (
          <svg
            key={z}
            className={`hero-mark-layer ${i === layers.length - 1 ? "front" : ""}`}
            style={{ "--z": `${z}px`, "--k": i }}
            viewBox="4 3 35 34"
          >
            <defs>
              <linearGradient id={`hm-g${i}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ff2b3a" />
                <stop offset="1" stopColor="#ff9a3d" />
              </linearGradient>
            </defs>
            <path fill={`url(#hm-g${i})`} d={D_STEM} />
            <path fill={`url(#hm-g${i})`} d={D_BOWL} />
          </svg>
        ))}
      </div>

      <span className="hero-chip hero-chip-1"><FaStar /> Bloggers</span>
      <span className="hero-chip hero-chip-2"><FaVideo /> Video</span>
      <span className="hero-chip hero-chip-3"><FaBullhorn /> SMM</span>
    </div>
  );
}

export default HeroMark;
