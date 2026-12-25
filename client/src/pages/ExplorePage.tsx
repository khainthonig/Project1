import { type FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock, Dices, LayoutGrid, LocateFixed, Map as MapIcon, MapPin, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { favoritesApi, placesApi } from '../services/api';
import { type Category, CATEGORY_LABELS, HANOI_WARDS } from '../types';
import { PlaceCard } from '../components/PlaceCard';
import { PlaceCardSkeleton } from '../components/PlaceCardSkeleton';
import { MapView } from '../components/MapView';
import { NearbyPlacesSection } from '../components/NearbyPlacesSection';
import { RandomPlaceModal } from '../components/RandomPlaceModal';
import { useAuth } from '../context/AuthContext';
import { useUserLocation } from '../hooks/useUserLocation';
import { useToggleFavorite } from '../hooks/useToggleFavorite';

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [smartQuery, setSmartQuery] = useState('');
  const [smartLoading, setSmartLoading] = useState(false);
  const [randomOpen, setRandomOpen] = useState(false);
  const [showAllTags, setShowAllTags] = useState(false);
  const {
    coords: userCoords,
    address: userAddress,
    locating: locatingUser,
    resolvingAddress,
    locationMsg,
    setCoords: setUserCoords,
    requestLocation,
    clearLocation,
  } = useUserLocation();
  const { user } = useAuth();
  const toggleFavMutation = useToggleFavorite();

  const q = searchParams.get('q') || '';
  const category = (searchParams.get('category') as Category | '') || '';
  const district = searchParams.get('district') || '';
  const tag = searchParams.get('tag') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const radiusKm = searchParams.get('radiusKm') || '';
  const openNow = searchParams.get('openNow') === 'true';
  const aiSummary = searchParams.get('aiSummary') || '';
  const sort =
    (searchParams.get('sort') as
      | 'popular'
      | 'rating'
      | 'newest'
      | 'price_asc'
      | 'nearest'
      | 'views') || 'popular';
  const page = Number(searchParams.get('page') || '1');

  const handleFindNearMe = () => {
    if (userCoords && sort === 'nearest') {
      clearLocation();
      const next = new URLSearchParams(searchParams);
      next.delete('radiusKm');
      next.set('sort', 'popular');
      setSearchParams(next);
      return;
    }

    if (userCoords) {
      const next = new URLSearchParams(searchParams);
      next.set('sort', 'nearest');
      next.set('page', '1');
      setSearchParams(next);
      return;
    }

    requestLocation({
      onSuccess: () => {
        const next = new URLSearchParams(searchParams);
        next.set('sort', 'nearest');
        next.set('page', '1');
        setSearchParams(next);
      },
    });
  };

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') {
      next.set('page', '1');
    }
    setSearchParams(next);
  };

  const hasActiveFilters = Boolean(
    q ||
      category ||
      district ||
      tag ||
      maxPrice ||
      radiusKm ||
      openNow ||
      aiSummary ||
      sort !== 'popular'
  );

  const handleResetFilters = () => {
    setSmartQuery('');
    setShowAllTags(false);
    setSearchParams(new URLSearchParams());
  };

  const { data: filtersMeta } = useQuery({
    queryKey: ['places', 'filters'],
    queryFn: placesApi.getFilters,
    retry: 1,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: [
      'places',
      'list',
      q,
      category,
      district,
      tag,
      maxPrice,
      radiusKm,
      openNow,
      userCoords?.lat,
      userCoords?.lng,
      sort,
      page,
    ],
    enabled: viewMode === 'grid',
    queryFn: () =>
      placesApi.list({
        q,
        category,
        district,
        tag,
        maxPrice,
        radiusKm: userCoords ? radiusKm : undefined,
        openNow: openNow ? true : undefined,
        lat: userCoords?.lat,
        lng: userCoords?.lng,
        sort,
        page,
        limit: 12,
      }),
    retry: 1,
  });

  const {
    data: mapData,
    isLoading: isMapLoading,
    isError: isMapError,
  } = useQuery({
    queryKey: [
      'places',
      'map',
      q,
      category,
      district,
      tag,
      maxPrice,
      radiusKm,
      openNow,
      userCoords?.lat,
      userCoords?.lng,
      sort,
    ],
    enabled: viewMode === 'map',
    queryFn: () =>
      placesApi.list({
        q,
        category,
        district,
        tag,
        maxPrice,
        radiusKm: userCoords ? radiusKm : undefined,
        openNow: openNow ? true : undefined,
        lat: userCoords?.lat,
        lng: userCoords?.lng,
        sort,
        forMap: true,
        limit: 300,
      }),
    retry: 1,
  });

  const { data: favData } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.list,
    enabled: Boolean(user),
  });

  const favoriteIds = new Set(favData?.items.map((p) => p.id) ?? []);

  const handleSmartSearch = async (e: FormEvent) => {
    e.preventDefault();
    const text = smartQuery.trim();
    if (!text || smartLoading) return;

    setSmartLoading(true);
    try {
      const { filters, summary } = await placesApi.smartSearch(text);
      const next = new URLSearchParams();
      if (filters.q) next.set('q', filters.q);
      if (filters.category) next.set('category', filters.category);
      if (filters.district) next.set('district', filters.district);
      if (filters.maxPrice) next.set('maxPrice', String(filters.maxPrice));
      if (filters.tag) next.set('tag', filters.tag);
      if (filters.sort) {
        if (filters.sort === 'nearest' && !userCoords) {
          requestLocation({
            onSuccess: () => {
              next.set('sort', 'nearest');
              setSearchParams(next);
            },
          });
        } else {
          next.set('sort', filters.sort);
        }
      }
      if (summary) next.set('aiSummary', summary);
      next.set('page', '1');
      setSearchParams(next);
    } finally {
      setSmartLoading(false);
    }
  };

  const wardsList = HANOI_WARDS;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Khám phá địa điểm Hà Nội
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Lọc theo loại hình, khu vực / phường, tag nhu cầu và ngân sách phù hợp
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => setRandomOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
          >
            <Dices className="h-4 w-4" />
            Hôm nay đi đâu?
          </button>

          <button
            type="button"
            onClick={handleFindNearMe}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
              userCoords && sort === 'nearest'
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200'
            }`}
          >
            <LocateFixed
              className={`h-4 w-4 ${locatingUser ? 'animate-spin' : ''}`}
            />
            {locatingUser
              ? 'Đang định vị...'
              : userCoords && sort === 'nearest'
                ? 'Đang lọc gần tôi'
                : 'Gần tôi'}
          </button>

          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                viewMode === 'grid'
                  ? 'bg-stone-900 text-white dark:bg-amber-500 dark:text-stone-950'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-300'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              Danh sách
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                viewMode === 'map'
                  ? 'bg-stone-900 text-white dark:bg-amber-500 dark:text-stone-950'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-300'
              }`}
            >
              <MapIcon className="h-4 w-4" />
              Bản đồ
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mb-8 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        {/* AI Smart Search Bar */}
        <form
          onSubmit={handleSmartSearch}
          className="mb-3 flex flex-col gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 p-2 sm:flex-row sm:items-center dark:border-amber-900/40 dark:bg-amber-950/20"
        >
          <div className="flex flex-1 items-center gap-2 px-1.5">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <input
              type="text"
              value={smartQuery}
              onChange={(e) => setSmartQuery(e.target.value)}
              placeholder='Tìm bằng ngôn ngữ tự nhiên (VD: "quán bún chả ngon gần Hoàn Kiếm" hoặc "cafe chụp ảnh đẹp")...'
              className="w-full bg-transparent text-sm outline-none placeholder:text-stone-500 dark:placeholder:text-stone-400"
            />
          </div>
          <button
            type="submit"
            disabled={!smartQuery.trim() || smartLoading}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
          >
            <Sparkles className={`h-3.5 w-3.5 ${smartLoading ? 'animate-spin' : ''}`} />
            {smartLoading ? 'AI đang phân tích...' : 'Tìm thông minh AI'}
          </button>
        </form>

        {aiSummary && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              AI đã lọc: {aiSummary}
            </span>
            <button
              type="button"
              onClick={() => updateParam('aiSummary', '')}
              className="rounded p-0.5 hover:bg-amber-200/60 dark:hover:bg-amber-900/60"
              aria-label="Ẩn tóm tắt AI"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 dark:border-stone-700 dark:bg-stone-950">
            <Search className="h-4 w-4 shrink-0 text-stone-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Từ khóa..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <select
            value={category}
            onChange={(e) => updateParam('category', e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="">Tất cả loại hình</option>
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={district}
            onChange={(e) => updateParam('district', e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="">Tất cả phường / xã</option>
            {wardsList.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>

          <select
            value={maxPrice}
            onChange={(e) => updateParam('maxPrice', e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="">Mọi mức giá</option>
            <option value="50000">Dưới 50k</option>
            <option value="100000">Dưới 100k</option>
            <option value="200000">Dưới 200k</option>
            {maxPrice &&
              !['50000', '100000', '200000'].includes(maxPrice) && (
                <option value={maxPrice}>
                  Dưới {Math.round(Number(maxPrice) / 1000)}k
                </option>
              )}
          </select>

          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="popular">Phổ biến nhất</option>
            <option value="views">Xem nhiều nhất</option>
            {userCoords && <option value="nearest">Gần tôi nhất</option>}
            <option value="rating">Đánh giá cao nhất</option>
            <option value="newest">Mới nhất</option>
            <option value="price_asc">Giá tăng dần</option>
          </select>
        </div>

        {userCoords && (
          <div className="mt-3 space-y-2 border-t border-stone-100 pt-3 dark:border-stone-800">
            {(userAddress || resolvingAddress) && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>
                  {resolvingAddress && !userAddress
                    ? 'Đang xác định địa chỉ của bạn...'
                    : `Vị trí hiện tại: ${userAddress}`}
                </span>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                Bán kính quanh bạn:
              </span>
              {[
                { label: 'Tất cả', val: '' },
                { label: 'Trong 2 km', val: '2' },
                { label: 'Trong 5 km', val: '5' },
                { label: 'Trong 10 km', val: '10' },
              ].map((r) => (
                <button
                  key={r.val}
                  type="button"
                  onClick={() => updateParam('radiusKm', r.val)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    radiusKm === r.val
                      ? 'bg-blue-600 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {locationMsg && (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
            {locationMsg}
          </p>
        )}

        {/* Quick status & Tags */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
          <button
            type="button"
            onClick={() => updateParam('openNow', openNow ? '' : 'true')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
              openNow
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Đang mở cửa
          </button>

          {filtersMeta?.tags && filtersMeta.tags.length > 0 && (() => {
            const HOT_TAG_LIMIT = 8;
            const hotTags = filtersMeta.tags.slice(0, HOT_TAG_LIMIT);
            const activeExtraTag =
              tag && !hotTags.some((t) => t.slug === tag)
                ? filtersMeta.tags.find((t) => t.slug === tag)
                : undefined;
            const visibleTags = showAllTags
              ? filtersMeta.tags
              : activeExtraTag
                ? [...hotTags, activeExtraTag]
                : hotTags;
            const hiddenCount = Math.max(0, filtersMeta.tags.length - visibleTags.length);

            return (
              <>
                <span className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Nhu cầu:
                </span>
                <button
                  type="button"
                  onClick={() => updateParam('tag', '')}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    !tag
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
                  }`}
                >
                  Tất cả
                </button>
                {visibleTags.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => updateParam('tag', tag === t.slug ? '' : t.slug)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      tag === t.slug
                        ? 'bg-amber-600 text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
                    }`}
                  >
                    #{t.name}
                  </button>
                ))}
                {tag && !visibleTags.some((t) => t.slug === tag) && (
                  <button
                    type="button"
                    onClick={() => updateParam('tag', '')}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1 text-xs font-medium text-white transition hover:bg-amber-700"
                    title="Bỏ lọc tag này"
                  >
                    #{tag}
                    <X className="h-3 w-3" />
                  </button>
                )}
                {(hiddenCount > 0 || showAllTags) && filtersMeta.tags.length > HOT_TAG_LIMIT && (
                  <button
                    type="button"
                    onClick={() => setShowAllTags((prev) => !prev)}
                    className="rounded-full border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-700 dark:border-stone-700 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                  >
                    {showAllTags ? 'Thu gọn' : `+${hiddenCount} tag`}
                  </button>
                )}
              </>
            );
          })()}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="ml-auto inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50"
            >
              <X className="h-3.5 w-3.5" />
              Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* Nearby Suggestion Banner (chỉ hiện lời mời bật vị trí khi chưa có tọa độ) */}
      {!userCoords && sort !== 'nearest' && viewMode === 'grid' && (
        <NearbyPlacesSection
          coords={userCoords}
          address={userAddress}
          resolvingAddress={resolvingAddress}
          locating={locatingUser}
          locationMsg={locationMsg}
          onRequestLocation={() => requestLocation()}
          onClearLocation={() => {
            clearLocation();
            if (radiusKm) updateParam('radiusKm', '');
          }}
          favoriteIds={favoriteIds}
          onToggleFavorite={
            user ? (placeId) => toggleFavMutation.mutate(placeId) : undefined
          }
          variant="explore"
        />
      )}

      {/* Results */}
      {viewMode === 'grid' && isLoading && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <PlaceCardSkeleton key={i} />
          ))}
        </div>
      )}

      {viewMode === 'map' && isMapLoading && (
        <div className="h-[480px] animate-pulse rounded-2xl border border-stone-200 bg-stone-200 dark:border-stone-800 dark:bg-stone-800" />
      )}

      {((viewMode === 'grid' && isError) || (viewMode === 'map' && isMapError)) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          Không thể tải dữ liệu từ server. Vui lòng đảm bảo backend đang chạy và
          đã kết nối Database Supabase.
        </div>
      )}

      {mapData && viewMode === 'map' && (
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Đang hiển thị{' '}
            <span className="font-bold text-amber-600 dark:text-amber-400">
              {mapData.items.length}
            </span>{' '}
            địa điểm khớp bộ lọc trên bản đồ
          </p>
          <MapView
            places={mapData.items}
            onUserLocationChange={(coords) => {
              setUserCoords(coords);
              if (coords && sort !== 'nearest') {
                updateParam('sort', 'nearest');
              }
            }}
          />
        </div>
      )}

      {data && viewMode === 'grid' && (
        <>
          {data.items.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-stone-500 dark:border-stone-800 dark:bg-stone-900">
              <p>Không tìm thấy địa điểm phù hợp với bộ lọc hiện tại.</p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700"
                >
                  <X className="h-4 w-4" />
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  isFavorited={favoriteIds.has(place.id)}
                  onToggleFavorite={
                    user
                      ? (placeId) => toggleFavMutation.mutate(placeId)
                      : undefined
                  }
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {data.pagination.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              {Array.from(
                { length: data.pagination.totalPages },
                (_, idx) => idx + 1
              ).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => updateParam('page', String(p))}
                  className={`h-9 w-9 rounded-lg text-sm font-semibold transition ${
                    p === page
                      ? 'bg-amber-600 text-white'
                      : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <RandomPlaceModal
        open={randomOpen}
        onClose={() => setRandomOpen(false)}
      />
    </div>
  );
}
