const { app, BrowserWindow, Tray, Menu, screen, ipcMain, nativeImage } = require('electron');
const { execFile, spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

let mainWindow;
let tray;
let audioActivityHelperPath;
let audioActivityTimer;
let audioActivityPending = false;
let systemAudioPlaying = false;
let lastAudioActivityAt = 0;
let apfelServerProcess;
let apfelServerStarting;
const AUDIO_QUIET_GRACE_MS = 900;
const APFEL_MODEL = 'apple-foundationmodel';
const APFEL_FALLBACK_PORT = 11435;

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
    width: 300,
    height: 560,
    x: screenW - 320,
    y: screenH - 580,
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
ipcMain.handle('waifu-chat', async (_event, payload) => {
  const messages = Array.isArray(payload?.messages) ? payload.messages : [];
  return requestApfelChat({
    model: payload?.model || APFEL_MODEL,
    messages,
    temperature: 0.85,
    max_tokens: 180,
  });
});

async function requestApfelChat(body) {
  try {
    return await requestApfelCLI(body.messages);
  } catch {
    // Fall back to HTTP server mode when the CLI is unavailable or busy.
  }

  const urls = getApfelBaseURLs();
  let lastError;

  for (const baseURL of urls) {
    try {
      return await postApfelChat(baseURL, body);
    } catch (error) {
      lastError = error;
    }
  }

  await ensureApfelFallbackServer();
  try {
    return await postApfelChat(`http://127.0.0.1:${APFEL_FALLBACK_PORT}/v1`, body);
  } catch (error) {
    lastError = error;
  }

  throw lastError || new Error('Apfel is unavailable');
}

function getApfelBaseURLs() {
  const configured = process.env.WAIFU_APFEL_BASE_URL;
  return [
    configured,
    'http://127.0.0.1:11434/v1',
    `http://127.0.0.1:${APFEL_FALLBACK_PORT}/v1`,
  ].filter(Boolean);
}

async function postApfelChat(baseURL, body) {
  const response = await fetch(`${baseURL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Apfel request failed at ${baseURL} with HTTP ${response.status}: ${text}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Apfel returned an empty response');
  return content.trim();
}

async function ensureApfelFallbackServer() {
  if (apfelServerProcess && !apfelServerProcess.killed) return;
  if (apfelServerStarting) return apfelServerStarting;

  apfelServerStarting = new Promise((resolve, reject) => {
    const apfelPath = findApfelExecutable();
    if (!apfelPath) {
      reject(new Error('apfel executable was not found'));
      return;
    }

    apfelServerProcess = spawn(apfelPath, [
      '--serve',
      '--host',
      '127.0.0.1',
      '--port',
      String(APFEL_FALLBACK_PORT),
    ], {
      stdio: 'ignore',
      env: process.env,
    });

    apfelServerProcess.once('error', reject);
    apfelServerProcess.unref();
    waitForApfelServer(`http://127.0.0.1:${APFEL_FALLBACK_PORT}/v1`).then(resolve, reject);
  }).finally(() => {
    apfelServerStarting = null;
  });

  return apfelServerStarting;
}

async function waitForApfelServer(baseURL) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 5000) {
    try {
      const response = await fetch(`${baseURL}/models`);
      if (response.ok) return;
    } catch {
      // Keep waiting until the server finishes binding.
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(`Apfel server did not become ready at ${baseURL}`);
}

function requestApfelCLI(messages) {
  return new Promise((resolve, reject) => {
    const apfelPath = findApfelExecutable();
    if (!apfelPath) {
      reject(new Error('apfel executable was not found'));
      return;
    }

    const { system, prompt } = buildApfelCLIPrompt(messages);
    execFile(apfelPath, [
      '-q',
      '--permissive',
      '-s',
      system,
      prompt,
    ], {
      timeout: 60000,
      maxBuffer: 1024 * 1024,
      env: process.env,
    }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr.trim() || error.message));
        return;
      }

      const content = stdout.trim();
      if (!content) {
        reject(new Error('Apfel CLI returned an empty response'));
        return;
      }

      resolve(content);
    });
  });
}

function buildApfelCLIPrompt(messages) {
  const safeMessages = Array.isArray(messages) ? messages : [];
  const system = safeMessages.find(message => message.role === 'system')?.content || 'You are a useful assistant.';
  const turns = safeMessages
    .filter(message => message.role !== 'system' && message.content)
    .slice(-8)
    .map(message => {
      const speaker = message.role === 'assistant' ? 'Assistant' : 'User';
      return `${speaker}: ${message.content}`;
    })
    .join('\n');

  return {
    system,
    prompt: `${turns}\nAssistant:`,
  };
}

function findApfelExecutable() {
  for (const candidate of ['/opt/homebrew/bin/apfel', '/usr/local/bin/apfel']) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'apfel';
}

app.whenReady().then(() => { createWindow(); createTray(); });
app.on('before-quit', () => {
  if (audioActivityTimer) clearInterval(audioActivityTimer);
  if (apfelServerProcess && !apfelServerProcess.killed) apfelServerProcess.kill();
});
app.on('window-all-closed', () => app.quit());
