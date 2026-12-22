import { createContext } from 'react'

/** Defaults for components rendered without the provider (e.g. in tests): online, nothing pending. */
export const OfflineContext = createContext({
  online: true,
  pendingCount: 0,
  syncing: false,
  syncError: false,
  syncNow: async () => {},
  recordCompletion: async () => null,
  saveModule: async () => {},
  removeModule: async () => {},
  isModuleSaved: async () => false,
  refreshPending: async () => {},
})
