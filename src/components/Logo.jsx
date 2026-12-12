import { useId, useState } from "react";
import { isNewYearSeason } from "../lib/season";

// Логотип DARKOR: фирменная буква D с косым разрезом и надпись,
// где «OR» подсвечено оранжевым.
function Logo({ size = 30 }) {
  const gradientId = useId();
  const [festive] = useState(() => isNewYearSeason());

  return (
    <span className="logo" role="img" aria-label="DARKOR">
      <span className="logo-mark-wrap">
      <svg
        className="logo-mark"
        width={Math.round((size * 35) / 34)}
        height={size}
        viewBox="4 3 35 34"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff2b3a" />
            <stop offset="1" stopColor="#ff9a3d" />
          </linearGradient>
        </defs>

        <path
          className="d-stem"
          fill={`url(#${gradientId})`}
          d="M6 6H17L10 34H6Z"
        />
        <path
          className="d-bowl"
          fill={`url(#${gradientId})`}
          d="M21 6H24C32 6 37 12 37 20S32 34 24 34H14L16.2 28H24C28.4 28 31.4 24.8 31.4 20S28.4 12 24 12H19.6Z"
        />
      </svg>
      {festive && (
        <svg className="santa-hat" viewBox="0 0 40 34" aria-hidden="true">
          <path d="M3 27C5 12 14 3 27 4C24 8 24 14 31 19C34 21 36 24 37 27Z" fill="#e11d2e" />
          <path d="M3 27C5 12 14 3 27 4C25 6 24 8 24 10C16 10 9 17 8 27Z" fill="#ff4a57" opacity=".55" />
          <rect x="1" y="24" width="38" height="9" rx="4.5" fill="#fff" />
          <circle cx="29" cy="5" r="4.6" fill="#fff" />
        </svg>
      )}
      </span>

      <span className="logo-text" aria-hidden="true">
        DARK<span>OR</span>
      </span>
    </span>
  );
}

export default Logo;
