const { app, BrowserWindow, Tray, Menu, screen, ipcMain, nativeImage } = require('electron');
const { execFile, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

let mainWindow;
let tray;
let audioActivityHelperPath;
let audioActivityTimer;
let audioActivityPending = false;
let systemAudioPlaying = false;
let lastAudioActivityAt = 0;
const AUDIO_QUIET_GRACE_MS = 900;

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
  startAudioActivityPolling();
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

function getAudioActivityHelperPath() {
  if (audioActivityHelperPath) return audioActivityHelperPath;
  audioActivityHelperPath = path.join(app.getPath('userData'), 'waifu-audio-activity');
  return audioActivityHelperPath;
}

function ensureAudioActivityHelper() {
  if (process.platform !== 'darwin') return null;

  const sourcePath = path.join(__dirname, 'mac-audio-activity.c');
  const helperPath = getAudioActivityHelperPath();

  try {
    const sourceStat = fs.statSync(sourcePath);
    const helperStat = fs.existsSync(helperPath) ? fs.statSync(helperPath) : null;
    if (helperStat && helperStat.mtimeMs >= sourceStat.mtimeMs) return helperPath;
  } catch {
    return null;
  }

  const result = spawnSync('/usr/bin/cc', [
    sourcePath,
    '-framework',
    'CoreAudio',
    '-o',
    helperPath,
  ], { encoding: 'utf8' });

  if (result.status !== 0) return null;

  try {
    fs.chmodSync(helperPath, 0o755);
  } catch {
    return null;
  }

  return helperPath;
}

function setSystemAudioPlaying(isPlaying) {
  if (isPlaying) lastAudioActivityAt = Date.now();
  if (!isPlaying && systemAudioPlaying && Date.now() - lastAudioActivityAt < AUDIO_QUIET_GRACE_MS) {
    return;
  }

  if (systemAudioPlaying === isPlaying) return;
  systemAudioPlaying = isPlaying;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('system-audio-playing-changed', { isPlaying });
  }
}

function pollAudioActivity() {
  if (audioActivityPending) return;

  const helperPath = ensureAudioActivityHelper();
  if (!helperPath) {
    pollAudioPowerAssertion();
    return;
  }

  audioActivityPending = true;
  execFile(helperPath, { timeout: 700 }, (error, stdout) => {
    const helperDetectedAudio = !error && stdout.trim() === '1';
    if (helperDetectedAudio) {
      audioActivityPending = false;
      setSystemAudioPlaying(true);
      return;
    }

    pollAudioPowerAssertion();
  });
}

function startAudioActivityPolling() {
  if (process.platform !== 'darwin' || audioActivityTimer) return;

  pollAudioActivity();
  audioActivityTimer = setInterval(pollAudioActivity, 700);
  if (audioActivityTimer.unref) audioActivityTimer.unref();
}

function pollAudioPowerAssertion() {
  execFile('/usr/bin/pmset', ['-g', 'assertions'], { timeout: 700 }, (error, stdout) => {
    audioActivityPending = false;
    if (error) return;
    setSystemAudioPlaying(/\bResources:\s+.*\baudio-out\b/i.test(stdout));
  });
}

ipcMain.handle('get-mouse-position', () => screen.getCursorScreenPoint());
ipcMain.handle('get-system-audio-playing', () => systemAudioPlaying);

app.whenReady().then(() => { createWindow(); createTray(); });
app.on('before-quit', () => {
  if (audioActivityTimer) clearInterval(audioActivityTimer);
});
app.on('window-all-closed', () => app.quit());
