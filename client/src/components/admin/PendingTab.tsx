import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
  Trash2,
} from 'lucide-react';
import { CATEGORY_LABELS, type Place } from '../../types';

interface PendingTabProps {
  pendingPlaces: Place[];
  loading: boolean;
  selectedIds: string[];
  onChangeSelectedIds: (next: string[] | ((prev: string[]) => string[])) => void;
  onApprove: (id: string) => void;
  approving: boolean;
  onBulkApprove: (ids: string[]) => void;
  bulkApproving: boolean;
  onRequestBulkDelete: () => void;
  bulkDeleting: boolean;
  onEdit: (place: Place) => void;
  onRequestDelete: (place: Place) => void;
}

export function PendingTab({
  pendingPlaces,
  loading,
  selectedIds,
  onChangeSelectedIds,
  onApprove,
  approving,
  onBulkApprove,
  bulkApproving,
  onRequestBulkDelete,
  bulkDeleting,
  onEdit,
  onRequestDelete,
}: PendingTabProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
      <div className="border-b border-stone-200 px-6 py-4 dark:border-stone-800">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-bold">
              <Clock className="h-4 w-4 text-amber-600" />
              Địa điểm khách chưa đăng nhập gửi lên ({pendingPlaces.length})
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Kiểm tra thông tin rồi bấm Duyệt &amp; Đăng để hiển thị công khai,
              hoặc chỉnh sửa / xóa nếu chưa phù hợp.
            </p>
          </div>
          {pendingPlaces.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 select-none hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200">
                <input
                  type="checkbox"
                  checked={
                    pendingPlaces.length > 0 &&
                    selectedIds.length === pendingPlaces.length
                  }
                  onChange={(e) =>
                    onChangeSelectedIds(
                      e.target.checked ? pendingPlaces.map((p) => p.id) : []
                    )
                  }
                  className="h-4 w-4 rounded accent-amber-600"
                />
                Chọn tất cả
              </label>
              {selectedIds.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={bulkApproving}
                    onClick={() => onBulkApprove(selectedIds)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {bulkApproving
                      ? 'Đang duyệt...'
                      : `Duyệt đã chọn (${selectedIds.length})`}
                  </button>
                  <button
                    type="button"
                    disabled={bulkDeleting}
                    onClick={onRequestBulkDelete}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa đã chọn ({selectedIds.length})
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="divide-y divide-stone-100 dark:divide-stone-800">
        {loading ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="space-y-2 px-6 py-5">
              <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
            </div>
          ))
        ) : pendingPlaces.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-stone-500">
            Không có bài viết nào đang chờ duyệt.
          </p>
        ) : (
          pendingPlaces.map((place) => {
            const isSelected = selectedIds.includes(place.id);
            const spaceThumbs = (place.images ?? []).slice(0, 3);
            const menuThumbs = (place.menuImages ?? []).slice(0, 3);

            return (
              <div
                key={place.id}
                className={`flex flex-col gap-4 px-6 py-5 transition md:flex-row md:items-start md:justify-between ${
                  isSelected ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                }`}
              >
                <div className="flex flex-1 gap-3.5">
                  <div className="pt-1">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) =>
                        onChangeSelectedIds((prev) =>
                          e.target.checked
                            ? Array.from(new Set([...prev, place.id]))
                            : prev.filter((id) => id !== place.id)
                        )
                      }
                      aria-label={`Chọn ${place.name}`}
                      className="h-4 w-4 cursor-pointer rounded accent-amber-600"
                    />
                  </div>
                  {place.images[0] ? (
                    <img
                      src={place.images[0]}
                      alt={place.name}
                      className="h-20 w-24 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-xs text-stone-400 dark:bg-stone-800">
                      Chưa có ảnh
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        {CATEGORY_LABELS[place.category]}
                      </span>
                      <h3 className="text-base font-bold">{place.name}</h3>
                      {place.branches && place.branches.length > 1 && (
                        <span className="text-xs font-medium text-amber-600">
                          ({place.branches.length} cơ sở)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-600 dark:text-stone-400">
                      {place.district} · {place.address}
                    </p>
                    <p className="text-xs text-stone-500">
                      Giá:{' '}
                      {place.priceMin != null || place.priceMax != null
                        ? `${(place.priceMin ?? 0).toLocaleString('vi-VN')}đ - ${(place.priceMax ?? 0).toLocaleString('vi-VN')}đ`
                        : 'Chưa rõ'}{' '}
                      · Giờ mở:{' '}
                      {place.openingSlots ||
                        `${place.openTime || '?'} - ${place.closeTime || '?'}`}
                      {place.createdAt &&
                        ` · Gửi lúc ${new Date(place.createdAt).toLocaleString('vi-VN')}`}
                    </p>
                    <p className="line-clamp-3 text-sm text-stone-700 dark:text-stone-300">
                      {place.description}
                    </p>
                    {(spaceThumbs.length > 0 || menuThumbs.length > 0) && (
                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-medium text-stone-500">
                            Không gian ({place.images?.length ?? 0}):
                          </span>
                          {spaceThumbs.map((url, idx) => (
                            <a
                              key={`sp-${idx}`}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              title="Mở ảnh không gian"
                            >
                              <img
                                src={url}
                                alt={`${place.name} không gian ${idx + 1}`}
                                loading="lazy"
                                className="h-12 w-12 rounded-lg border border-stone-200 object-cover transition hover:opacity-80 dark:border-stone-700"
                              />
                            </a>
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-medium text-stone-500">
                            Menu ({place.menuImages?.length ?? 0}):
                          </span>
                          {menuThumbs.length > 0 ? (
                            menuThumbs.map((url, idx) => (
                              <a
                                key={`mn-${idx}`}
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                title="Mở ảnh menu"
                              >
                                <img
                                  src={url}
                                  alt={`${place.name} menu ${idx + 1}`}
                                  loading="lazy"
                                  className="h-12 w-12 rounded-lg border border-stone-200 object-cover transition hover:opacity-80 dark:border-stone-700"
                                />
                              </a>
                            ))
                          ) : (
                            <span className="text-[11px] text-amber-600">
                              Chưa có
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                    {place.tags && place.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {place.tags.map((t) => (
                          <span
                            key={t.id}
                            className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                          >
                            #{t.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={approving}
                    onClick={() => onApprove(place.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Duyệt &amp; Đăng
                  </button>
                  <Link
                    to={`/places/${place.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Xem
                  </Link>
                  <button
                    type="button"
                    onClick={() => onEdit(place)}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:border-amber-500 hover:text-amber-700 dark:border-stone-700 dark:text-stone-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(place)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
