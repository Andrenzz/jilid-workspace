const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, shell } = require('electron');

let serverControl = null;

function readLiveUrl() {
  if (process.env.JILID_DESKTOP_URL) {
    return process.env.JILID_DESKTOP_URL.trim();
  }
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'app-config.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return typeof parsed.liveUrl === 'string' ? parsed.liveUrl.trim() : '';
  } catch {
    return '';
  }
}

async function isReachable(url) {
  if (!url) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, { method: 'HEAD', signal: controller.signal });
    return res.ok || res.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function startEmbeddedServer() {
  const serverModuleUrl = pathToFileURL(path.join(__dirname, '..', 'server', 'index.mjs')).href;
  const { startServer } = await import(serverModuleUrl);
  const dataDir = path.join(app.getPath('userData'), 'jilid-data');
  serverControl = await startServer({
    port: 0,
    host: '127.0.0.1',
    dbPath: path.join(dataDir, 'jilid.db'),
    distDir: path.join(__dirname, '..', 'dist'),
  });
  return `http://127.0.0.1:${serverControl.port}`;
}

async function resolveStartUrl() {
  const candidate = readLiveUrl();
  if (candidate && (await isReachable(candidate))) {
    return candidate;
  }
  return startEmbeddedServer();
}

async function createWindow() {
  const appUrl = await resolveStartUrl();
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    title: 'Jilid',
    backgroundColor: '#F6F1E9',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  try {
    await win.loadURL(appUrl);
  } catch {
    const fallbackUrl = await startEmbeddedServer();
    await win.loadURL(fallbackUrl);
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', async () => {
  if (serverControl) {
    await serverControl.close();
    serverControl = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
