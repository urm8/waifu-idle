const { app, BrowserWindow, Tray, Menu, screen, ipcMain, nativeImage } = require('electron');
const path = require('path');

let mainWindow;
let tray;

function getLoadURL() {
  const distIndex = path.join(__dirname, '..', 'dist', 'index.html');
  try {
    require('fs').accessSync(distIndex);
    return `file://${distIndex}`;
  } catch {
    return 'http://localhost:5173';
  }
}

function createWindow() {
  const { width: screenW, height: screenH } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: 220,
    height: 340,
    x: screenW - 240,
    y: screenH - 360,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.loadURL(getLoadURL());
  mainWindow.on('closed', () => { mainWindow = null; });
  setupMouseForwarding();
}

function setupMouseForwarding() {
  setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const point = screen.getCursorScreenPoint();
    const bounds = mainWindow.getBounds();
    mainWindow.webContents.send('mouse-move', {
      x: point.x - bounds.x,
      y: point.y - bounds.y,
    });
  }, 50);
}

function createTray() {
  tray = new Tray(nativeImage.createEmpty());
  tray.setToolTip('Waifu Idle');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show / Hide', click: () => {
      if (!mainWindow) return;
      mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    }},
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

ipcMain.handle('get-mouse-position', () => screen.getCursorScreenPoint());

app.whenReady().then(() => { createWindow(); createTray(); });
app.on('window-all-closed', () => app.quit());
