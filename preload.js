const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('OMEGA', {
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (partial) => ipcRenderer.invoke('config:save', partial),

  openTunnel: (toolId) => ipcRenderer.invoke('tunnel:open', { toolId }),
  closeTunnel: (toolId) => ipcRenderer.invoke('tunnel:close', { toolId }),
  openAllTunnels: () => ipcRenderer.send('tunnel:open-all'),
  closeAllTunnels: () => ipcRenderer.send('tunnel:close-all'),

  addTool: (tool) => ipcRenderer.invoke('tool:add', tool),
  removeTool: (toolId) => ipcRenderer.invoke('tool:remove', { toolId }),

  openExternal: (url) => ipcRenderer.send('shell:openExternal', url),

  agentHasKey: (keyPath) => ipcRenderer.invoke('ssh:agent-has-key', keyPath),
  addKeyToAgent: (keyPath, passphrase) => ipcRenderer.invoke('ssh:add-key', { keyPath, passphrase }),

  saveCredentials: (origin, username, password) => ipcRenderer.invoke('credentials:save', { origin, username, password }),
  deleteCredentials: (origin) => ipcRenderer.invoke('credentials:delete', origin),
  listCredentials: () => ipcRenderer.invoke('credentials:list'),

  launchX11: (toolId) => ipcRenderer.invoke('x11:launch', { toolId }),
  killX11: (toolId) => ipcRenderer.invoke('x11:kill', { toolId }),

  listCategories: () => ipcRenderer.invoke('categories:list'),
  saveCategory: (cat) => ipcRenderer.invoke('categories:save', cat),
  deleteCategory: (id) => ipcRenderer.invoke('categories:delete', id),
  onCategoriesUpdated: (cb) => {
    ipcRenderer.on('categories:updated', (_, data) => cb(data));
    return () => ipcRenderer.removeAllListeners('categories:updated');
  },

  setKeybind: (name, accelerator) => ipcRenderer.invoke('keybind:set', { name, accelerator }),

  listProfiles: () => ipcRenderer.invoke('profile:list'),
  saveProfile: (profile) => ipcRenderer.invoke('profile:save', profile),
  deleteProfile: (id) => ipcRenderer.invoke('profile:delete', id),
  activateProfile: (id) => ipcRenderer.invoke('profile:activate', id),

  getLog: () => ipcRenderer.invoke('log:get'),
  clearLog: () => ipcRenderer.invoke('log:clear'),

  onTunnelStatus: (cb) => {
    ipcRenderer.on('tunnel:status', (_, data) => cb(data));
    return () => ipcRenderer.removeAllListeners('tunnel:status');
  },
  onHealthUpdate: (cb) => {
    ipcRenderer.on('health:update', (_, data) => cb(data));
    return () => ipcRenderer.removeAllListeners('health:update');
  },
  onToolsUpdated: (cb) => {
    ipcRenderer.on('tools:updated', (_, data) => cb(data));
    return () => ipcRenderer.removeAllListeners('tools:updated');
  },
  onProfilesUpdated: (cb) => {
    ipcRenderer.on('profiles:updated', (_, data) => cb(data));
    return () => ipcRenderer.removeAllListeners('profiles:updated');
  },
  onLogEntry: (cb) => {
    ipcRenderer.on('log:entry', (_, entry) => cb(entry));
    return () => ipcRenderer.removeAllListeners('log:entry');
  },
});
