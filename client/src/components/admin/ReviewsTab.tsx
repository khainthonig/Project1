import { Link } from 'react-router-dom';
import { Search, Star, Trash2 } from 'lucide-react';
import type { AdminReviewItem } from '../../types';

interface ReviewsTabProps {
  reviews: AdminReviewItem[];
  loading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  onDelete: (id: string) => void;
}

export function ReviewsTab({
  reviews,
  loading,
  search,
  onSearchChange,
  onDelete,
}: ReviewsTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 dark:border-stone-800 dark:bg-stone-900">
        <Search className="h-4 w-4 text-stone-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm theo nội dung bài viết, tên người dùng hoặc tên địa điểm..."
          className="w-full bg-transparent text-sm outline-none"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <div className="border-b border-stone-200 px-6 py-4 dark:border-stone-800">
          <h2 className="font-bold">Bài viết đánh giá ({reviews.length})</h2>
        </div>
        <div className="divide-y divide-stone-100 dark:divide-stone-800">
          {loading ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="space-y-2 px-6 py-4">
                <div className="h-4 w-1/2 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                <div className="h-3.5 w-4/5 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                <div className="h-3 w-28 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
              </div>
            ))
          ) : reviews.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-stone-500">
              Chưa có bài viết đánh giá nào.
            </p>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="flex items-start justify-between gap-4 px-6 py-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold">{rev.user.name}</span>
                    <span className="text-xs text-stone-400">
                      ({rev.user.email})
                    </span>
                    <span className="text-stone-400">·</span>
                    <Link
                      to={`/places/${rev.place.slug}`}
                      className="font-medium text-amber-600 hover:underline"
                    >
                      {rev.place.name}
                    </Link>
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-500">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {rev.rating}
                    </span>
                  </div>
                  <p className="text-sm text-stone-700 dark:text-stone-300">
                    {rev.comment}
                  </p>
                  <p className="text-xs text-stone-400">
                    {new Date(rev.createdAt).toLocaleString('vi-VN')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(rev.id)}
                  className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  title="Xóa bài viết"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
