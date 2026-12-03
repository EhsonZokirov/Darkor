import { useCallback, useState } from "react";
import CropperModal from "../components/PhotoCropper";

// Пропорции кадра = пропорции карточки, где фото будет показано.
export const CROP_RATIO = {
  blogger: 4 / 4.1,
  wide: 4 / 3.2, // видеографы, AI, актёры
  smm: 4 / 3.4,
  poster: 4 / 5, // афиша мероприятий
};

// Хук: crop.open(file) — открыть кадрирование, crop.node — вставить в разметку формы.
export function usePhotoCrop(ratio, onDone) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const close = useCallback(() => setFile(null), []);

  // Правка уже сохранённого (или только что выбранного) фото: скачиваем его и открываем в кадрировании.
  const edit = useCallback(async (src) => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error("load");
      const blob = await res.blob();
      if (!blob.type.startsWith("image/")) throw new Error("type");
      setFile(new File([blob], "photo", { type: blob.type }));
    } catch {
      setError("Не удалось открыть фото для правки. Выберите файл заново.");
    } finally {
      setLoading(false);
    }
  }, []);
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
  return { open: setFile, edit, error, loading, node };
}
