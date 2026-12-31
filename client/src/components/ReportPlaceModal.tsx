import { type FormEvent, useState } from 'react';
import { Flag, X } from 'lucide-react';
import { placesApi } from '../services/api';
import { REPORT_REASON_LABELS, type ReportReason } from '../types';
import { useToast } from '../context/ToastContext';

interface ReportPlaceModalProps {
  open: boolean;
  placeId: string;
  placeName: string;
  onClose: () => void;
}

const REASONS = Object.keys(REPORT_REASON_LABELS) as ReportReason[];

export function ReportPlaceModal({
  open,
  placeId,
  placeName,
  onClose,
}: ReportPlaceModalProps) {
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason>('WRONG_HOURS');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await placesApi.report(placeId, {
        reason,
        details: details.trim() || undefined,
      });
      toast.success(res.message);
      setDetails('');
      setReason('WRONG_HOURS');
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể gửi báo lỗi lúc này.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={() => !submitting && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-stone-800 dark:bg-stone-900"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Đóng"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <Flag className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-base font-bold">Báo lỗi thông tin quán</h3>
            <p className="text-xs text-stone-500">{placeName}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300">
            Vấn đề gặp phải
          </label>
          <div className="grid gap-1.5">
            {REASONS.map((r) => (
              <label
                key={r}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                  reason === r
                    ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'border-stone-200 hover:bg-stone-50 dark:border-stone-700 dark:hover:bg-stone-800/60'
                }`}
              >
                <input
                  type="radio"
                  name="reportReason"
                  value={r}
                  checked={reason === r}
                  onChange={() => setReason(r)}
                  className="accent-rose-600"
                />
                {REPORT_REASON_LABELS[r]}
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
            Ghi chú thêm (không bắt buộc)
          </label>
          <textarea
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={500}
            placeholder="VD: Quán đã chuyển sang số 25, mở cửa từ 8h sáng..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-rose-400 dark:border-stone-700 dark:bg-stone-950"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
          >
            {submitting ? 'Đang gửi...' : 'Gửi báo lỗi'}
          </button>
        </div>
      </form>
    </div>
  );
}
