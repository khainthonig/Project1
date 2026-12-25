import { Link } from 'react-router-dom';
import { Clock, Eye, Heart, MapPin, Star } from 'lucide-react';
import { CATEGORY_LABELS, type Place } from '../types';
import {
  formatOpeningHoursDisplay,
  getPlaceBestOpenStatus,
} from '../utils/openHours';
import { NoelSticker } from './NoelSticker';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';

const TAG_PASTEL_CLASSES = [
  'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
  'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
  'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300',
];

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
  const coverImage = optimizeCloudinaryUrl(
    place.images[0] ||
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=80',
    700
  );
  const openStatus = getPlaceBestOpenStatus(place);
  const branchCount = place.branches?.length ?? 0;
  const hoursText = formatOpeningHoursDisplay(
    place.openTime,
    place.closeTime,
    place.openingSlots
  );

  return (
    <article className="group relative flex flex-col overflow-visible rounded-2xl border border-stone-200/80 bg-white shadow-xs transition duration-200 hover:-translate-y-1 hover:shadow-md dark:border-stone-800 dark:bg-stone-900">
      <NoelSticker seed={place.id} />
      <div className="relative aspect-[4/3] overflow-hidden rounded-t-2xl bg-stone-200 dark:bg-stone-800">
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

        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          {place.tags && place.tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {place.tags.slice(0, 3).map((tag, idx) => (
                <span
                  key={tag.id}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    TAG_PASTEL_CLASSES[idx % TAG_PASTEL_CLASSES.length]
                  }`}
                >
                  #{tag.name}
                </span>
              ))}
            </div>
          ) : (
            <span />
          )}

          <span
            title={`${(place.viewCount ?? 0).toLocaleString('vi-VN')} lượt xem`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
          >
            <Eye className="h-3 w-3" />
            {(place.viewCount ?? 0).toLocaleString('vi-VN')}
          </span>
        </div>
      </div>
    </article>
  );
}
