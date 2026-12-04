import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  X,
} from 'lucide-react';
import { placesApi } from '../services/api';
import { type UserCoords } from '../hooks/useUserLocation';
import { PlaceCard } from './PlaceCard';

interface NearbyPlacesSectionProps {
  coords: UserCoords | null;
  address?: string | null;
  resolvingAddress?: boolean;
  locating: boolean;
  locationMsg?: string;
  onRequestLocation: () => void;
  onClearLocation: () => void;
  favoriteIds?: Set<string>;
  onToggleFavorite?: (placeId: string) => void;
  variant?: 'home' | 'explore';
}

export function NearbyPlacesSection({
  coords,
  address,
  resolvingAddress,
  locating,
  locationMsg,
  onRequestLocation,
  onClearLocation,
  favoriteIds,
  onToggleFavorite,
  variant = 'home',
}: NearbyPlacesSectionProps) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['places', 'nearby-preview', coords?.lat, coords?.lng],
    queryFn: () =>
      placesApi.list({
        lat: coords!.lat,
        lng: coords!.lng,
        sort: 'nearest',
        limit: 4,
      }),
    enabled: Boolean(coords),
    retry: 1,
  });

  const wrapperClass =
    variant === 'home' ? 'mx-auto max-w-6xl px-4 sm:px-6' : 'mb-8';

  // When user hasn't shared location yet: show compact prompt banner
  if (!coords) {
    return (
      <section className={wrapperClass}>
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50 via-orange-50/60 to-white p-5 sm:flex-row sm:items-center dark:border-amber-900/40 dark:from-stone-900 dark:via-stone-900 dark:to-amber-950/20">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <Navigation className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight sm:text-lg">
                Gần bạn lúc này
              </h2>
              <p className="mt-0.5 text-xs text-stone-600 sm:text-sm dark:text-stone-400">
                Cho phép vị trí một lần để tự động gợi ý quán cà phê, ăn uống
                &amp; vui chơi gần bạn nhất mỗi khi mở trang.
              </p>
              {locationMsg && (
                <p className="mt-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  {locationMsg}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onRequestLocation}
            disabled={locating}
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60 sm:self-center"
          >
            <LocateFixed
              className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`}
            />
            {locating ? 'Đang định vị...' : 'Bật gợi ý gần tôi'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={wrapperClass}>
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            <LocateFixed className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                Gần bạn lúc này
              </h2>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                Đã nhớ vị trí
              </span>
            </div>
            {(address || resolvingAddress) && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-600 sm:text-sm dark:text-stone-400">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>
                  {resolvingAddress && !address
                    ? 'Đang xác định địa chỉ...'
                    : `Vị trí của bạn: ${address}`}
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRequestLocation}
            disabled={locating}
            title="Cập nhật lại vị trí hiện tại"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 disabled:opacity-60 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`}
            />
            Cập nhật vị trí
          </button>

          <button
            type="button"
            onClick={onClearLocation}
            title="Xóa vị trí đã lưu"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-800 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400 dark:hover:bg-stone-800"
          >
            <X className="h-3.5 w-3.5" />
            Tắt
          </button>

          <Link
            to="/explore?sort=nearest"
            className="inline-flex items-center gap-1 pl-1 text-sm font-semibold text-amber-600 hover:underline dark:text-amber-400"
          >
            Xem tất cả gần bạn <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {locationMsg && (
        <p className="mb-3 text-xs text-amber-700 dark:text-amber-300">
          {locationMsg}
        </p>
      )}

      {isLoading && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
            />
          ))}
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          Không thể tải gợi ý địa điểm gần bạn lúc này.
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {data.items.map((place) => (
            <PlaceCard
              key={place.id}
              place={place}
              isFavorited={favoriteIds?.has(place.id)}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}

      {data && data.items.length === 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900">
          Chưa có địa điểm nào có tọa độ gần vị trí hiện tại.
        </div>
      )}
    </section>
  );
}
