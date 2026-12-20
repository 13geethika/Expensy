import { useMemo } from 'react';

import { useBootstrap } from '@/hooks/useBootstrap';
import { usePreferencesStore } from '@/store/preferences';

export function useFinanceContext() {
  const query = useBootstrap();
  const space = usePreferencesStore((state) => state.space);
  const selectedHouseholdId = usePreferencesStore((state) => state.selectedHouseholdId);
  const setSpace = usePreferencesStore((state) => state.setSpace);
  const setSelectedHouseholdId = usePreferencesStore((state) => state.setSelectedHouseholdId);

  const household = useMemo(() => {
    const households = query.data?.households ?? [];
    return households.find((item) => item.id === selectedHouseholdId) ?? households[0] ?? null;
  }, [query.data?.households, selectedHouseholdId]);

  return { ...query, space: household ? space : 'personal', household, setSpace, setSelectedHouseholdId };
}
