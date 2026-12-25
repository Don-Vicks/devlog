import { app, BrowserWindow, Tray, Menu, nativeImage } from 'electron';
import path from 'path';
import chokidar from 'chokidar';
import os from 'os';
import fs from 'fs';
import { registerIpcHandlers } from './ipc/handlers';
import { getDb, listPending, loadEnv } from '@devlog/core';
import { findProjectRoot, getDashboardPath } from './paths';

const isDev = !app.isPackaged;
const projectRoot = isDev ? findProjectRoot(__dirname) : process.resourcesPath;

loadEnv();

// From source, Electron needs its own SQLite build (see scripts/electron-native.cjs).
const devSqlite = path.join(projectRoot, 'packages', 'electron', 'native', 'better_sqlite3.node');
if (isDev && fs.existsSync(devSqlite)) process.env.DEVLOG_SQLITE_BINDING = devSqlite;

let tray: Tray | null = null;
let dashboardWindow: BrowserWindow | null = null;

const DASHBOARD_DEV_URL = 'http://localhost:5173';
const DASHBOARD_BUILD_PATH = getDashboardPath(app.isPackaged, projectRoot);

function createDashboardWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    title: 'devlog',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    win.loadURL(DASHBOARD_DEV_URL);
  } else {
    win.loadFile(DASHBOARD_BUILD_PATH);
  }

  win.on('close', (event) => {
    if (!(app as unknown as { isQuitting?: boolean }).isQuitting) {
      event.preventDefault();
      win.hide();
    }
  });

  return win;
}

function updateTrayBadge(): void {
  if (!tray) return;
  try {
    const db = getDb();
    const pendingCount = listPending(db).length;
    db.close();
    tray.setToolTip(
      pendingCount > 0 ? `devlog — ${pendingCount} draft(s) awaiting review` : 'devlog — all caught up'
    );
  } catch (err) {
    console.error('[devlog:electron] Failed to update tray badge:', err);
  }
}

function createTray(): void {
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon.isEmpty() ? nativeImage.createFromNamedImage('NSStatusAvailable') : icon);

  const menu = Menu.buildFromTemplate([
    {
      label: 'Open Dashboard',
      click: () => {
        if (!dashboardWindow || dashboardWindow.isDestroyed()) {
          dashboardWindow = createDashboardWindow();
        }
        dashboardWindow.show();
        dashboardWindow.focus();
      },
    },
    {
      label: 'Launch at Login',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (menuItem) => {
        app.setLoginItemSettings({ openAtLogin: menuItem.checked });
      },
    },
    { type: 'separator' },
    {
      label: 'Quit devlog',
      click: () => {
        (app as unknown as { isQuitting: boolean }).isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.setToolTip('devlog');
  tray.on('click', () => {
    if (!dashboardWindow || dashboardWindow.isDestroyed()) {
      dashboardWindow = createDashboardWindow();
    }
    dashboardWindow.isVisible() ? dashboardWindow.hide() : dashboardWindow.show();
  });

  updateTrayBadge();
}

function watchDbForChanges(): void {
  const dbPath = path.join(os.homedir(), '.devlog', 'devlog.sqlite');
  const watcher = chokidar.watch(dbPath, { ignoreInitial: true, awaitWriteFinish: { stabilityThreshold: 300 } });

  watcher.on('change', () => {
    updateTrayBadge();
    if (dashboardWindow && !dashboardWindow.isDestroyed()) {
      dashboardWindow.webContents.send('devlog:db-changed');
    }
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createTray();
  dashboardWindow = createDashboardWindow();
  watchDbForChanges();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      dashboardWindow = createDashboardWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // Intentionally do nothing — this is a tray app, it stays alive with no windows open.
});
