import { ElectronAPI } from '@electron-toolkit/preload'

export interface BreakdownAPI {
  updateTrayBadge: (count: number) => void
  onNavigate: (callback: (path: string) => void) => () => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: BreakdownAPI
  }
}
