import { create } from 'zustand';
interface GameState {
  started: boolean; fps: number; quality: 'ultra' | 'smooth'; mapMode: boolean;
  set: (p: Partial<GameState>) => void;
}
export const useGame = create<GameState>((set) => ({
  started: false, fps: 0, quality: 'ultra', mapMode: false,
  set: (p) => set(p),
}));
export const BUILD_STAMP = 'Balangoda Stand roads v4 • 2026-12-31 • Babylon.js 9.40';
