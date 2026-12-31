import { Link } from 'react-router-dom';
import { CheckCircle2, Flag, Pencil, Trash2 } from 'lucide-react';
import {
  REPORT_REASON_LABELS,
  type AdminReportItem,
  type ReportStatus,
} from '../../types';

interface ReportsTabProps {
  reports: AdminReportItem[];
  loading: boolean;
  filter: 'OPEN' | 'RESOLVED' | 'ALL';
  onFilterChange: (next: 'OPEN' | 'RESOLVED' | 'ALL') => void;
  onUpdateStatus: (id: string, status: ReportStatus) => void;
  onDelete: (id: string) => void;
}

export function ReportsTab({
  reports,
  loading,
  filter,
  onFilterChange,
  onUpdateStatus,
  onDelete,
}: ReportsTabProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
      <div className="flex flex-col justify-between gap-3 border-b border-stone-200 px-6 py-4 sm:flex-row sm:items-center dark:border-stone-800">
        <div>
          <h2 className="flex items-center gap-2 font-bold">
            <Flag className="h-4 w-4 text-rose-500" />
            Báo lỗi thông tin quán ({reports.length})
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Kiểm tra phản ánh từ người dùng về quán đóng cửa, sai giờ, địa chỉ
            hoặc giá.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-1 text-xs font-semibold dark:border-stone-700 dark:bg-stone-800">
          {([
            { id: 'OPEN', label: 'Chưa xử lý' },
            { id: 'RESOLVED', label: 'Đã xử lý' },
            { id: 'ALL', label: 'Tất cả' },
          ] as const).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={`rounded-lg px-3 py-1 transition ${
                filter === f.id
                  ? 'bg-amber-600 text-white'
                  : 'text-stone-600 hover:bg-stone-200/70 dark:text-stone-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-stone-100 dark:divide-stone-800">
        {loading ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="space-y-2 px-6 py-4">
              <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
            </div>
          ))
        ) : reports.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-stone-500">
            Không có báo lỗi nào ở trạng thái này.
          </p>
        ) : (
          reports.map((rep) => (
            <div
              key={rep.id}
              className="flex flex-col gap-3 px-6 py-4 md:flex-row md:items-start md:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      rep.status === 'OPEN'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {rep.status === 'OPEN' ? 'Chưa xử lý' : 'Đã xử lý'}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    {REPORT_REASON_LABELS[rep.reason]}
                  </span>
                  <Link
                    to={`/places/${rep.place.slug}`}
                    target="_blank"
                    className="text-sm font-bold text-stone-900 hover:text-amber-600 dark:text-stone-100"
                  >
                    {rep.place.name}
                  </Link>
                </div>
                <p className="text-xs text-stone-500">
                  {rep.place.district} · {rep.place.address}
                </p>
                {rep.details && (
                  <p className="text-sm text-stone-700 dark:text-stone-300">
                    “{rep.details}”
                  </p>
                )}
                <p className="text-[11px] text-stone-400">
                  Gửi bởi{' '}
                  {rep.user ? `${rep.user.name} (${rep.user.email})` : 'Khách'}{' '}
                  · {new Date(rep.createdAt).toLocaleString('vi-VN')}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateStatus(
                      rep.id,
                      rep.status === 'OPEN' ? 'RESOLVED' : 'OPEN'
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    rep.status === 'OPEN'
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border border-stone-200 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {rep.status === 'OPEN' ? 'Đã xử lý' : 'Mở lại'}
                </button>
                <Link
                  to={`/places/${rep.place.slug}/edit`}
                  className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-amber-500 hover:text-amber-700 dark:border-stone-700 dark:text-stone-200"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Sửa quán
                </Link>
                <button
                  type="button"
                  onClick={() => onDelete(rep.id)}
                  className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  title="Xóa báo lỗi"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
