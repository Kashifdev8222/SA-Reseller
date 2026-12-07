import { useQuery } from '@tanstack/react-query';
import { fetchMe } from './api';
import { useSession } from './session';

export function useAccount() {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ['me', userId],
    queryFn: fetchMe,
    enabled: Boolean(userId),
    staleTime: 30_000,
  });
}
