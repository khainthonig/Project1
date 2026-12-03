import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { favoritesApi } from '../services/api';
import { PlaceCard } from '../components/PlaceCard';
import { useAuth } from '../context/AuthContext';

export function FavoritesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.list,
    enabled: Boolean(user),
  });

  const toggleFav = useMutation({
    mutationFn: favoritesApi.toggle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <Heart className="mx-auto h-10 w-10 text-stone-400" />
        <h1 className="mt-3 text-xl font-bold">
          Đăng nhập để xem danh sách đã lưu
        </h1>
        <Link
          to="/auth"
          className="mt-4 inline-block rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Đăng nhập ngay
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-extrabold tracking-tight sm:text-3xl">
        Địa điểm yêu thích của bạn
      </h1>

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
            />
          ))}
        </div>
      ) : data && data.items.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {data.items.map((place) => (
            <PlaceCard
              key={place.id}
              place={place}
              isFavorited
              onToggleFavorite={(id) => toggleFav.mutate(id)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center dark:border-stone-800 dark:bg-stone-900">
          <p className="text-stone-500">
            Bạn chưa lưu địa điểm nào. Hãy khám phá và nhấn biểu tượng trái tim
            nhé!
          </p>
          <Link
            to="/explore"
            className="mt-4 inline-block rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white"
          >
            Khám phá ngay
          </Link>
        </div>
      )}
    </div>
  );
}
