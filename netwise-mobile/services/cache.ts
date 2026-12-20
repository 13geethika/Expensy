import { queryClient, bootstrapKey } from '@/api/queryClient';
import type { BootstrapPayload } from '@/types/finance';

export function updateBootstrap(payload: BootstrapPayload): void {
  queryClient.setQueryData(bootstrapKey, payload);
}
