import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { FiX, FiZoomIn, FiZoomOut } from "react-icons/fi";
import { useT } from "../i18n/lang";

const OUT_WIDTH = 1200; // ширина готового кадра, px
const MAX_ZOOM = 4;

// Пропорции кадра = пропорции карточки, где фото будет показано.
export const CROP_RATIO = {
  blogger: 4 / 4.1,
  wide: 4 / 3.2, // видеографы, AI, актёры
  smm: 4 / 3.4,
  poster: 4 / 5, // афиша мероприятий
};

function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

function CropperModal({ file, ratio, onCancel, onDone }) {
  const t = useT();
  const [url] = useState(() => URL.createObjectURL(file));
  const [nat, setNat] = useState(null); // натуральный размер картинки
  const [frameW, setFrameW] = useState(() => Math.min(340, Math.max(220, window.innerWidth - 80)));
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // смещение центра картинки от центра рамки
  const [busy, setBusy] = useState(false);
  const imgRef = useRef(null);
  const pointers = useRef(new Map());
  const pinch = useRef(0);

  const frameH = frameW / ratio;
  // масштаб, при котором картинка ровно закрывает рамку
  const base = nat ? Math.max(frameW / nat.w, frameH / nat.h) : 1;
  const scale = base * zoom;

  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  useEffect(() => {
    const onResize = () => setFrameW(Math.min(340, Math.max(220, window.innerWidth - 80)));
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKey);
    };
  }, [onCancel]);

  const limit = useCallback(
    (p, z) => {
      if (!nat) return p;
      const s = Math.max(frameW / nat.w, frameH / nat.h) * z;
      const mx = Math.max(0, (nat.w * s - frameW) / 2);
      const my = Math.max(0, (nat.h * s - frameH) / 2);
      return { x: clamp(p.x, -mx, mx), y: clamp(p.y, -my, my) };
    },
    [nat, frameW, frameH],
  );

  function changeZoom(z) {
    const next = clamp(z, 1, MAX_ZOOM);
    setZoom(next);
    setPos((p) => limit(p, next));
  }

  function onPointerDown(e) {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
  }

  function onPointerMove(e) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current) changeZoom(zoom * (dist / pinch.current));
      pinch.current = dist;
      return;
    }
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    setPos((p) => limit({ x: p.x + dx, y: p.y + dy }, zoom));
  }

  function onPointerUp(e) {
    pointers.current.delete(e.pointerId);
    pinch.current = 0;
  }

  function onWheel(e) {
    changeZoom(zoom - e.deltaY * 0.002);
  }

  function apply() {
    const img = imgRef.current;
    if (!img || !nat || busy) return;
    setBusy(true);
    const outW = Math.min(OUT_WIDTH, Math.round(frameW * 3));
    const outH = Math.round(outW / ratio);
    const k = outW / frameW; // рамка -> холст
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    const dw = nat.w * scale * k;
    const dh = nat.h * scale * k;
    ctx.drawImage(img, outW / 2 + pos.x * k - dw / 2, outH / 2 + pos.y * k - dh / 2, dw, dh);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setBusy(false);
          return;
        }
        const name = (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg";
        onDone(new File([blob], name, { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9,
    );
  }

  return createPortal(
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={t("Кадрирование фото")} onClick={onCancel}>
      <div className="modal crop-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onCancel} aria-label={t("Закрыть")}>
          <FiX />
        </button>
        <h2>{t("Выберите кадр")}</h2>
        <p className="modal-sub">{t("Перетащите фото и приблизьте его — так оно будет выглядеть на карточке.")}</p>

        <div
          className="crop-frame"
          style={{ width: frameW, height: frameH }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
        >
          <img
            ref={imgRef}
            src={url}
            alt=""
            draggable={false}
            onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            style={
              nat
                ? {
                    width: nat.w * scale,
                    height: nat.h * scale,
                    transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`,
                  }
                : { visibility: "hidden" }
            }
          />
          <span className="crop-grid" aria-hidden="true" />
        </div>

        <div className="crop-zoom">
          <FiZoomOut aria-hidden="true" />
          <input
            id="crop-zoom"
            type="range"
            min="1"
            max={MAX_ZOOM}
            step="0.01"
            value={zoom}
            onChange={(e) => changeZoom(Number(e.target.value))}
            aria-label={t("Масштаб")}
          />
          <FiZoomIn aria-hidden="true" />
        </div>

        <div className="crop-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {t("Отмена")}
          </button>
          <button type="button" id="crop-apply" className="btn btn-primary" onClick={apply} disabled={!nat || busy}>
            {t("Готово")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Хук: crop.open(file) — открыть кадрирование, crop.node — вставить в разметку формы.
export function usePhotoCrop(ratio, onDone) {
  const [file, setFile] = useState(null);
  const close = useCallback(() => setFile(null), []);
  const node = file ? (
    <CropperModal
      file={file}
      ratio={ratio}
      onCancel={close}
      onDone={(cropped) => {
        setFile(null);
        onDone(cropped);
      }}
    />
  ) : null;
  return { open: setFile, node };
}
