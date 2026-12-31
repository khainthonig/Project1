import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Coffee,
  Dices,
  MapPin,
  Route,
  Search,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { placesApi } from '../services/api';
import { HANOI_WARDS } from '../types';
import { PlaceCard } from '../components/PlaceCard';
import { PlaceCardSkeleton } from '../components/PlaceCardSkeleton';
import { NearbyPlacesSection } from '../components/NearbyPlacesSection';
import { RandomPlaceModal } from '../components/RandomPlaceModal';
import { ComboItineraryModal } from '../components/ComboItineraryModal';
import { useUserLocation } from '../hooks/useUserLocation';
import { useThemeSeason } from '../context/ThemeSeasonContext';

const COLLECTIONS = [
  {
    title: 'Cà phê view Hồ Tây',
    subtitle: 'Không gian thoáng đãng, ngắm hoàng hôn cực chill',
    query: '/explore?category=CAFE&district=Tây%20Hồ',
    image:
      'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80',
  },
  {
    title: 'Ăn đêm Phố Cổ',
    subtitle: 'Tống Duy Tân, Tạ Hiện và những món ngon mở khuya',
    query: '/explore?category=FOOD&tag=mo-khuya',
    image:
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
  },
  {
    title: 'Vui chơi cuối tuần',
    subtitle: 'Tổ hợp nghệ thuật, phố đi bộ và trải nghiệm mới lạ',
    query: '/explore?category=ENTERTAINMENT',
    image:
      'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
  },
];

export function HomePage() {
  const [searchText, setSearchText] = useState('');
  const [smartMode, setSmartMode] = useState(true);
  const [searching, setSearching] = useState(false);
  const [randomOpen, setRandomOpen] = useState(false);
  const [comboOpen, setComboOpen] = useState(false);
  const navigate = useNavigate();
  const { season } = useThemeSeason();
  const {
    coords,
    address,
    locating,
    resolvingAddress,
    locationMsg,
    requestLocation,
    clearLocation,
  } = useUserLocation();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['places', 'featured'],
    queryFn: () => placesApi.list({ limit: 6, sort: 'popular' }),
    retry: 1,
  });

  const runSearch = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) {
      navigate('/explore');
      return;
    }

    if (!smartMode) {
      navigate(`/explore?q=${encodeURIComponent(q)}`);
      return;
    }

    setSearching(true);
    try {
      const { filters, summary } = await placesApi.smartSearch(q);
      const params = new URLSearchParams();
      if (filters.q) params.set('q', filters.q);
      if (filters.category) params.set('category', filters.category);
      if (filters.district) params.set('district', filters.district);
      if (filters.maxPrice) params.set('maxPrice', String(filters.maxPrice));
      if (filters.tag) params.set('tag', filters.tag);
      if (filters.sort) params.set('sort', filters.sort);
      if (summary) params.set('aiSummary', summary);
      navigate(`/explore?${params.toString()}`);
    } catch {
      navigate(`/explore?q=${encodeURIComponent(q)}`);
    } finally {
      setSearching(false);
    }
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(searchText);
  };

  return (
    <div className="space-y-14 pb-16">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
        {(() => {
          const isTet = season === 'tet';
          const isNoel = season === 'noel';
          const hasArtwork = isTet || isNoel;
          return (
            <div
              className={`relative overflow-hidden rounded-3xl p-6 transition-colors sm:p-12 ${
                isTet
                  ? 'border border-amber-400/25 bg-[#1a090b] shadow-[0_24px_60px_-24px_rgba(127,29,29,0.55)]'
                  : isNoel
                    ? 'border border-sky-300/20 bg-[#091220] shadow-[0_24px_60px_-24px_rgba(15,23,42,0.55)]'
                    : 'bg-gradient-to-br from-amber-50 via-orange-50/70 to-stone-100 dark:from-stone-900 dark:via-stone-900 dark:to-amber-950/30'
              }`}
            >
              {hasArtwork && (
                <>
                  <img
                    src={isTet ? '/themes/hero-tet.jpg' : '/themes/hero-noel.jpg'}
                    alt=""
                    aria-hidden="true"
                    className="animate-ken-burns pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-95"
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 ${
                      isTet
                        ? 'bg-gradient-to-r from-[#1a090b]/95 via-[#1a090b]/78 to-[#1a090b]/10'
                        : 'bg-gradient-to-r from-[#091220]/95 via-[#091220]/76 to-[#091220]/10'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                  >
                    <div className="animate-glint-sweep absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                  </div>
                </>
              )}

              <div className="relative z-10 max-w-2xl">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold backdrop-blur-md ${
                    isTet
                      ? 'border border-amber-300/35 bg-white/10 text-amber-200'
                      : isNoel
                        ? 'border border-sky-200/30 bg-white/10 text-sky-100'
                        : 'bg-white/90 text-amber-700 shadow-xs dark:bg-stone-800 dark:text-amber-300'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isTet
                    ? 'Cẩm nang du xuân & ăn uống Hà Nội'
                    : 'Cẩm nang đi chơi & ăn uống Hà Nội'}
                </span>
                <h1
                  className={`mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl ${
                    hasArtwork ? 'text-white' : ''
                  }`}
                >
                  Hôm nay đi đâu, ăn gì &amp; uống cà phê ở{' '}
                  <span
                    className={
                      isTet
                        ? 'festive-shimmer festive-shimmer-tet'
                        : isNoel
                          ? 'festive-shimmer festive-shimmer-noel'
                          : 'text-amber-600 dark:text-amber-400'
                    }
                  >
                    Hà Nội
                  </span>
                  ?
                </h1>
                <p
                  className={`mt-3 text-sm sm:text-base ${
                    hasArtwork
                      ? 'text-stone-200/90'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Tìm nhanh quán cà phê chạy deadline, quán ăn ngon lâu đời hay tổ
                  hợp vui chơi cuối tuần theo từng khu vực và ngân sách.
                </p>

                <form
                  onSubmit={handleSearch}
                  className={`mt-6 flex items-center gap-2 rounded-2xl border p-2 shadow-sm ${
                    hasArtwork
                      ? 'border-white/20 bg-white/95 text-stone-900 shadow-lg backdrop-blur-md dark:bg-stone-950/85 dark:text-stone-100'
                      : 'border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900'
                  }`}
                >
                  <Search className="ml-2 h-5 w-5 shrink-0 text-stone-400" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder={
                      smartMode
                        ? 'VD: "quán bún chả ngon gần Hoàn Kiếm" hoặc "cafe chụp ảnh đẹp"...'
                        : 'Tìm tên quán, món ăn hoặc khu vực / phường...'
                    }
                    className="w-full bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-stone-400"
                  />
                  <button
                    type="button"
                    onClick={() => setSmartMode((v) => !v)}
                    title="Bật/tắt Tìm kiếm thông minh bằng AI"
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                      smartMode
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                        : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">AI</span>
                  </button>
                  <button
                    type="submit"
                    disabled={searching}
                    className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-60 ${
                      isTet
                        ? 'bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500'
                        : 'bg-amber-600 hover:bg-amber-700'
                    }`}
                  >
                    {searching ? 'Đang lọc...' : 'Tìm kiếm'}
                  </button>
                </form>

                {smartMode && (
                  <div
                    className={`mt-2.5 flex flex-wrap items-center gap-1.5 text-xs ${
                      hasArtwork
                        ? 'text-stone-300'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    <span>Thử hỏi AI:</span>
                    {[
                      'quán bún chả ngon gần Hoàn Kiếm',
                      'cafe chụp ảnh đẹp ban ngày',
                    ].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => {
                          setSearchText(sample);
                          void runSearch(sample);
                        }}
                        className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                          hasArtwork
                            ? 'border border-white/15 bg-white/10 text-amber-200 backdrop-blur-xs hover:bg-white/20'
                            : 'bg-white/80 text-amber-800 hover:bg-white dark:bg-stone-800 dark:text-amber-300'
                        }`}
                      >
                        "{sample}"
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                  <Link
                    to="/explore?category=CAFE"
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                      hasArtwork
                        ? 'border border-white/15 bg-white/10 text-white backdrop-blur-md hover:bg-white/20'
                        : 'bg-white/85 text-stone-700 hover:bg-white dark:bg-stone-800 dark:text-stone-200'
                    }`}
                  >
                    <Coffee
                      className={`h-4 w-4 ${
                        isTet
                          ? 'text-amber-300'
                          : isNoel
                            ? 'text-sky-300'
                            : 'text-amber-600'
                      }`}
                    />
                    Cà phê
                  </Link>
                  <Link
                    to="/explore?category=FOOD"
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                      hasArtwork
                        ? 'border border-white/15 bg-white/10 text-white backdrop-blur-md hover:bg-white/20'
                        : 'bg-white/85 text-stone-700 hover:bg-white dark:bg-stone-800 dark:text-stone-200'
                    }`}
                  >
                    <Utensils
                      className={`h-4 w-4 ${
                        isTet
                          ? 'text-amber-300'
                          : isNoel
                            ? 'text-sky-300'
                            : 'text-amber-600'
                      }`}
                    />
                    Ăn uống
                  </Link>
                  <Link
                    to="/explore?category=ENTERTAINMENT"
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                      hasArtwork
                        ? 'border border-white/15 bg-white/10 text-white backdrop-blur-md hover:bg-white/20'
                        : 'bg-white/85 text-stone-700 hover:bg-white dark:bg-stone-800 dark:text-stone-200'
                    }`}
                  >
                    <Sparkles
                      className={`h-4 w-4 ${
                        isTet
                          ? 'text-amber-300'
                          : isNoel
                            ? 'text-sky-300'
                            : 'text-amber-600'
                      }`}
                    />
                    Vui chơi
                  </Link>
                  <button
                    type="button"
                    onClick={() => setRandomOpen(true)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold text-white shadow-xs transition ${
                      isTet
                        ? 'bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500'
                        : 'bg-amber-600 hover:bg-amber-700'
                    }`}
                  >
                    <Dices className="h-4 w-4" />
                    Hôm nay đi đâu?
                  </button>
                  <button
                    type="button"
                    onClick={() => setComboOpen(true)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                      hasArtwork
                        ? 'border border-amber-300/40 bg-white/15 text-amber-100 backdrop-blur-md hover:bg-white/25'
                        : 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200'
                    }`}
                  >
                    <Route className="h-4 w-4" />
                    Combo lịch trình
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      <RandomPlaceModal
        open={randomOpen}
        onClose={() => setRandomOpen(false)}
      />

      <ComboItineraryModal
        open={comboOpen}
        onClose={() => setComboOpen(false)}
      />

      {/* Nearby Places */}
      <NearbyPlacesSection
        coords={coords}
        address={address}
        resolvingAddress={resolvingAddress}
        locating={locating}
        locationMsg={locationMsg}
        onRequestLocation={() => requestLocation()}
        onClearLocation={clearLocation}
        variant="home"
      />

      {/* Curated Collections */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            Bộ sưu tập gợi ý
          </h2>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600 hover:underline dark:text-amber-400"
          >
            Xem tất cả <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {COLLECTIONS.map((col) => (
            <Link
              key={col.title}
              to={col.query}
              className="group relative aspect-[16/10] overflow-hidden rounded-2xl bg-stone-200 dark:bg-stone-800"
            >
              <img
                src={col.image}
                alt={col.title}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
              <div className="absolute right-4 bottom-4 left-4 text-white">
                <h3 className="text-lg font-bold">{col.title}</h3>
                <p className="mt-0.5 text-xs text-stone-200">{col.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Places */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            Địa điểm nổi bật
          </h2>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600 hover:underline dark:text-amber-400"
          >
            Khám phá thêm <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {isLoading && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <PlaceCardSkeleton key={idx} />
            ))}
          </div>
        )}

        {isError && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            Chưa kết nối được tới API Backend / Database. Hãy kiểm tra{' '}
            <code>server/.env</code> và khởi động server để hiển thị danh sách
            địa điểm từ PostgreSQL.
          </div>
        )}

        {data && data.items.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((place) => (
              <PlaceCard key={place.id} place={place} />
            ))}
          </div>
        )}
      </section>

      {/* Wards Quick Links */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            Khám phá theo phường / xã
          </h2>
          <Link
            to="/explore"
            className="text-sm font-semibold text-amber-600 hover:underline dark:text-amber-400"
          >
            Xem đủ {HANOI_WARDS.length} phường/xã
          </Link>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {HANOI_WARDS.slice(0, 12).map((ward) => (
            <Link
              key={ward}
              to={`/explore?district=${encodeURIComponent(ward)}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-amber-500 hover:text-amber-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-amber-500 dark:hover:text-amber-400"
            >
              <MapPin className="h-3.5 w-3.5 text-amber-600" />
              {ward}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
