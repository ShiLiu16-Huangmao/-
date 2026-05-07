import { create } from 'zustand';
import type { BroadcastState } from '../../shared/types/models.js';

interface BroadcastStore {
  state: BroadcastState | null;
  connected: boolean;
  error: string | null;
  setState: (state: BroadcastState) => void;
  setConnected: (v: boolean) => void;
  setError: (e: string | null) => void;
}

export const useBroadcastStore = create<BroadcastStore>((set) => ({
  state: null,
  connected: false,
  error: null,
  setState: (state) => set({ state }),
  setConnected: (connected) => set({ connected }),
  setError: (error) => set({ error }),
}));
