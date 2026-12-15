import { useMutation, useQueryClient } from '@tanstack/react-query';
import { favoritesApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import type { Place } from '../types';

export function useToggleFavorite() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: (placeId: string) => favoritesApi.toggle(placeId),
    onMutate: async (placeId: string) => {
      await queryClient.cancelQueries({ queryKey: ['favorites'] });
      const previous = queryClient.getQueryData<{ items: Place[] }>([
        'favorites',
      ]);

      queryClient.setQueryData<{ items: Place[] }>(['favorites'], (old) => {
        const items = old?.items ?? [];
        const exists = items.some((item) => item.id === placeId);
        if (exists) {
          return { items: items.filter((item) => item.id !== placeId) };
        }
        return {
          items: [...items, { id: placeId } as Place],
        };
      });

      return { previous };
    },
    onError: (err: Error, _placeId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['favorites'], context.previous);
      }
      toast.error(
        err.message || 'Không thể cập nhật yêu thích, vui lòng thử lại.'
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });
}
