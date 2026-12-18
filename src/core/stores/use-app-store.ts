'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AppStoreState {
  activeWorkspaceId: string | null;
  sidebarOpen: boolean;
  commandPaletteOpen: boolean;
  setActiveWorkspaceId: (workspaceId: string | null) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
}

export const useAppStore = create<AppStoreState>()(
  persist(
    (set) => ({
      activeWorkspaceId: null,
      sidebarOpen: true,
      commandPaletteOpen: false,
      setActiveWorkspaceId: (workspaceId) =>
        set({ activeWorkspaceId: workspaceId }),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebar: () =>
        set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
    }),
    {
      name: 'modular-hub-app-state',
      partialize: (state) => ({
        activeWorkspaceId: state.activeWorkspaceId,
        sidebarOpen: state.sidebarOpen,
      }),
    },
  ),
);
