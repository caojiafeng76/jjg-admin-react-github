import type { StateCreator } from 'zustand'
import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

interface State {
  isDarkMode: boolean
}

interface Actions {
  setIsDarkMode: () => void
}

const storeCreator: StateCreator<State & Actions> = set => ({
  isDarkMode: false,

  setIsDarkMode: () => {
    set(state => ({ isDarkMode: !state.isDarkMode }))
  },
})

const persistedStore = persist(storeCreator, {
  name: 'darkMode',
  partialize(state) {
    return { isDarkMode: state.isDarkMode }
  },
})

export const useAppStore = import.meta.env.DEV
  ? create<State & Actions>()(devtools(persistedStore))
  : create<State & Actions>()(persistedStore)
