import { useEffect, useRef, useState } from "react";

// Преломление у краёв стекла: карта смещения рассчитывается под размер элемента
// и подключается как SVG-фильтр. Фильтр в backdrop-filter умеет только Chromium,
// остальные браузеры показывают обычное размытие из glass.css.
const BEZEL = 20; // ширина изогнутой кромки, px
const STRENGTH = 56; // сила преломления

const canRefract = () => {
  const ua = navigator.userAgentData;
  return Boolean(ua && !ua.mobile && ua.brands.some((brand) => brand.brand === "Chromium"));
};

function buildMap(width, height, radius) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const image = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // расстояние до края скруглённого прямоугольника и направление от него внутрь
      const px = x + 0.5 - width / 2;
      const py = y + 0.5 - height / 2;
      const qx = Math.abs(px) - (width / 2 - radius);
      const qy = Math.abs(py) - (height / 2 - radius);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const corner = Math.hypot(ox, oy);
      const depth = radius - corner - Math.min(Math.max(qx, qy), 0);
      const bend = Math.max(0, 1 - Math.max(depth, 0) / BEZEL) ** 2;
      let nx = corner ? ox / corner : qx > qy ? 1 : 0;
      let ny = corner ? oy / corner : qx > qy ? 0 : 1;
      nx *= -Math.sign(px);
      ny *= -Math.sign(py);

      const i = (y * width + x) * 4;
      image.data[i] = 128 + nx * bend * 127;
      image.data[i + 1] = 128 + ny * bend * 127;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

function GlassLens() {
  const ref = useRef(null);
  const [lens, setLens] = useState(null);

  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host || !canRefract()) return;
    let timer;

    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const width = host.offsetWidth;
        const height = host.offsetHeight;
        if (!width || !height) return;
        const map = buildMap(width, height, height / 2);
        if (map) setLens({ width, height, map });
      }, 120);
    });
    observer.observe(host);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <span ref={ref} className={`glass-lens ${lens ? "is-refracting" : ""}`} aria-hidden="true">
      {lens && (
        <svg width="0" height="0">
          <filter
            id="glass-lens"
            x="0"
            y="0"
            width={lens.width}
            height={lens.height}
            filterUnits="userSpaceOnUse"
            primitiveUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage href={lens.map} x="0" y="0" width={lens.width} height={lens.height} result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={STRENGTH} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
    </span>
  );
}

export default GlassLens;
