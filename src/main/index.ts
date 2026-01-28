import { app, shell, BrowserWindow, Tray, Menu, nativeImage, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let inProgressCount = 0
let isQuitting = false

// Create a simple tray icon (16x16 purple circle - representing Breakdown app)
function createTrayIcon(): Electron.NativeImage {
  // Create a simple 16x16 icon using nativeImage
  // This creates a small purple/lavender circle that works on all platforms
  const size = 16
  const canvas = Buffer.alloc(size * size * 4) // RGBA

  // Draw a filled circle in lavender color (#9370DB - medium purple)
  const centerX = size / 2
  const centerY = size / 2
  const radius = 6

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - centerX + 0.5
      const dy = y - centerY + 0.5
      const distance = Math.sqrt(dx * dx + dy * dy)

      const idx = (y * size + x) * 4
      if (distance <= radius) {
        // Lavender/purple color
        canvas[idx] = 147 // R
        canvas[idx + 1] = 112 // G
        canvas[idx + 2] = 219 // B
        canvas[idx + 3] = 255 // A
      } else if (distance <= radius + 0.5) {
        // Anti-aliased edge
        const alpha = Math.max(0, Math.min(255, (radius + 0.5 - distance) * 255))
        canvas[idx] = 147
        canvas[idx + 1] = 112
        canvas[idx + 2] = 219
        canvas[idx + 3] = alpha
      } else {
        // Transparent
        canvas[idx] = 0
        canvas[idx + 1] = 0
        canvas[idx + 2] = 0
        canvas[idx + 3] = 0
      }
    }
  }

  return nativeImage.createFromBuffer(canvas, { width: size, height: size })
}

function createTrayContextMenu(): Electron.Menu {
  return Menu.buildFromTemplate([
    {
      label: 'My Day',
      click: (): void => {
        if (mainWindow) {
          mainWindow.show()
          mainWindow.webContents.send('navigate', '/my-day')
        }
      }
    },
    {
      label: 'Open Kanban',
      click: (): void => {
        if (mainWindow) {
          mainWindow.show()
          mainWindow.webContents.send('navigate', '/')
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: (): void => {
        isQuitting = true
        app.quit()
      }
    }
  ])
}

function createTray(): void {
  const icon = createTrayIcon()
  tray = new Tray(icon)

  tray.setToolTip('Breakdown')
  tray.setContextMenu(createTrayContextMenu())

  // Click on tray icon restores window
  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.focus()
      } else {
        mainWindow.show()
      }
    }
  })

  // Set initial badge (if supported)
  updateTrayBadge(inProgressCount)
}

function updateTrayBadge(count: number): void {
  inProgressCount = count

  if (!tray) return

  // Update tooltip with count
  const tooltip = count > 0 ? `Breakdown - ${count} in progress` : 'Breakdown'
  tray.setToolTip(tooltip)

  // On macOS, we can set the dock badge
  if (process.platform === 'darwin') {
    app.dock.setBadge(count > 0 ? String(count) : '')
  }

  // On Windows, we could use overlay icons or flash the taskbar
  // For now, the tooltip update works across platforms
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  // Minimize to tray instead of closing (except on explicit quit)
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer based on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// IPC handlers for tray updates
ipcMain.on('update-tray-badge', (_event, count: number) => {
  updateTrayBadge(count)
})

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.breakdown.app')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()
  createTray()

  app.on('activate', () => {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    } else if (mainWindow) {
      mainWindow.show()
    }
  })
})

// Track when app is quitting to allow window close
app.on('before-quit', () => {
  isQuitting = true
})

// Quit when all windows are closed, except on macOS.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
