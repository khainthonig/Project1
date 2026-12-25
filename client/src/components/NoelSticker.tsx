import { Snowflake, Sparkles } from 'lucide-react';
import { useThemeSeason } from '../context/ThemeSeasonContext';

function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function NoelSticker({ seed }: { seed: string }) {
  const { season } = useThemeSeason();
  if (season === 'none') {
    return null;
  }

  const alt = hashSeed(seed) % 2 === 0;

  if (season === 'tet') {
    return (
      <div
        aria-hidden="true"
        title="Mùa xuân Tết"
        className="animate-badge-glow pointer-events-none absolute -top-2 -right-2 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-amber-300/70 bg-gradient-to-br from-red-700/90 to-amber-700/85 text-amber-100 shadow-[0_4px_12px_rgba(127,29,29,0.35)] backdrop-blur-md select-none"
      >
        {alt ? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-3.5 w-3.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="7.5" r="2.6" />
            <circle cx="16.3" cy="10.6" r="2.6" />
            <circle cx="14.7" cy="15.6" r="2.6" />
            <circle cx="9.3" cy="15.6" r="2.6" />
            <circle cx="7.7" cy="10.6" r="2.6" />
            <circle cx="12" cy="12" r="1.2" fill="currentColor" />
          </svg>
        ) : (
          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
        )}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      title="Mùa Giáng Sinh"
      className="animate-badge-glow pointer-events-none absolute -top-2 -right-2 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-sky-200/70 bg-gradient-to-br from-slate-800/85 to-sky-900/85 text-sky-100 shadow-[0_4px_12px_rgba(15,23,42,0.35)] backdrop-blur-md select-none"
    >
      {alt ? (
        <Snowflake className="h-3.5 w-3.5" strokeWidth={1.6} />
      ) : (
        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
      )}
    </div>
  );
}
