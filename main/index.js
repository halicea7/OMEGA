const { app, BrowserWindow, ipcMain, shell, session, powerMonitor, globalShortcut, Tray, Menu, nativeImage } = require('electron');
const { spawn, spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const store = require('./configStore');
const { buildTransparentPng } = require('./trayIcon');
const credentialsStore = require('./credentialsStore');
const TunnelManager = require('./tunnelManager');
const HealthChecker = require('./healthChecker');

const isDev = !app.isPackaged;

const tunnelManager = new TunnelManager();
const healthChecker = new HealthChecker();

let mainWindow;
let tray;

// --- Session log ---

const sessionLog = [];
let _logSeq = 0;

function addLogEntry(toolId, toolName, event, detail = '') {
  const entry = {
    id: `${Date.now()}-${++_logSeq}`,
    ts: new Date().toISOString(),
    toolId: toolId ?? null,
    toolName: toolName || 'System',
    event,
    detail,
  };
  sessionLog.unshift(entry);
  if (sessionLog.length > 500) sessionLog.pop();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('log:entry', entry);
  }
}

// Tracks which toolIds the user explicitly wants connected (for wake reconnect)
const wantedTunnelIds = new Set();

// Tracks last-known health state per tool (to avoid spamming the log)
const lastHealthState = new Map();

// --- Window ---

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0f172a',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 12, y: 13 },
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webviewTag: true,
      preload: path.join(__dirname, '..', 'preload.js'),
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  tunnelManager.onStatusChange = (toolId, status, detail) => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tunnel:status', { toolId, status, error: detail });
    }
    if (status === 'closed' || status === 'error') {
      mainWindow.webContents.send('health:update', { toolId, status: 'closed' });
      lastHealthState.delete(toolId);
    }
    const toolName = store.get('tools').find((t) => t.id === toolId)?.name ?? toolId;
    if (status === 'reconnecting') addLogEntry(toolId, toolName, 'reconnecting', detail || '');
    else if (status === 'error')   addLogEntry(toolId, toolName, 'error', detail || '');
    else if (status === 'closed')  addLogEntry(toolId, toolName, 'disconnected');
  };

  healthChecker.onHealthChange = (toolId, status) => {
    const last = lastHealthState.get(toolId);
    if (last === status) return;
    lastHealthState.set(toolId, status);
    const toolName = store.get('tools').find((t) => t.id === toolId)?.name ?? toolId;
    addLogEntry(toolId, toolName, status === 'up' ? 'service-up' : 'service-down');
  };

  mainWindow.webContents.once('did-finish-load', () => {
    healthChecker.start(mainWindow, tunnelManager);
  });
}

// --- Tray ---

function createTray() {
  // Transparent 1x1 placeholder — macOS requires a NativeImage to construct Tray.
  // The actual visible symbol is set via setTitle(), rendered by macOS in the system font.
  const icon = nativeImage.createFromBuffer(buildTransparentPng());
  tray = new Tray(icon);
  tray.setTitle('Ω');
  tray.setToolTip('OMEGA');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Show / Hide',
      click: () => {
        if (!mainWindow) return;
        if (mainWindow.isVisible() && mainWindow.isFocused()) mainWindow.hide();
        else { mainWindow.show(); mainWindow.focus(); }
      },
    },
    { type: 'separator' },
    { label: 'Quit OMEGA', click: () => app.quit() },
  ]);

  tray.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && mainWindow.isFocused()) mainWindow.hide();
    else { mainWindow.show(); mainWindow.focus(); }
  });

  tray.setContextMenu(menu);
}

// --- IPC: tunnels ---

ipcMain.handle('tunnel:open', (_, { toolId }) => {
  const tools = store.get('tools');
  const tool = tools.find((t) => t.id === toolId);
  if (!tool) return { toolId, status: 'error', error: 'Tool not found' };
  const sshConfig = store.get('ssh');
  tunnelManager.openTunnel(tool, sshConfig);
  wantedTunnelIds.add(toolId);
  addLogEntry(toolId, tool.name, 'opening');
  return { toolId, status: 'opening' };
});

ipcMain.handle('tunnel:close', (_, { toolId }) => {
  tunnelManager.closeTunnel(toolId);
  wantedTunnelIds.delete(toolId);
  return { toolId, status: 'closed' };
});

ipcMain.on('tunnel:open-all', () => {
  const tools = store.get('tools');
  const sshConfig = store.get('ssh');
  for (const tool of tools) {
    if (!tunnelManager.isOpen(tool.id)) {
      tunnelManager.openTunnel(tool, sshConfig);
      wantedTunnelIds.add(tool.id);
      addLogEntry(tool.id, tool.name, 'opening');
    }
  }
});

ipcMain.on('tunnel:close-all', () => {
  tunnelManager.closeAll();
  wantedTunnelIds.clear();
  const tools = store.get('tools');
  for (const tool of tools) {
    mainWindow?.webContents.send('tunnel:status', { toolId: tool.id, status: 'closed' });
    mainWindow?.webContents.send('health:update', { toolId: tool.id, status: 'closed' });
  }
  lastHealthState.clear();
});

// --- IPC: tools ---

ipcMain.handle('tool:add', (_, tool) => {
  const tools = store.get('tools');
  tools.push(tool);
  store.set('tools', tools);
  mainWindow?.webContents.send('tools:updated', tools);
  return tools;
});

ipcMain.handle('tool:remove', (_, { toolId }) => {
  tunnelManager.closeTunnel(toolId);
  wantedTunnelIds.delete(toolId);
  const tools = store.get('tools').filter((t) => t.id !== toolId);
  store.set('tools', tools);
  mainWindow?.webContents.send('tools:updated', tools);
  return tools;
});

// --- IPC: config ---

ipcMain.handle('config:get', () => ({
  ssh: store.get('ssh'),
  tools: store.get('tools'),
  profiles: store.getProfiles(),
  activeProfileId: store.getActiveProfileId(),
  categories: store.getCategories(),
  keybinds: store.get('keybinds') || { toggleWindow: 'Ctrl+Alt+O' },
  webviewPreloadPath: path.join(__dirname, '..', 'webview-preload.js'),
}));

// --- IPC: categories ---

ipcMain.handle('categories:list', () => store.getCategories());

ipcMain.handle('categories:save', (_, cat) => {
  const saved = store.saveCategory(cat);
  mainWindow?.webContents.send('categories:updated', store.getCategories());
  return saved;
});

ipcMain.handle('categories:delete', (_, id) => {
  store.deleteCategory(id);
  mainWindow?.webContents.send('categories:updated', store.getCategories());
});

ipcMain.handle('config:save', (_, partial) => {
  if (partial.ssh) {
    const merged = { ...store.get('ssh'), ...partial.ssh };
    store.set('ssh', merged);
    // Keep the active profile's ssh in sync
    const activeId = store.getActiveProfileId();
    if (activeId) {
      const profiles = store.getProfiles();
      const idx = profiles.findIndex((p) => p.id === activeId);
      if (idx >= 0) {
        profiles[idx] = { ...profiles[idx], ssh: merged };
        store.set('profiles', profiles);
      }
    }
  }
  if (partial.tools) store.set('tools', partial.tools);
});

// --- IPC: profiles ---

ipcMain.handle('profile:list', () => ({
  profiles: store.getProfiles(),
  activeProfileId: store.getActiveProfileId(),
}));

ipcMain.handle('profile:save', (_, profile) => {
  const saved = store.saveProfile(profile);
  mainWindow?.webContents.send('profiles:updated', {
    profiles: store.getProfiles(),
    activeProfileId: store.getActiveProfileId(),
  });
  return saved;
});

ipcMain.handle('profile:delete', (_, id) => {
  store.deleteProfile(id);
  mainWindow?.webContents.send('profiles:updated', {
    profiles: store.getProfiles(),
    activeProfileId: store.getActiveProfileId(),
  });
});

ipcMain.handle('profile:activate', (_, id) => {
  const ok = store.activateProfile(id);
  if (!ok) return { ok: false };
  tunnelManager.closeAll();
  wantedTunnelIds.clear();
  lastHealthState.clear();
  const tools = store.get('tools');
  for (const tool of tools) {
    mainWindow?.webContents.send('tunnel:status', { toolId: tool.id, status: 'closed' });
    mainWindow?.webContents.send('health:update', { toolId: tool.id, status: 'closed' });
  }
  const profileName = store.getProfiles().find((p) => p.id === id)?.name ?? id;
  addLogEntry(null, 'System', 'profile-switch', `switched to "${profileName}"`);
  mainWindow?.webContents.send('profiles:updated', {
    profiles: store.getProfiles(),
    activeProfileId: id,
  });
  return { ok: true };
});

// --- IPC: session log ---

ipcMain.handle('log:get', () => sessionLog);
ipcMain.handle('log:clear', () => { sessionLog.length = 0; return true; });

// --- IPC: X11 forwarding ---

function ensureXQuartz() {
  return new Promise((resolve) => {
    const check = spawnSync('/usr/bin/pgrep', ['-x', 'Xquartz'], { stdio: 'ignore' });
    if (check.status === 0) {
      resolve(); // already running
    } else {
      spawn('open', ['-a', 'XQuartz'], { stdio: 'ignore', detached: true });
      setTimeout(resolve, 2500); // give XQuartz time to bind its socket
    }
  });
}

ipcMain.handle('x11:launch', async (_, { toolId }) => {
  const tools = store.get('tools');
  const tool = tools.find((t) => t.id === toolId);
  if (!tool) return { ok: false, error: 'Tool not found' };

  if (!fs.existsSync('/Applications/Utilities/XQuartz.app')) {
    return { ok: false, error: 'XQuartz is not installed. Download it from xquartz.org' };
  }

  await ensureXQuartz();

  const sshConfig = store.get('ssh');
  tunnelManager.launchX11(tool, sshConfig);
  addLogEntry(toolId, tool.name, 'x11-launch', tool.command);
  return { ok: true };
});

ipcMain.handle('x11:kill', (_, { toolId }) => {
  const tools = store.get('tools');
  const tool = tools.find((t) => t.id === toolId);
  tunnelManager.killX11(toolId);
  if (tool) addLogEntry(toolId, tool.name, 'x11-killed');
  return { ok: true };
});

// --- IPC: keybinds ---

function registerToggleShortcut(accelerator) {
  globalShortcut.unregisterAll();
  if (!accelerator) return;
  const ok = globalShortcut.register(accelerator, () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && mainWindow.isFocused()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  return ok;
}

ipcMain.handle('keybind:set', (_, { name, accelerator }) => {
  if (name !== 'toggleWindow') return { ok: false, error: 'Unknown keybind' };
  const keybinds = store.get('keybinds') || {};
  keybinds.toggleWindow = accelerator;
  store.set('keybinds', keybinds);
  const ok = registerToggleShortcut(accelerator);
  return { ok };
});

// --- IPC: shell ---

ipcMain.on('shell:openExternal', (_, url) => {
  shell.openExternal(url);
});

// --- IPC: credentials ---

const LOCALHOST_RE = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/;

ipcMain.handle('credentials:get', (_, origin) => {
  if (!LOCALHOST_RE.test(origin)) return null;
  return credentialsStore.get(origin);
});

ipcMain.handle('credentials:save', (_, { origin, username, password }) => {
  if (!LOCALHOST_RE.test(origin)) return;
  credentialsStore.save(origin, username, password);
});

ipcMain.handle('credentials:delete', (_, origin) => {
  credentialsStore.remove(origin);
});

ipcMain.handle('credentials:list', () => credentialsStore.list());

// --- IPC: SSH agent ---

ipcMain.handle('ssh:agent-has-key', (_, keyPath) => {
  const resolved = keyPath.replace(/^~/, os.homedir());
  return new Promise((resolve) => {
    const fp = spawn('/usr/bin/ssh-keygen', ['-l', '-f', resolved], { stdio: 'pipe' });
    let fpOut = '';
    fp.stdout.on('data', (d) => { fpOut += d; });
    fp.on('exit', (code) => {
      if (code !== 0) { resolve(false); return; }
      const fingerprint = fpOut.trim().split(' ')[1];
      const list = spawn('/usr/bin/ssh-add', ['-l'], { stdio: 'pipe' });
      let listOut = '';
      list.stdout.on('data', (d) => { listOut += d; });
      list.on('exit', () => {
        resolve(Boolean(fingerprint && listOut.includes(fingerprint)));
      });
    });
  });
});

ipcMain.handle('ssh:add-key', (_, { keyPath, passphrase }) => {
  const resolved = keyPath.replace(/^~/, os.homedir());
  const scriptPath = path.join(os.tmpdir(), `omega-askpass-${Date.now()}.sh`);
  fs.writeFileSync(scriptPath, `#!/bin/sh\nprintf '%s' "$OMEGA_PP"\n`, { mode: 0o700 });

  return new Promise((resolve) => {
    const proc = spawn('/usr/bin/ssh-add', ['-t', '43200', resolved], {
      stdio: 'pipe',
      env: {
        ...process.env,
        SSH_ASKPASS: scriptPath,
        SSH_ASKPASS_REQUIRE: 'force',
        DISPLAY: ':0',
        OMEGA_PP: passphrase,
      },
    });
    let stderr = '';
    proc.stderr.on('data', (d) => { stderr += d; });
    proc.on('exit', (code) => {
      try { fs.unlinkSync(scriptPath); } catch {}
      resolve({ ok: code === 0, error: stderr.trim() });
    });
    proc.on('error', (err) => {
      try { fs.unlinkSync(scriptPath); } catch {}
      resolve({ ok: false, error: err.message });
    });
  });
});

// --- App lifecycle ---

app.whenReady().then(() => {
  store.load();
  credentialsStore.load();

  session.fromPartition('persist:omega').setCertificateVerifyProc((req, cb) => {
    if (req.hostname === '127.0.0.1' || req.hostname === 'localhost') cb(0);
    else cb(-2);
  });

  // Hide from dock — app lives in the menu bar
  if (process.platform === 'darwin') app.dock.hide();

  createWindow();
  createTray();

  // Register global toggle shortcut
  const keybinds = store.get('keybinds') || {};
  registerToggleShortcut(keybinds.toggleWindow || 'Ctrl+Alt+O');

  // Reconnect on wake from sleep
  powerMonitor.on('resume', () => {
    const targets = tunnelManager.getWakeTargets();
    if (targets.length === 0) return;

    addLogEntry(null, 'System', 'wake-reconnect', `reconnecting ${targets.length} tunnel(s) after wake`);
    tunnelManager.closeAll();
    lastHealthState.clear();

    const allTools = store.get('tools');
    for (const tool of allTools) {
      mainWindow?.webContents.send('tunnel:status', { toolId: tool.id, status: 'closed' });
      mainWindow?.webContents.send('health:update', { toolId: tool.id, status: 'closed' });
    }

    // Give the network interface 2s to come back up
    setTimeout(() => {
      const sshConfig = store.get('ssh');
      for (const { tool } of targets) {
        mainWindow?.webContents.send('tunnel:status', { toolId: tool.id, status: 'opening' });
        tunnelManager.openTunnel(tool, sshConfig);
      }
    }, 2000);
  });
});

app.on('before-quit', () => {
  globalShortcut.unregisterAll();
  healthChecker.stop();
  tunnelManager.closeAll();
});

app.on('window-all-closed', () => {
  healthChecker.stop();
  tunnelManager.closeAll();
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
  else { mainWindow?.show(); mainWindow?.focus(); }
});
