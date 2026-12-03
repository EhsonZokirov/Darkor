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
