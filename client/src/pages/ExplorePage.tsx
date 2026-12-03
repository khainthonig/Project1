import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutGrid, LocateFixed, Map as MapIcon, Search, SlidersHorizontal } from 'lucide-react';
import { favoritesApi, placesApi } from '../services/api';
import { type Category, CATEGORY_LABELS, HANOI_WARDS } from '../types';
import { PlaceCard } from '../components/PlaceCard';
import { MapView } from '../components/MapView';
import { useAuth } from '../context/AuthContext';

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [locationMsg, setLocationMsg] = useState('');
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const q = searchParams.get('q') || '';
  const category = (searchParams.get('category') as Category | '') || '';
  const district = searchParams.get('district') || '';
  const tag = searchParams.get('tag') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const radiusKm = searchParams.get('radiusKm') || '';
  const sort =
    (searchParams.get('sort') as
      | 'popular'
      | 'rating'
      | 'newest'
      | 'price_asc'
      | 'nearest') || 'popular';
  const page = Number(searchParams.get('page') || '1');

  const handleFindNearMe = () => {
    setLocationMsg('');
    if (userCoords) {
      setUserCoords(null);
      const next = new URLSearchParams(searchParams);
      next.delete('radiusKm');
      if (sort === 'nearest') next.set('sort', 'popular');
      setSearchParams(next);
      return;
    }

    if (!('geolocation' in navigator)) {
      setLocationMsg('Trình duyệt không hỗ trợ định vị.');
      return;
    }

    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserCoords(coords);
        setLocatingUser(false);
        const next = new URLSearchParams(searchParams);
        next.set('sort', 'nearest');
        next.set('page', '1');
        setSearchParams(next);
        if (pos.coords.accuracy > 1000) {
          setLocationMsg(
            `Định vị IP trên PC có sai số ~${(pos.coords.accuracy / 1000).toFixed(1)} km. Bạn có thể chuyển sang tab Bản đồ -> "Chọn trên bản đồ" để ghim đúng chỗ.`
          );
        }
      },
      () => {
        setLocatingUser(false);
        setLocationMsg('Không thể lấy vị trí. Hãy cho phép quyền vị trí hoặc ghim trên Bản đồ.');
      },
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 }
    );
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
      userCoords?.lat,
      userCoords?.lng,
      sort,
      page,
    ],
    queryFn: () =>
      placesApi.list({
        q,
        category,
        district,
        tag,
        maxPrice,
        radiusKm: userCoords ? radiusKm : undefined,
        lat: userCoords?.lat,
        lng: userCoords?.lng,
        sort,
        page,
        limit: 12,
      }),
    retry: 1,
  });

  const { data: favData } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.list,
    enabled: Boolean(user),
  });

  const favoriteIds = new Set(favData?.items.map((p) => p.id) ?? []);

  const toggleFavMutation = useMutation({
    mutationFn: favoritesApi.toggle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });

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
            onClick={handleFindNearMe}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
              userCoords
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200'
            }`}
          >
            <LocateFixed
              className={`h-4 w-4 ${locatingUser ? 'animate-spin' : ''}`}
            />
            {locatingUser
              ? 'Đang định vị...'
              : userCoords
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
          </select>

          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="popular">Phổ biến nhất</option>
            {userCoords && <option value="nearest">Gần tôi nhất</option>}
            <option value="rating">Đánh giá cao nhất</option>
            <option value="newest">Mới nhất</option>
            <option value="price_asc">Giá tăng dần</option>
          </select>
        </div>

        {userCoords && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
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
        )}

        {locationMsg && (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
            {locationMsg}
          </p>
        )}

        {/* Tags */}
        {filtersMeta?.tags && filtersMeta.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500">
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
            {filtersMeta.tags.map((t) => (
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
          </div>
        )}
      </div>

      {/* Results */}
      {isLoading && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
            />
          ))}
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          Không thể tải dữ liệu từ server. Vui lòng đảm bảo backend đang chạy và
          đã kết nối Database Supabase.
        </div>
      )}

      {data && viewMode === 'map' && (
        <MapView
          places={data.items}
          onUserLocationChange={(coords) => {
            setUserCoords(coords);
            if (coords && sort !== 'nearest') {
              updateParam('sort', 'nearest');
            }
          }}
        />
      )}

      {data && viewMode === 'grid' && (
        <>
          {data.items.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-stone-500 dark:border-stone-800 dark:bg-stone-900">
              Không tìm thấy địa điểm phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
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
    </div>
  );
}
