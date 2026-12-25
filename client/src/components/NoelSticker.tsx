import { useThemeSeason } from '../context/ThemeSeasonContext';

function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

const TET_LABELS = [
  'Bao lì xì',
  'Đồng tiền vàng',
  'Đèn lồng đỏ',
  'Hoa mai vàng',
  'Bánh chưng',
] as const;

const NOEL_LABELS = [
  'Cây thông Noel',
  'Hộp quà Giáng Sinh',
  'Chuông vàng',
  'Bông tuyết',
  'Kẹo gậy',
] as const;

export function NoelSticker({ seed }: { seed: string }) {
  const { season } = useThemeSeason();
  if (season === 'none') {
    return null;
  }

  const hash = hashSeed(seed);
  const variant = hash % 5;
  const idPrefix = `st-${hash.toString(36)}`;

  if (season === 'tet') {
    return (
      <div
        aria-hidden="true"
        title={TET_LABELS[variant]}
        className="animate-badge-glow pointer-events-none absolute -top-2.5 -right-2.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/80 bg-gradient-to-br from-red-700 to-red-900 shadow-md select-none"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          {variant === 0 && (
            /* Bao lì xì đỏ */
            <>
              <defs>
                <linearGradient id={`${idPrefix}-env`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#b91c1c" />
                </linearGradient>
              </defs>
              <rect
                x="5"
                y="3"
                width="14"
                height="18"
                rx="2.2"
                fill={`url(#${idPrefix}-env)`}
                stroke="#fde047"
                strokeWidth="1.2"
              />
              <path
                d="M5.5 6.8C8.5 10.2 15.5 10.2 18.5 6.8"
                stroke="#fde047"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12.6" r="2.7" fill="#facc15" />
              <rect x="10.9" y="11.5" width="2.2" height="2.2" rx="0.3" fill="#b91c1c" />
            </>
          )}

          {variant === 1 && (
            /* Đồng tiền vàng cổ */
            <>
              <defs>
                <radialGradient id={`${idPrefix}-coin`} cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#fef9c3" />
                  <stop offset="55%" stopColor="#facc15" />
                  <stop offset="100%" stopColor="#b45309" />
                </radialGradient>
              </defs>
              <circle
                cx="12"
                cy="12"
                r="8.5"
                fill={`url(#${idPrefix}-coin)`}
                stroke="#fffbeb"
                strokeOpacity="0.65"
                strokeWidth="0.9"
              />
              <circle
                cx="12"
                cy="12"
                r="6.2"
                stroke="#92400e"
                strokeOpacity="0.45"
                strokeWidth="0.8"
              />
              <rect
                x="9.3"
                y="9.3"
                width="5.4"
                height="5.4"
                rx="0.6"
                fill="#7f1d1d"
                stroke="#fef08a"
                strokeWidth="0.9"
              />
            </>
          )}

          {variant === 2 && (
            /* Đèn lồng đỏ */
            <>
              <line x1="12" y1="2" x2="12" y2="4.5" stroke="#fde047" strokeWidth="1.3" />
              <rect x="8.8" y="4.2" width="6.4" height="2" rx="0.8" fill="#facc15" />
              <ellipse cx="12" cy="11.5" rx="6.2" ry="5.6" fill="#ef4444" stroke="#fde047" strokeWidth="0.9" />
              <ellipse cx="12" cy="11.5" rx="3" ry="5.4" stroke="#fde047" strokeOpacity="0.7" strokeWidth="0.8" />
              <rect x="8.8" y="16.8" width="6.4" height="2" rx="0.8" fill="#facc15" />
              <path
                d="M11 19l-.8 3M12 19v3.2M13 19l.8 3"
                stroke="#fde047"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </>
          )}

          {variant === 3 && (
            /* Hoa mai vàng 5 cánh */
            <>
              {[0, 72, 144, 216, 288].map((deg) => (
                <ellipse
                  key={deg}
                  cx="12"
                  cy="6.8"
                  rx="3.1"
                  ry="4.2"
                  transform={`rotate(${deg} 12 12)`}
                  fill="#facc15"
                  stroke="#fef9c3"
                  strokeOpacity="0.6"
                  strokeWidth="0.6"
                />
              ))}
              <circle cx="12" cy="12" r="2.5" fill="#b45309" />
              <circle cx="12" cy="12" r="1.2" fill="#ef4444" />
            </>
          )}

          {variant === 4 && (
            /* Bánh chưng xanh buộc lạt vàng */
            <>
              <rect
                x="4.5"
                y="4.5"
                width="15"
                height="15"
                rx="2.6"
                fill="#15803d"
                stroke="#4ade80"
                strokeWidth="0.9"
              />
              <path
                d="M4.5 9.8h15M4.5 14.2h15M9.8 4.5v15M14.2 4.5v15"
                stroke="#fde047"
                strokeWidth="1.1"
              />
              <rect x="9.8" y="9.8" width="4.4" height="4.4" fill="#166534" fillOpacity="0.45" />
            </>
          )}
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      title={NOEL_LABELS[variant]}
      className="animate-badge-glow pointer-events-none absolute -top-2.5 -right-2.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-sky-200/80 bg-gradient-to-br from-slate-800 to-sky-950 shadow-md select-none"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
        {variant === 0 && (
          /* Cây thông Noel */
          <>
            <rect x="10.4" y="17.6" width="3.2" height="3.8" rx="0.8" fill="#a16207" />
            <path d="M12 4.5 6.8 11.2h10.4L12 4.5Z" fill="#22c55e" />
            <path d="M12 8.2 5.4 14.8h13.2L12 8.2Z" fill="#16a34a" />
            <path d="M12 11.8 4.4 18.2h15.2L12 11.8Z" fill="#15803d" />
            <circle cx="12" cy="3.6" r="1.7" fill="#fde047" />
            <circle cx="9.6" cy="13.4" r="1" fill="#ef4444" />
            <circle cx="14.2" cy="15.8" r="1" fill="#fde047" />
            <circle cx="12" cy="10.6" r="0.9" fill="#bae6fd" />
          </>
        )}

        {variant === 1 && (
          /* Hộp quà đỏ nơ vàng */
          <>
            <rect x="5" y="9" width="14" height="11.2" rx="1.6" fill="#dc2626" />
            <rect x="4" y="6.8" width="16" height="3.6" rx="1" fill="#ef4444" />
            <rect x="10.6" y="6.8" width="2.8" height="13.4" fill="#fde047" />
            <rect x="5" y="13.4" width="14" height="2.4" fill="#fde047" />
            <path
              d="M12 6.8c-2.2-3-4.6-2-3.6 0s3.6 0 3.6 0Zm0 0c2.2-3 4.6-2 3.6 0s-3.6 0-3.6 0Z"
              fill="#fef08a"
            />
          </>
        )}

        {variant === 2 && (
          /* Chuông vàng */
          <>
            <path
              d="M12 4.5c-3.5 0-5.6 2.8-5.6 6.4v3.4L4.8 16.5h14.4l-1.6-2.2v-3.4c0-3.6-2.1-6.4-5.6-6.4Z"
              fill="#facc15"
              stroke="#fef9c3"
              strokeOpacity="0.6"
              strokeWidth="0.7"
            />
            <circle cx="12" cy="18.2" r="1.9" fill="#d97706" />
            <path d="M9.2 4.6c1.1-1.3 4.5-1.3 5.6 0" stroke="#22c55e" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="12" cy="4.2" r="1.3" fill="#ef4444" />
          </>
        )}

        {variant === 3 && (
          /* Bông tuyết */
          <>
            <path
              d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6 6 18"
              stroke="#e0f2fe"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M10 5.5 12 7l2-1.5M10 18.5 12 17l2 1.5M5.5 10 7 12l-1.5 2M18.5 10 17 12l1.5 2"
              stroke="#7dd3fc"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <circle cx="12" cy="12" r="2" fill="#38bdf8" />
          </>
        )}

        {variant === 4 && (
          /* Kẹo gậy đỏ trắng */
          <>
            <path
              d="M14.5 20V8.8a3.8 3.8 0 0 0-7.6 0v1"
              stroke="#f8fafc"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <path
              d="M14.5 20V8.8a3.8 3.8 0 0 0-7.6 0v1"
              stroke="#ef4444"
              strokeWidth="3.6"
              strokeDasharray="2.8 2.8"
              strokeLinecap="round"
            />
            <path d="M14.5 12.2 11 10v4.4l3.5-2.2Zm0 0 3.5-2.2v4.4l-3.5-2.2Z" fill="#ef4444" />
            <circle cx="14.5" cy="12.2" r="1.2" fill="#fde047" />
          </>
        )}
      </svg>
    </div>
  );
}
