import { Link } from 'react-router-dom';
import { Clock, Heart, MapPin, Star } from 'lucide-react';
import { CATEGORY_LABELS, type Place } from '../types';
import {
  formatOpeningHoursDisplay,
  getPlaceBestOpenStatus,
} from '../utils/openHours';

interface PlaceCardProps {
  place: Place;
  isFavorited?: boolean;
  onToggleFavorite?: (placeId: string) => void;
}

export function formatPriceRange(min?: number | null, max?: number | null) {
  if (min == null && max == null) return 'Đang cập nhật';
  const fmt = (n: number) => (n === 0 ? 'Miễn phí' : `${Math.round(n / 1000)}k`);
  if (min != null && max != null) {
    if (min === 0 && max === 0) return 'Miễn phí';
    return `${fmt(min)} - ${fmt(max)}`;
  }
  return fmt((min ?? max)!);
}

export function PlaceCard({
  place,
  isFavorited = false,
  onToggleFavorite,
}: PlaceCardProps) {
  const coverImage =
    place.images[0] ||
    'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=80';
  const openStatus = getPlaceBestOpenStatus(place);
  const branchCount = place.branches?.length ?? 0;
  const hoursText = formatOpeningHoursDisplay(
    place.openTime,
    place.closeTime,
    place.openingSlots
  );

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs transition duration-200 hover:-translate-y-1 hover:shadow-md dark:border-stone-800 dark:bg-stone-900">
      <div className="relative aspect-[4/3] overflow-hidden bg-stone-200 dark:bg-stone-800">
        <Link to={`/places/${place.slug}`} className="block h-full w-full">
          <img
            src={coverImage}
            alt={place.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            loading="lazy"
          />
        </Link>
        <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-stone-800 backdrop-blur-xs dark:bg-stone-950/80 dark:text-stone-100">
          {CATEGORY_LABELS[place.category]}
          {branchCount > 1 ? ` · ${branchCount} cơ sở` : ''}
        </span>

        {place.distanceKm != null && (
          <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-blue-600/90 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
            Cách{' '}
            {place.distanceKm < 1
              ? `~${Math.round(place.distanceKm * 1000)} m`
              : `~${place.distanceKm.toFixed(1)} km`}
          </span>
        )}

        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onToggleFavorite(place.id);
            }}
            aria-label={isFavorited ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
            className={`absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 transition backdrop-blur-xs dark:bg-stone-950/80 ${
              isFavorited
                ? 'text-rose-500'
                : 'text-stone-700 hover:text-rose-500 dark:text-stone-200'
            }`}
          >
            <Heart
              className={`h-4 w-4 ${isFavorited ? 'fill-current' : ''}`}
            />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/places/${place.slug}`}
            className="line-clamp-1 font-bold text-stone-900 transition hover:text-amber-600 dark:text-stone-100 dark:hover:text-amber-400"
          >
            {place.name}
          </Link>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
            <Star className="h-3.5 w-3.5 fill-current" />
            {place.avgRating.toFixed(1)}
          </span>
        </div>

        <div className="mt-2 space-y-1 text-xs text-stone-500 dark:text-stone-400">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {place.district} · {formatPriceRange(place.priceMin, place.priceMax)}
            </span>
          </p>
          {hoursText && (
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <p className="flex items-center gap-1.5 truncate">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{hoursText}</span>
              </p>
              {openStatus && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${openStatus.badgeClass}`}
                >
                  {openStatus.label}
                </span>
              )}
            </div>
          )}
        </div>

        {place.tags && place.tags.length > 0 && (
          <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
            {place.tags.slice(0, 3).map((tag) => (
              <span
                key={tag.id}
                className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300"
              >
                #{tag.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
