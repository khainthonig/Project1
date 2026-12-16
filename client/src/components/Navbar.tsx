import { Link, NavLink } from 'react-router-dom';
import {
  Coffee,
  Compass,
  Heart,
  LogOut,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, darkMode, toggleDarkMode, logout } = useAuth();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
      isActive
        ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
        : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/85 backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/85">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
            <Coffee className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="text-lg font-bold tracking-tight">
              Gặp tý không
            </span>
            <p className="hidden text-[11px] text-stone-500 sm:block dark:text-stone-400">
              Ăn uống · Cà phê · Vui chơi
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/explore" className={navLinkClass}>
            <Compass className="h-4 w-4" />
            Khám phá
          </NavLink>
          <NavLink to="/submit" className={navLinkClass}>
            <PlusCircle className="h-4 w-4" />
            Góp quán
          </NavLink>
          {user && (
            <NavLink to="/favorites" className={navLinkClass}>
              <Heart className="h-4 w-4" />
              Đã lưu
            </NavLink>
          )}
          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" className={navLinkClass}>
              <ShieldCheck className="h-4 w-4" />
              Quản trị
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/submit"
            className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700 md:hidden"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Góp quán
          </Link>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Chuyển giao diện sáng tối"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 transition hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            {darkMode ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/favorites"
                className="flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 py-1 pr-3 pl-1.5 text-sm font-medium transition hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:hover:bg-stone-800"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-600 text-xs font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[100px] truncate sm:inline">
                  {user.name}
                </span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Đăng xuất"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 text-stone-600 transition hover:bg-rose-50 hover:text-rose-600 dark:border-stone-800 dark:text-stone-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
            >
              <UserIcon className="h-4 w-4" />
              Đăng nhập
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
