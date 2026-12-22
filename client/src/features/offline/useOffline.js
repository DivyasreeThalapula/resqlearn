import { useContext } from 'react'
import { OfflineContext } from './OfflineContext'

export const useOffline = () => useContext(OfflineContext)
