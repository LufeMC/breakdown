import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {
  // Update tray badge count
  updateTrayBadge: (count: number): void => {
    ipcRenderer.send('update-tray-badge', count)
  },

  // Listen for navigation requests from tray menu
  onNavigate: (callback: (path: string) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, path: string): void => {
      callback(path)
    }
    ipcRenderer.on('navigate', handler)
    // Return cleanup function
    return () => {
      ipcRenderer.removeListener('navigate', handler)
    }
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-expect-error TypeScript doesn't recognize window.electron
  window.electron = electronAPI
  // @ts-expect-error TypeScript doesn't recognize window.api
  window.api = api
}
