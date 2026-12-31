import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Coffee,
  MapPin,
  RefreshCw,
  Route,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { placesApi } from '../services/api';
import { CATEGORY_LABELS, HANOI_WARDS, type ComboResponse } from '../types';
import { useToast } from '../context/ToastContext';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';

interface ComboItineraryModalProps {
  open: boolean;
  onClose: () => void;
}

export function ComboItineraryModal({
  open,
  onClose,
}: ComboItineraryModalProps) {
  const toast = useToast();
  const [district, setDistrict] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const [combo, setCombo] = useState<ComboResponse | null>(null);

  if (!open) return null;

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await placesApi.combo({
        district: district || undefined,
        maxPrice: maxPrice || undefined,
      });
      if (res.items.length === 0) {
        toast.info('Chưa tìm được combo phù hợp, bạn thử chọn khu vực khác nhé.');
      }
      setCombo(res);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể tạo gợi ý lịch trình.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-stone-800 dark:bg-stone-900"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <Route className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold">
              Gợi ý combo lịch trình đi chơi
            </h2>
            <p className="text-xs text-stone-500">
              Tự ghép 2–3 điểm Ăn → Cà phê → Vui chơi gần nhau
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
              Khu vực (Phường / Xã)
            </label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
            >
              <option value="">Toàn Hà Nội</option>
              {HANOI_WARDS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
              Ngân sách mỗi điểm
            </label>
            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
            >
              <option value="">Không giới hạn</option>
              <option value="50000">Dưới 50k</option>
              <option value="100000">Dưới 100k</option>
              <option value="200000">Dưới 200k</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
        >
          {combo ? (
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {loading
            ? 'Đang ghép lịch trình...'
            : combo
              ? 'Đổi combo khác'
              : 'Gợi ý lịch trình ngay'}
        </button>

        {combo && combo.items.length > 0 && (
          <div className="mt-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-3.5 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <span className="inline-flex items-center gap-1 font-semibold">
                <MapPin className="h-3.5 w-3.5" />
                Khu vực: {combo.anchorDistrict || 'Hà Nội'}
              </span>
              {(combo.totalMin > 0 || combo.totalMax > 0) && (
                <span>
                  Ước tính:{' '}
                  <strong>
                    {Math.round(combo.totalMin / 1000)}k –{' '}
                    {Math.round(combo.totalMax / 1000)}k/người
                  </strong>
                </span>
              )}
            </div>

            <div className="space-y-3">
              {combo.items.map((place, idx) => {
                const Icon =
                  place.category === 'FOOD'
                    ? Utensils
                    : place.category === 'CAFE'
                      ? Coffee
                      : Sparkles;
                return (
                  <Link
                    key={place.id}
                    to={`/places/${place.slug}`}
                    onClick={onClose}
                    className="group flex items-center gap-3.5 rounded-2xl border border-stone-200 bg-stone-50/70 p-3 transition hover:border-amber-400 hover:bg-white dark:border-stone-800 dark:bg-stone-950/60 dark:hover:border-amber-600/60 dark:hover:bg-stone-800/70"
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-600 text-xs font-bold text-white">
                      {idx + 1}
                    </div>
                    {place.images[0] ? (
                      <img
                        src={optimizeCloudinaryUrl(place.images[0], 220)}
                        alt={place.name}
                        className="h-14 w-16 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded-xl bg-stone-200 text-stone-400 dark:bg-stone-800">
                        <Icon className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <Icon className="h-3 w-3" />
                        {CATEGORY_LABELS[place.category]}
                        {idx > 0 && place.distanceKm != null && (
                          <span className="text-stone-500">
                            · Cách điểm 1{' '}
                            {place.distanceKm < 1
                              ? `~${Math.round(place.distanceKm * 1000)}m`
                              : `~${place.distanceKm.toFixed(1)}km`}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                        {place.name}
                      </p>
                      <p className="truncate text-xs text-stone-500">
                        {place.address}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-amber-600" />
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
