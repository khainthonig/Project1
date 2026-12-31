import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ThemeSeasonProvider } from './context/ThemeSeasonContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ChatbotWidget } from './components/ChatbotWidget';
import { FestiveBackground } from './components/FestiveBackground';
import { HomePage } from './pages/HomePage';

const ExplorePage = lazy(() =>
  import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage }))
);
const PlaceDetailPage = lazy(() =>
  import('./pages/PlaceDetailPage').then((m) => ({
    default: m.PlaceDetailPage,
  }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const FavoritesPage = lazy(() =>
  import('./pages/FavoritesPage').then((m) => ({ default: m.FavoritesPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const SubmitPlacePage = lazy(() =>
  import('./pages/SubmitPlacePage').then((m) => ({
    default: m.SubmitPlacePage,
  }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      refetchOnWindowFocus: false,
    },
  },
});

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PageLoadingFallback() {
  return (
    <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-20">
      <div className="flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-white/90 px-5 py-3 text-sm font-medium text-stone-600 shadow-xs dark:border-stone-800 dark:bg-stone-900/90 dark:text-stone-300">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-amber-600 border-t-transparent" />
        Đang tải trang...
      </div>
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeSeasonProvider>
          <ToastProvider>
            <BrowserRouter>
              <ScrollToTop />
              <div className="relative flex min-h-screen flex-col bg-stone-50 text-stone-900 transition-colors dark:bg-stone-950 dark:text-stone-100">
                <FestiveBackground />
                <Navbar />
                <main className="relative z-10 flex-1">
                  <Suspense fallback={<PageLoadingFallback />}>
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/explore" element={<ExplorePage />} />
                      <Route path="/places/:slug" element={<PlaceDetailPage />} />
                      <Route
                        path="/places/:slug/edit"
                        element={<SubmitPlacePage />}
                      />
                      <Route path="/auth" element={<AuthPage />} />
                      <Route path="/favorites" element={<FavoritesPage />} />
                      <Route path="/profile" element={<ProfilePage />} />
                      <Route path="/submit" element={<SubmitPlacePage />} />
                      <Route path="/admin" element={<AdminPage />} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </Suspense>
                </main>
                <Footer />
                <ChatbotWidget />
              </div>
            </BrowserRouter>
          </ToastProvider>
        </ThemeSeasonProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
