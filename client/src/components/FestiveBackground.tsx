const SNOWFLAKES = [
  { left: '4%', size: 12, duration: '12s', delay: '0s', opacity: 0.45 },
  { left: '12%', size: 16, duration: '15s', delay: '-4s', opacity: 0.35 },
  { left: '21%', size: 10, duration: '11s', delay: '-2s', opacity: 0.5 },
  { left: '31%', size: 14, duration: '16s', delay: '-7s', opacity: 0.35 },
  { left: '40%', size: 11, duration: '13s', delay: '-5s', opacity: 0.4 },
  { left: '49%', size: 17, duration: '17s', delay: '-9s', opacity: 0.3 },
  { left: '58%', size: 12, duration: '12.5s', delay: '-1s', opacity: 0.45 },
  { left: '67%', size: 15, duration: '14.5s', delay: '-6s', opacity: 0.35 },
  { left: '76%', size: 10, duration: '11.5s', delay: '-3s', opacity: 0.5 },
  { left: '84%', size: 16, duration: '16s', delay: '-8s', opacity: 0.35 },
  { left: '92%', size: 13, duration: '13.5s', delay: '-5s', opacity: 0.4 },
  { left: '97%', size: 11, duration: '12s', delay: '-10s', opacity: 0.4 },
];

export function FestiveBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Nền mùa lễ hội nhẹ nhàng cho cả Light và Dark mode */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(186,230,253,0.45),_transparent_52%),radial-gradient(ellipse_at_top_right,_rgba(254,215,170,0.35),_transparent_48%)] dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(14,116,144,0.16),_transparent_50%),radial-gradient(ellipse_at_top_right,_rgba(180,83,9,0.14),_transparent_48%)]" />

      {/* Tuyết rơi nhẹ nhàng */}
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            opacity: flake.opacity,
            animation: `snowFall ${flake.duration} linear ${flake.delay} infinite`,
          }}
          className="animate-snow-fall absolute -top-6 text-sky-400/80 dark:text-sky-200/50"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-full w-full">
            <path
              d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </span>
      ))}
    </div>
  );
}
