import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { settingsApi, type SeasonTheme } from '../services/api';

export type { SeasonTheme };

const STORAGE_KEY = 'hanoi_vibes_season';
const REDUCED_EFFECTS_KEY = 'hanoi_vibes_reduced_effects';
const THEME_QUERY_KEY = ['site-settings', 'theme'] as const;

interface ThemeSeasonContextValue {
  season: SeasonTheme;
  setSeason: (season: SeasonTheme) => Promise<void>;
  isUpdating: boolean;
  reducedEffects: boolean;
  toggleReducedEffects: () => void;
}

const ThemeSeasonContext = createContext<ThemeSeasonContextValue | null>(null);

function readInitialSeason(): SeasonTheme {
  if (typeof window === 'undefined') return 'noel';
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'noel' || stored === 'tet' || stored === 'none') {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'noel';
}

function readInitialReducedEffects(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(REDUCED_EFFECTS_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeCachedSeason(season: SeasonTheme) {
  try {
    window.localStorage.setItem(STORAGE_KEY, season);
  } catch {
    // ignore storage errors
  }
}

export function ThemeSeasonProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [reducedEffects, setReducedEffects] = useState<boolean>(
    readInitialReducedEffects
  );

  const { data } = useQuery({
    queryKey: THEME_QUERY_KEY,
    queryFn: settingsApi.getTheme,
    initialData: () => ({ season: readInitialSeason() }),
    initialDataUpdatedAt: 0,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  const season: SeasonTheme = data?.season ?? 'noel';

  useEffect(() => {
    writeCachedSeason(season);
    document.documentElement.dataset.season = season;
  }, [season]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        REDUCED_EFFECTS_KEY,
        reducedEffects ? 'true' : 'false'
      );
    } catch {
      // ignore storage errors
    }
    document.documentElement.dataset.reducedEffects = reducedEffects
      ? 'true'
      : 'false';
  }, [reducedEffects]);

  const mutation = useMutation({
    mutationFn: (next: SeasonTheme) => settingsApi.updateTheme(next),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: THEME_QUERY_KEY });
      const previous = queryClient.getQueryData<{ season: SeasonTheme }>(
        THEME_QUERY_KEY
      );
      queryClient.setQueryData(THEME_QUERY_KEY, { season: next });
      return { previous };
    },
    onError: (_err, _next, context) => {
      if (context?.previous) {
        queryClient.setQueryData(THEME_QUERY_KEY, context.previous);
      }
    },
    onSuccess: (res) => {
      queryClient.setQueryData(THEME_QUERY_KEY, { season: res.season });
      writeCachedSeason(res.season);
    },
  });

  const setSeason = async (next: SeasonTheme) => {
    await mutation.mutateAsync(next);
  };

  const toggleReducedEffects = () => {
    setReducedEffects((prev) => !prev);
  };

  return (
    <ThemeSeasonContext.Provider
      value={{
        season,
        setSeason,
        isUpdating: mutation.isPending,
        reducedEffects,
        toggleReducedEffects,
      }}
    >
      {children}
    </ThemeSeasonContext.Provider>
  );
}

export function useThemeSeason() {
  const ctx = useContext(ThemeSeasonContext);
  if (!ctx) {
    throw new Error('useThemeSeason must be used inside ThemeSeasonProvider');
  }
  return ctx;
}
