import { useQuery } from '@tanstack/react-query';

import { fetchBootstrap } from '@/api/endpoints';
import { bootstrapKey } from '@/api/queryClient';
import { useAuthStore } from '@/store/auth';

export function useBootstrap() {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: bootstrapKey,
    queryFn: fetchBootstrap,
    enabled: Boolean(token),
  });
}
