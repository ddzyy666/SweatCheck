import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

import { STORAGE_KEYS } from "@/lib/constants"

interface UIState {
  inviteCode: string | null
  setInviteCode: (code: string) => void
  clearInviteCode: () => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      inviteCode: null,
      setInviteCode: (code) => set({ inviteCode: code }),
      clearInviteCode: () => set({ inviteCode: null }),
    }),
    {
      name: STORAGE_KEYS.UI,
      storage: createJSONStorage(() => localStorage),
    }
  )
)
