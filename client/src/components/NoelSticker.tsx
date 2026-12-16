function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function NoelSticker({ seed }: { seed: string }) {
  const variant = hashSeed(seed) % 5;

  return (
    <div
      aria-hidden="true"
      style={{
        animation: `stickerFloat ${2.8 + (variant % 3) * 0.4}s ease-in-out ${
          (variant % 4) * -0.55
        }s infinite`,
      }}
      className="animate-festive-sticker pointer-events-none absolute -top-3.5 -right-2.5 z-20 h-11 w-11 drop-shadow-[0_4px_10px_rgba(0,0,0,0.22)] select-none"
    >
      {/* Đốm sao lấp lánh bên cạnh sticker */}
      <span
        style={{ animation: 'twinkle 1.8s ease-in-out infinite' }}
        className="animate-twinkle absolute -top-1 -left-1 h-2 w-2 rounded-full bg-yellow-300 shadow-[0_0_6px_rgba(253,224,71,0.95)]"
      />

      {variant === 0 && (
        /* Cây thông Noel lấp lánh */
        <svg viewBox="0 0 48 48" className="h-full w-full">
          <rect x="21" y="36" width="6" height="8" rx="1.5" fill="#92400e" />
          <path d="M24 6 10 22h28L24 6Z" fill="#15803d" />
          <path d="M24 14 8 30h32L24 14Z" fill="#16a34a" />
          <path d="M24 22 6 38h36L24 22Z" fill="#22c55e" />
          <path
            d="m24 2 1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4L18.2 6.2l4-.6L24 2Z"
            fill="#facc15"
            className="animate-twinkle"
          />
          <circle cx="19" cy="24" r="2.2" fill="#ef4444" />
          <circle cx="29" cy="28" r="2.2" fill="#fde047" />
          <circle cx="17" cy="34" r="2.2" fill="#38bdf8" />
          <circle cx="31" cy="34" r="2.2" fill="#f43f5e" />
        </svg>
      )}

      {variant === 1 && (
        /* Chuông vàng Noel */
        <svg viewBox="0 0 48 48" className="h-full w-full">
          <path
            d="M24 8c-7 0-11 5.5-11 13v7l-3 4h28l-3-4v-7c0-7.5-4-13-11-13Z"
            fill="#f59e0b"
          />
          <path
            d="M19 13c-2 2-3 5-3 9v5"
            stroke="#fef3c7"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="24" cy="35" r="3.5" fill="#b45309" />
          <path
            d="M18 8c2-3 10-3 12 0"
            stroke="#16a34a"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="21" cy="7" r="2.3" fill="#ef4444" />
          <circle cx="27" cy="7" r="2.3" fill="#ef4444" />
        </svg>
      )}

      {variant === 2 && (
        /* Người tuyết nhỏ */
        <svg viewBox="0 0 48 48" className="h-full w-full">
          <circle
            cx="24"
            cy="33"
            r="10"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="1.5"
          />
          <circle
            cx="24"
            cy="19"
            r="7.5"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="1.5"
          />
          <path d="M16 14h16l-2-6H18l-2 6Z" fill="#ef4444" />
          <rect x="14" y="13" width="20" height="3" rx="1.5" fill="#dc2626" />
          <circle cx="21.5" cy="18.5" r="1.3" fill="#1e293b" />
          <circle cx="26.5" cy="18.5" r="1.3" fill="#1e293b" />
          <path d="M24 20.5 30 22l-6 1.5v-3Z" fill="#f97316" />
          <rect x="18" y="25" width="12" height="3" rx="1.5" fill="#16a34a" />
          <circle cx="24" cy="32" r="1.4" fill="#1e293b" />
          <circle cx="24" cy="36" r="1.4" fill="#1e293b" />
        </svg>
      )}

      {variant === 3 && (
        /* Kẹo gậy & nơ đỏ */
        <svg viewBox="0 0 48 48" className="h-full w-full">
          <path
            d="M28 40V17a7 7 0 0 0-14 0v2"
            fill="none"
            stroke="#ffffff"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M28 40V17a7 7 0 0 0-14 0v2"
            fill="none"
            stroke="#ef4444"
            strokeWidth="7"
            strokeDasharray="5 5"
            strokeLinecap="round"
          />
          <circle cx="28" cy="24" r="3" fill="#dc2626" />
          <path d="M28 24 20 19v10l8-5Zm0 0 8-5v10l-8-5Z" fill="#ef4444" />
          <circle cx="28" cy="24" r="2.2" fill="#fde047" />
        </svg>
      )}

      {variant === 4 && (
        /* Hộp quà Noel */
        <svg viewBox="0 0 48 48" className="h-full w-full">
          <rect x="10" y="18" width="28" height="22" rx="3" fill="#ef4444" />
          <rect x="8" y="14" width="32" height="7" rx="2" fill="#dc2626" />
          <rect x="21.5" y="14" width="5" height="26" fill="#facc15" />
          <rect x="10" y="26" width="28" height="4.5" fill="#facc15" />
          <path
            d="M24 14c-4-6-10-4-8 0s8 0 8 0Zm0 0c4-6 10-4 8 0s-8 0-8 0Z"
            fill="#fde047"
          />
        </svg>
      )}
    </div>
  );
}
