import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Coffee,
  Compass,
  Heart,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, darkMode, toggleDarkMode, logout } = useAuth();
  const { pathname } = useLocation();
  const [hidden, setHidden] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY <= 60) {
        setHidden(false);
      } else if (currentY > lastScrollY.current + 6) {
        setHidden(true);
      } else if (currentY < lastScrollY.current - 6) {
        setHidden(false);
      }
      lastScrollY.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition whitespace-nowrap ${
      isActive
        ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
        : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-white'
    }`;

  const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
      isActive
        ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
        : 'text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800'
    }`;

  return (
    <header
      className={`sticky top-0 z-40 border-b border-stone-200/80 bg-white/90 backdrop-blur-md transition-transform duration-300 ease-out dark:border-stone-800 dark:bg-stone-950/90 ${
        hidden && !mobileOpen ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
            <Coffee className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="whitespace-nowrap text-base font-bold tracking-tight sm:text-lg">
              Gặp tý không
            </span>
            <p className="hidden text-[11px] text-stone-500 sm:block dark:text-stone-400">
              Ăn uống · Cà phê · Vui chơi
            </p>
          </div>
        </Link>

        {/* Menu desktop */}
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

          {/* Tài khoản desktop */}
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <Link
                  to="/favorites"
                  className="flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 py-1 pr-3 pl-1.5 text-sm font-medium transition hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:hover:bg-stone-800"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-600 text-xs font-bold text-white">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[100px] truncate">{user.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  title="Đăng xuất"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 text-stone-600 transition hover:bg-rose-50 hover:text-rose-600 dark:border-stone-800 dark:text-stone-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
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

          {/* Nút menu 3 gạch trên mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={mobileOpen}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 transition hover:bg-stone-100 md:hidden dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Dropdown menu trên mobile */}
      {mobileOpen && (
        <div className="border-t border-stone-200/80 bg-white/95 px-4 pt-2 pb-4 backdrop-blur-md md:hidden dark:border-stone-800 dark:bg-stone-950/95">
          <nav className="flex flex-col gap-1">
            <NavLink
              to="/explore"
              onClick={() => setMobileOpen(false)}
              className={mobileLinkClass}
            >
              <Compass className="h-4 w-4 text-amber-600" />
              Khám phá
            </NavLink>
            <NavLink
              to="/submit"
              onClick={() => setMobileOpen(false)}
              className={mobileLinkClass}
            >
              <PlusCircle className="h-4 w-4 text-amber-600" />
              Góp quán
            </NavLink>
            {user && (
              <NavLink
                to="/favorites"
                onClick={() => setMobileOpen(false)}
                className={mobileLinkClass}
              >
                <Heart className="h-4 w-4 text-amber-600" />
                Đã lưu
              </NavLink>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className={mobileLinkClass}
              >
                <ShieldCheck className="h-4 w-4 text-amber-600" />
                Quản trị
              </NavLink>
            )}
          </nav>

          <div className="mt-3 border-t border-stone-200 pt-3 dark:border-stone-800">
            {user ? (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-600 text-xs font-bold text-white">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="leading-tight">
                    <p className="text-sm font-semibold">{user.name}</p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {user.role === 'ADMIN' ? 'Quản trị viên' : 'Thành viên'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Đăng xuất
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
              >
                <UserIcon className="h-4 w-4" />
                Đăng nhập / Đăng ký
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
