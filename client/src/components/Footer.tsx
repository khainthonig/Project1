import { Link } from 'react-router-dom';
import { Coffee } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-stone-200 bg-white py-8 text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-400">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2 font-semibold text-stone-800 dark:text-stone-200">
          <Coffee className="h-4 w-4 text-amber-600" />
          <span>Gặp tý không</span>
        </div>
        <p className="text-center">
          Khám phá quán cà phê, ẩm thực và điểm vui chơi đặc sắc tại Hà Nội.
        </p>
        <div className="flex gap-4">
          <Link to="/explore" className="hover:text-amber-600">
            Khám phá
          </Link>
          <Link to="/auth" className="hover:text-amber-600">
            Tài khoản
          </Link>
        </div>
      </div>
    </footer>
  );
}
