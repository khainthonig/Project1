const SNOWFLAKES = [
  { left: '3%', size: 15, duration: '11s', delay: '0s', type: 'crystal' },
  { left: '8%', size: 8, duration: '9.5s', delay: '-3s', type: 'dot' },
  { left: '13%', size: 18, duration: '14s', delay: '-4s', type: 'crystal' },
  { left: '18%', size: 9, duration: '10.5s', delay: '-1s', type: 'dot' },
  { left: '23%', size: 13, duration: '12s', delay: '-6s', type: 'crystal' },
  { left: '28%', size: 7, duration: '9s', delay: '-2s', type: 'dot' },
  { left: '33%', size: 16, duration: '15s', delay: '-7s', type: 'crystal' },
  { left: '38%', size: 10, duration: '11s', delay: '-5s', type: 'dot' },
  { left: '43%', size: 14, duration: '13s', delay: '-8s', type: 'crystal' },
  { left: '48%', size: 8, duration: '10s', delay: '-2.5s', type: 'dot' },
  { left: '53%', size: 19, duration: '16s', delay: '-9s', type: 'crystal' },
  { left: '58%', size: 9, duration: '11.5s', delay: '-4.5s', type: 'dot' },
  { left: '63%', size: 14, duration: '12.5s', delay: '-1.5s', type: 'crystal' },
  { left: '68%', size: 8, duration: '9.5s', delay: '-6.5s', type: 'dot' },
  { left: '73%', size: 17, duration: '14.5s', delay: '-3.5s', type: 'crystal' },
  { left: '78%', size: 10, duration: '10.5s', delay: '-7.5s', type: 'dot' },
  { left: '83%', size: 15, duration: '13.5s', delay: '-5.5s', type: 'crystal' },
  { left: '88%', size: 8, duration: '9s', delay: '-1s', type: 'dot' },
  { left: '92%', size: 16, duration: '14s', delay: '-8.5s', type: 'crystal' },
  { left: '96%', size: 11, duration: '11.5s', delay: '-4s', type: 'crystal' },
] as const;

const STRING_LIGHTS = [
  { left: '4%', y: 12, color: '#ef4444', glow: 'rgba(239,68,68,0.65)', delay: '0s' },
  { left: '11%', y: 17, color: '#facc15', glow: 'rgba(250,204,21,0.65)', delay: '0.4s' },
  { left: '18%', y: 13, color: '#22c55e', glow: 'rgba(34,197,94,0.65)', delay: '0.8s' },
  { left: '25%', y: 18, color: '#38bdf8', glow: 'rgba(56,189,248,0.65)', delay: '1.2s' },
  { left: '32%', y: 12, color: '#ef4444', glow: 'rgba(239,68,68,0.65)', delay: '0.2s' },
  { left: '39%', y: 17, color: '#facc15', glow: 'rgba(250,204,21,0.65)', delay: '0.6s' },
  { left: '46%', y: 13, color: '#22c55e', glow: 'rgba(34,197,94,0.65)', delay: '1.0s' },
  { left: '54%', y: 18, color: '#38bdf8', glow: 'rgba(56,189,248,0.65)', delay: '0.3s' },
  { left: '61%', y: 12, color: '#ef4444', glow: 'rgba(239,68,68,0.65)', delay: '0.9s' },
  { left: '68%', y: 17, color: '#facc15', glow: 'rgba(250,204,21,0.65)', delay: '1.3s' },
  { left: '75%', y: 13, color: '#22c55e', glow: 'rgba(34,197,94,0.65)', delay: '0.5s' },
  { left: '82%', y: 18, color: '#38bdf8', glow: 'rgba(56,189,248,0.65)', delay: '1.1s' },
  { left: '89%', y: 12, color: '#ef4444', glow: 'rgba(239,68,68,0.65)', delay: '0.7s' },
  { left: '96%', y: 17, color: '#facc15', glow: 'rgba(250,204,21,0.65)', delay: '0.1s' },
];

export function FestiveBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Nền gradient mùa đông Noel rõ nét cho Light & Dark mode */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-100/75 via-rose-50/35 to-amber-50/55 dark:from-[#071426] dark:via-[#0d1526] dark:to-[#1b1019]" />

      {/* Các quầng sáng bokeh Noel chuyển động nhẹ */}
      <div
        style={{ animation: 'auroraFloat 11s ease-in-out infinite' }}
        className="animate-aurora-float absolute -top-24 -left-24 h-96 w-96 rounded-full bg-sky-300/35 blur-3xl dark:bg-sky-600/20"
      />
      <div
        style={{ animation: 'auroraFloat 14s ease-in-out -4s infinite' }}
        className="animate-aurora-float absolute top-16 -right-24 h-96 w-96 rounded-full bg-rose-300/30 blur-3xl dark:bg-rose-600/18"
      />
      <div
        style={{ animation: 'auroraFloat 13s ease-in-out -7s infinite' }}
        className="animate-aurora-float absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-amber-200/35 blur-3xl dark:bg-amber-500/15"
      />

      {/* Dây đèn Noel nhấp nháy ngay dưới thanh Navbar */}
      <div className="absolute inset-x-0 top-[60px] h-8 overflow-hidden opacity-90">
        <svg
          viewBox="0 0 1200 32"
          preserveAspectRatio="none"
          className="h-6 w-full text-emerald-700/45 dark:text-emerald-400/35"
        >
          <path
            d="M0,4 Q150,22 300,6 T600,8 T900,6 T1200,8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
        {STRING_LIGHTS.map((bulb, idx) => (
          <span
            key={idx}
            style={{
              left: bulb.left,
              top: `${bulb.y}px`,
              backgroundColor: bulb.color,
              boxShadow: `0 0 10px 2px ${bulb.glow}`,
              animation: `twinkle ${2 + (idx % 3) * 0.45}s ease-in-out ${bulb.delay} infinite`,
            }}
            className="animate-twinkle absolute h-2.5 w-2.5 -translate-x-1/2 rounded-full"
          />
        ))}
      </div>

      {/* Bông tuyết & hạt tuyết rơi đa tầng */}
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            animation: `snowFall ${flake.duration} linear ${flake.delay} infinite`,
          }}
          className="animate-snow-fall absolute -top-8 text-sky-500/80 drop-shadow-[0_0_4px_rgba(255,255,255,0.8)] dark:text-sky-100/85"
        >
          {flake.type === 'dot' ? (
            <span className="block h-full w-full rounded-full bg-white/90 shadow-[0_0_8px_rgba(125,211,252,0.85)] dark:bg-sky-100/90" />
          ) : (
            <svg viewBox="0 0 24 24" fill="none" className="h-full w-full">
              <path
                d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12" r="2" fill="currentColor" />
            </svg>
          )}
        </span>
      ))}

      {/* Họa tiết thông Noel trang trí nhẹ ở 2 góc dưới */}
      <svg
        viewBox="0 0 160 120"
        className="absolute bottom-0 left-0 h-28 w-36 text-emerald-700/20 dark:text-emerald-500/15"
      >
        <path d="M0 120 L38 42 L76 120 Z" fill="currentColor" />
        <path d="M44 120 L84 58 L124 120 Z" fill="currentColor" />
      </svg>
      <svg
        viewBox="0 0 160 120"
        className="absolute right-0 bottom-0 h-28 w-36 text-emerald-700/20 dark:text-emerald-500/15"
      >
        <path d="M36 120 L76 56 L116 120 Z" fill="currentColor" />
        <path d="M84 120 L122 38 L160 120 Z" fill="currentColor" />
      </svg>
    </div>
  );
}
