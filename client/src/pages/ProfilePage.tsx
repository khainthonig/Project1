import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  KeyRound,
  MapPin,
  Pencil,
  PlusCircle,
  User as UserIcon,
} from 'lucide-react';
import { authApi, placesApi } from '../services/api';
import { CATEGORY_LABELS } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';

export function ProfilePage() {
  const { user, isLoading: authLoading, updateUser } = useAuth();
  const toast = useToast();

  const [name, setName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    document.title = 'Trang cá nhân — Gặp tý không';
  }, []);

  useEffect(() => {
    if (user?.name) {
      setName(user.name);
    }
  }, [user?.name]);

  const { data: myPlacesData, isLoading: loadingMyPlaces } = useQuery({
    queryKey: ['places', 'my'],
    queryFn: placesApi.myPlaces,
    enabled: Boolean(user),
    retry: 1,
  });

  const myPlaces = myPlacesData?.items ?? [];

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (name.trim().length < 2) {
      toast.error('Tên hiển thị phải có ít nhất 2 ký tự.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      toast.error('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword && !currentPassword) {
      toast.error('Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await authApi.updateMe({
        name: name.trim(),
        currentPassword: newPassword ? currentPassword : undefined,
        newPassword: newPassword || undefined,
      });
      updateUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      toast.success(res.message || 'Đã cập nhật thông tin tài khoản.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể cập nhật tài khoản.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-stone-500">
        Đang tải thông tin tài khoản...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <UserIcon className="mx-auto h-10 w-10 text-amber-600" />
        <h1 className="mt-3 text-xl font-bold">Bạn chưa đăng nhập</h1>
        <p className="mt-1 text-sm text-stone-500">
          Đăng nhập để quản lý thông tin cá nhân và xem các quán bạn đã góp.
        </p>
        <Link
          to="/auth"
          className="mt-5 inline-flex items-center rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
        >
          Đăng nhập ngay
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-600 text-2xl font-extrabold text-white shadow-sm">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">
              {user.name}
            </h1>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {user.email} ·{' '}
              {user.role === 'ADMIN' ? 'Quản trị viên' : 'Thành viên'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/favorites"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Heart className="h-4 w-4 text-rose-500" />
            Quán đã lưu
          </Link>
          <Link
            to="/submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700"
          >
            <PlusCircle className="h-4 w-4" />
            Góp quán mới
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Form cập nhật thông tin */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-1 dark:border-stone-800 dark:bg-stone-900"
        >
          <h2 className="flex items-center gap-2 text-base font-bold">
            <UserIcon className="h-4 w-4 text-amber-600" />
            Thông tin tài khoản
          </h2>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
              Tên hiển thị
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>

          <div className="border-t border-stone-100 pt-4 dark:border-stone-800">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300">
              <KeyRound className="h-3.5 w-3.5 text-amber-600" />
              Đổi mật khẩu (bỏ trống nếu không đổi)
            </p>
            <div className="space-y-2.5">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Mật khẩu hiện tại"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
          >
            {savingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </form>

        {/* Danh sách quán đã góp */}
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white lg:col-span-2 dark:border-stone-800 dark:bg-stone-900">
          <div className="border-b border-stone-200 px-5 py-4 dark:border-stone-800">
            <h2 className="flex items-center gap-2 font-bold">
              <MapPin className="h-4 w-4 text-amber-600" />
              Quán tôi đã góp ({myPlaces.length})
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Theo dõi trạng thái duyệt và chỉnh sửa nhanh các địa điểm bạn đã gửi.
            </p>
          </div>

          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {loadingMyPlaces ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="flex gap-3 px-5 py-4">
                  <div className="h-16 w-20 animate-pulse rounded-xl bg-stone-200 dark:bg-stone-800" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                    <div className="h-3 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                  </div>
                </div>
              ))
            ) : myPlaces.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm text-stone-500">
                  Bạn chưa góp địa điểm nào.
                </p>
                <Link
                  to="/submit"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-600 hover:underline"
                >
                  <PlusCircle className="h-4 w-4" />
                  Góp quán đầu tiên ngay
                </Link>
              </div>
            ) : (
              myPlaces.map((place) => {
                const isPending = place.status === 'PENDING';
                return (
                  <div
                    key={place.id}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 gap-3.5">
                      {place.images[0] ? (
                        <img
                          src={optimizeCloudinaryUrl(place.images[0], 240)}
                          alt={place.name}
                          className="h-16 w-20 shrink-0 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-[11px] text-stone-400 dark:bg-stone-800">
                          Chưa có ảnh
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              isPending
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            }`}
                          >
                            {isPending ? (
                              <Clock className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            {isPending ? 'Chờ duyệt' : 'Đã duyệt'}
                          </span>
                          <span className="text-[11px] font-medium text-stone-500">
                            {CATEGORY_LABELS[place.category]}
                          </span>
                        </div>
                        <h3 className="truncate text-sm font-bold">
                          {place.name}
                        </h3>
                        <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                          {place.district} · {place.address}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        to={`/places/${place.slug}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Xem
                      </Link>
                      <Link
                        to={`/places/${place.slug}/edit`}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Sửa
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
