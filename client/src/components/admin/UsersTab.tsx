import { Search, Shield, Trash2 } from 'lucide-react';
import type { AdminUserItem, Role } from '../../types';

interface UsersTabProps {
  users: AdminUserItem[];
  currentUserId: string;
  loading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  onUpdateRole: (id: string, role: Role) => void;
  onDelete: (id: string) => void;
}

export function UsersTab({
  users,
  currentUserId,
  loading,
  search,
  onSearchChange,
  onUpdateRole,
  onDelete,
}: UsersTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 dark:border-stone-800 dark:bg-stone-900">
        <Search className="h-4 w-4 text-stone-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm tài khoản theo tên hoặc email..."
          className="w-full bg-transparent text-sm outline-none"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <div className="border-b border-stone-200 px-6 py-4 dark:border-stone-800">
          <h2 className="font-bold">Danh sách tài khoản ({users.length})</h2>
        </div>
        <div className="divide-y divide-stone-100 dark:divide-stone-800">
          {loading ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-4 px-6 py-4"
              >
                <div className="w-1/2 space-y-2">
                  <div className="h-4 w-1/2 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                </div>
                <div className="h-8 w-24 animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
              </div>
            ))
          ) : users.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-stone-500">
              Không tìm thấy tài khoản nào.
            </p>
          ) : (
            users.map((acc) => {
              const isSelf = acc.id === currentUserId;
              return (
                <div
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{acc.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          acc.role === 'ADMIN'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                            : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
                        }`}
                      >
                        {acc.role}
                      </span>
                      {isSelf && (
                        <span className="text-xs text-stone-400">(Bạn)</span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500">
                      {acc.email} · {acc._count.reviews} bài viết ·{' '}
                      {acc._count.favorites} đã lưu
                    </p>
                  </div>

                  {!isSelf && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRole(
                            acc.id,
                            acc.role === 'ADMIN' ? 'USER' : 'ADMIN'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                      >
                        <Shield className="h-3.5 w-3.5 text-amber-600" />
                        {acc.role === 'ADMIN'
                          ? 'Hạ xuống USER'
                          : 'Nâng lên ADMIN'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(acc.id)}
                        className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        title="Xóa tài khoản"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
