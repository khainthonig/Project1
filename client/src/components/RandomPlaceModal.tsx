import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Dices, ExternalLink, RefreshCw, Sparkles, X } from 'lucide-react';
import { placesApi } from '../services/api';
import {
  type Category,
  CATEGORY_LABELS,
  HANOI_WARDS,
  type Place,
} from '../types';
import { PlaceCard } from './PlaceCard';
import { useToast } from '../context/ToastContext';

interface RandomPlaceModalProps {
  open: boolean;
  onClose: () => void;
}

export function RandomPlaceModal({ open, onClose }: RandomPlaceModalProps) {
  const toast = useToast();
  const [category, setCategory] = useState<Category | ''>('');
  const [district, setDistrict] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [tag, setTag] = useState('');
  const [openNow, setOpenNow] = useState(false);

  const [spinning, setSpinning] = useState(false);
  const [spinLabel, setSpinLabel] = useState('');
  const [winner, setWinner] = useState<Place | null>(null);

  const { data: filtersMeta } = useQuery({
    queryKey: ['places', 'filters'],
    queryFn: placesApi.getFilters,
    enabled: open,
    retry: 1,
  });

  if (!open) return null;

  const handleSpin = async () => {
    if (spinning) return;
    setSpinning(true);
    setWinner(null);

    try {
      const res = await placesApi.list({
        category: category || undefined,
        district: district || undefined,
        maxPrice: maxPrice || undefined,
        tag: tag || undefined,
        openNow: openNow ? true : undefined,
        limit: 50,
      });

      const candidates = res.items;
      if (candidates.length === 0) {
        setSpinning(false);
        setSpinLabel('');
        toast.info(
          'Không có quán nào khớp điều kiện này. Bạn thử bỏ bớt bộ lọc nhé!'
        );
        return;
      }

      const chosen =
        candidates[Math.floor(Math.random() * candidates.length)];

      // Hiệu ứng quay nhanh qua các quán trước khi chốt
      for (let i = 0; i < 10; i++) {
        const preview =
          candidates[Math.floor(Math.random() * candidates.length)];
        setSpinLabel(preview.name);
        await new Promise((r) => setTimeout(r, 75));
      }

      setSpinLabel('');
      setWinner(chosen);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể quay ngẫu nhiên lúc này.'
      );
    } finally {
      setSpinning(false);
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
          className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-stone-600 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
            <Dices className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">
              Hôm nay đi đâu?
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Chọn nhanh tiêu chí rồi để hệ thống quay ngẫu nhiên giúp bạn hết phân vân!
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as Category | '')}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="">Tất cả loại hình</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="">Mọi phường / xã</option>
            {HANOI_WARDS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>

          <select
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="">Mọi ngân sách</option>
            <option value="50000">Dưới 50k</option>
            <option value="100000">Dưới 100k</option>
            <option value="200000">Dưới 200k</option>
          </select>
        </div>

        {filtersMeta?.tags && filtersMeta.tags.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-xs font-semibold text-stone-500">
              Tâm trạng / Vibe:
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setTag('')}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  !tag
                    ? 'bg-amber-600 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
                }`}
              >
                Bất kỳ
              </button>
              {filtersMeta.tags.slice(0, 10).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTag(tag === t.slug ? '' : t.slug)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    tag === t.slug
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
                  }`}
                >
                  #{t.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300">
          <input
            type="checkbox"
            checked={openNow}
            onChange={(e) => setOpenNow(e.target.checked)}
            className="h-4 w-4 rounded accent-amber-600"
          />
          Chỉ chọn quán đang mở cửa lúc này
        </label>

        <div className="mt-4">
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-60"
          >
            <Sparkles className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`} />
            {spinning
              ? 'Đang chọn quán hợp vibe...'
              : winner
                ? 'Quay lại quán khác!'
                : 'Quay ngẫu nhiên ngay!'}
          </button>
        </div>

        {spinning && spinLabel && (
          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-center dark:border-amber-900/50 dark:bg-amber-950/30">
            <p className="text-xs font-semibold text-amber-700 uppercase dark:text-amber-300">
              Đang tìm điểm dừng chân...
            </p>
            <p className="mt-2 truncate text-xl font-extrabold text-stone-900 dark:text-white">
              {spinLabel}
            </p>
          </div>
        )}

        {winner && !spinning && (
          <div className="mt-5 space-y-3 border-t border-stone-200 pt-5 dark:border-stone-800">
            <p className="text-center text-xs font-bold tracking-wide text-emerald-600 uppercase dark:text-emerald-400">
              Chốt kèo hôm nay nhé!
            </p>
            <div className="mx-auto max-w-sm pt-2">
              <PlaceCard place={winner} />
            </div>
            <div className="flex justify-center gap-3 pt-1">
              <Link
                to={`/places/${winner.slug}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 dark:bg-amber-500 dark:text-stone-950"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Xem chi tiết quán
              </Link>
              <button
                type="button"
                onClick={handleSpin}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Quay lại
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
