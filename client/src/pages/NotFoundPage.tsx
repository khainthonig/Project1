import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Home, MapPinOff } from 'lucide-react';

export function NotFoundPage() {
  useEffect(() => {
    const prev = document.title;
    document.title = 'Không tìm thấy trang (404) — Gặp tý không';
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center sm:px-6">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
        <MapPinOff className="h-8 w-8" />
      </div>
      <p className="mt-5 text-sm font-bold tracking-widest text-amber-600 uppercase dark:text-amber-400">
        Lỗi 404
      </p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
        Trang này không tồn tại
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
        Có thể đường dẫn đã bị thay đổi hoặc địa điểm bạn tìm không còn trên hệ thống. Hãy quay lại trang chủ hoặc khám phá các quán hay ở Hà Nội nhé!
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
        >
          <Home className="h-4 w-4" />
          Về trang chủ
        </Link>
        <Link
          to="/explore"
          className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-5 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
        >
          <Compass className="h-4 w-4 text-amber-600" />
          Khám phá địa điểm
        </Link>
      </div>
    </div>
  );
}
