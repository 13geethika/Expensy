import { create } from 'zustand';

interface PreferencesState {
  space: 'personal' | 'household';
  selectedHouseholdId: string | null;
  setSpace: (space: 'personal' | 'household') => void;
  setSelectedHouseholdId: (id: string | null) => void;
}

export const usePreferencesStore = create<PreferencesState>((set) => ({
  space: 'household',
  selectedHouseholdId: null,
  setSpace: (space) => set({ space }),
  setSelectedHouseholdId: (selectedHouseholdId) => set({ selectedHouseholdId }),
}));
