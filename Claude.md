# OMEGA — Claude Code Project Brief

## What this is
An Electron desktop app for macOS that manages SSH port-forward tunnels to a Kali Linux VM and provides a one-click dashboard to open each tool's web UI. No more typing `ssh -L` commands manually.

## Target environment
- **Dev machine**: macOS (Apple Silicon or Intel)
- **Remote VM**: Kali Linux at `172.16.235.130` (VMware, host-only or bridged network)
- **SSH user**: `alex`
- **SSH key**: `~/.ssh/id_ed25519` (default, user-overridable)
- **Node**: 18+ LTS
- **Electron**: latest stable (v30+)

---

## Project structure

```
OMEGA/
├── CLAUDE.md
├── package.json
├── electron-builder.yml
├── main/
│   ├── index.js            # Electron entry, BrowserWindow, IPC wiring, app lifecycle
│   ├── tunnelManager.js    # Spawn/kill SSH -L child processes, track by tool ID + PID
│   └── healthChecker.js    # TCP probe loop every 5s, emit UP/DOWN per tool via IPC
├── renderer/
│   ├── index.html          # Electron renderer entry point
│   ├── main.jsx            # React root, mounts App
│   ├── App.jsx             # Layout: Toolbar + ToolGrid, owns IPC listener state
│   ├── Toolbar.jsx         # Connect All, Disconnect All, SSH Settings button, Add Tool button
│   ├── ToolCard.jsx        # Card: name, port, category badge, status dot, Open + Connect buttons
│   └── AddToolModal.jsx    # Form to register a new tool (name, remotePort, localPort, protocol, path)
└── shared/
    └── defaultTools.js     # Built-in Kali tool definitions array (see below)
```

---

## IPC channels

All IPC goes through contextBridge (preload). Define a `preload.js` that exposes a `window.OMEGA` API to the renderer.

| Channel (main process listens) | Payload | Response |
|---|---|---|
| `tunnel:open` | `{ toolId }` | `{ toolId, status: 'opening' }` |
| `tunnel:close` | `{ toolId }` | `{ toolId, status: 'closed' }` |
| `tunnel:open-all` | — | — |
| `tunnel:close-all` | — | — |
| `tool:add` | tool object | updated tools array |
| `tool:remove` | `{ toolId }` | updated tools array |
| `config:get` | — | full config object |
| `config:save` | partial config | — |

| Channel (renderer listens via `ipcRenderer.on`) | Payload |
|---|---|
| `health:update` | `{ toolId, status: 'up' \| 'down' \| 'closed' }` |
| `tunnel:status` | `{ toolId, status: 'opening' \| 'open' \| 'closed' \| 'error', error?: string }` |
| `tools:updated` | full tools array |

---

## tunnelManager.js

```js
// Responsibilities:
// - openTunnel(tool, sshConfig): spawn child_process.spawn('/usr/bin/ssh', [...args])
//   args: ['-N', '-o', 'StrictHostKeyChecking=no', '-o', 'ExitOnForwardFailure=yes',
//          '-i', sshConfig.keyPath,
//          '-L', `${tool.localPort}:127.0.0.1:${tool.remotePort}`,
//          `${sshConfig.user}@${sshConfig.host}`]
// - Track active processes in a Map: toolId → { process, localPort }
// - closeTunnel(toolId): kill process, remove from map
// - closeAll(): iterate map, kill all
// - isOpen(toolId): boolean check
// - Handle process 'exit' and 'error' events — emit back to mainWindow via IPC
```

**Important**: On macOS, SSH is at `/usr/bin/ssh`. Do not rely on PATH lookup — use the absolute path.

---

## healthChecker.js

```js
// Responsibilities:
// - start(mainWindow, tunnelManager): begin polling loop
// - Every 5000ms: for each open tunnel in tunnelManager, attempt net.createConnection(localPort, '127.0.0.1')
//   - connection succeeds within 2s timeout → emit health:update { toolId, status: 'up' }
//   - connection refused or timeout → emit health:update { toolId, status: 'down' }
// - stop(): clearInterval
// - Single interval, not one per tool — iterate all open tunnels in one pass
```

---

## Config schema (electron-store)

```js
{
  ssh: {
    host: '172.16.235.130',
    user: 'alex',
    keyPath: '~/.ssh/id_ed25519',   // resolve with os.homedir()
  },
  tools: [ /* array of tool objects — see defaultTools.js */ ]
}
```

On first launch, seed `tools` from `shared/defaultTools.js` if the store is empty.

---

## shared/defaultTools.js

```js
export const defaultTools = [
  { id: 'openvas',     name: 'OpenVAS',      remotePort: 9392,  localPort: 9392,  protocol: 'https', path: '/',        category: 'scanner'  },
  { id: 'metasploit',  name: 'Metasploit',   remotePort: 55553, localPort: 55553, protocol: 'https', path: '/',        category: 'exploit'  },
  { id: 'burpsuite',   name: 'Burp Suite',   remotePort: 8080,  localPort: 8080,  protocol: 'http',  path: '/',        category: 'proxy'    },
  { id: 'bloodhound',  name: 'BloodHound',   remotePort: 7474,  localPort: 7474,  protocol: 'http',  path: '/browser', category: 'recon'    },
  { id: 'nessus',      name: 'Nessus',       remotePort: 8834,  localPort: 8834,  protocol: 'https', path: '/',        category: 'scanner'  },
  { id: 'juiceshop',   name: 'Juice Shop',   remotePort: 3000,  localPort: 3000,  protocol: 'http',  path: '/',        category: 'target'   },
  { id: 'faraday',     name: 'Faraday',      remotePort: 5985,  localPort: 5985,  protocol: 'http',  path: '/',        category: 'vulnmgmt' },
  { id: 'wifite',      name: 'Wifite Web',   remotePort: 8888,  localPort: 8888,  protocol: 'http',  path: '/',        category: 'wireless' },
];
```

---

## ToolCard.jsx behavior

Each card shows:
- Tool name (bold) + category badge (color-coded by category)
- Port pair: `local:XXXX → remote:XXXX`
- **Status dot**: gray = no tunnel, yellow = opening, green = up, red = tunnel open but service not responding
- **Connect button**: toggles tunnel open/close. Label: "Connect" / "Disconnect"
- **Open button**: calls `window.OMEGA.openExternal(url)` → `shell.openExternal` in main. Disabled (grayed out) unless status is green (tunnel open AND health check passing)

Status dot colors:
```
closed  → gray   (#6b7280)
opening → yellow (#f59e0b)
up      → green  (#22c55e)
down    → red    (#ef4444)
```

---

## App.jsx state shape

```js
{
  tools: Tool[],           // from electron-store via IPC on mount
  tunnelStatus: {          // toolId → 'closed' | 'opening' | 'open' | 'error'
    [toolId]: string
  },
  healthStatus: {          // toolId → 'up' | 'down' | 'closed'
    [toolId]: string
  },
  sshConfig: {
    host, user, keyPath
  },
  showSettings: boolean,
  showAddTool: boolean,
}
```

Derive the visual status per card from both `tunnelStatus` and `healthStatus`:
- `tunnelStatus === 'closed'` → gray
- `tunnelStatus === 'opening'` → yellow
- `tunnelStatus === 'open' && healthStatus === 'up'` → green
- `tunnelStatus === 'open' && healthStatus === 'down'` → red

---

## main/index.js responsibilities

1. Create `BrowserWindow` with `nodeIntegration: false`, `contextIsolation: true`, `preload: path.join(__dirname, 'preload.js')`
2. Load renderer (`index.html`)
3. Instantiate `TunnelManager` and `HealthChecker`
4. Register all IPC handlers (see IPC channels table above)
5. Start `HealthChecker` after window is ready
6. Wire app lifecycle:
   ```js
   app.on('before-quit', () => tunnelManager.closeAll());
   app.on('window-all-closed', () => {
     tunnelManager.closeAll();
     if (process.platform !== 'darwin') app.quit();
   });
   app.on('activate', () => {
     if (BrowserWindow.getAllWindows().length === 0) createWindow();
   });
   ```

---

## package.json scripts

```json
{
  "scripts": {
    "start": "electron .",
    "dev": "concurrently \"vite\" \"wait-on http://localhost:5173 && electron .\"",
    "build": "vite build && electron-builder",
    "pack": "electron-builder --dir"
  }
}
```

Use **Vite** for the renderer build (`@vitejs/plugin-react`). Point Electron's `loadURL` to `http://localhost:5173` in dev and `loadFile('dist/index.html')` in production. Use an `isDev` check via `app.isPackaged`.

---

## electron-builder.yml

```yaml
appId: com.gwit.OMEGA
productName: OMEGA
mac:
  target: dmg
  category: public.app-category.developer-tools
  icon: assets/icon.icns
files:
  - dist/**
  - main/**
  - shared/**
  - preload.js
```

---

## Key constraints and gotchas

- **SSH binary**: always use `/usr/bin/ssh` — never rely on PATH in the spawned child
- **Keypath tilde**: resolve `~` with `os.homedir()` before passing to spawn — SSH arg does not expand it
- **HTTPS tools (OpenVAS, Nessus, Burp)**: `shell.openExternal` will open in the browser which may show a cert warning for self-signed certs — that is expected and fine
- **Port conflicts**: if `localPort` is already in use, SSH will fail immediately — surface the error in the card status
- **Orphaned tunnels**: on app crash, SSH child processes may persist. On startup, attempt to check if any configured local ports are already bound and warn the user
- **No password auth**: only SSH key auth is supported. If the key requires a passphrase, use `keytar` to store/retrieve it from macOS Keychain
- **contextBridge**: the renderer must never have direct access to Node APIs — all tunnel/shell operations go through IPC

---

## Styling

Use **Tailwind CSS** (v3) for the renderer. Dark theme by default (add `darkMode: 'class'` and set `<html class="dark">`). The overall aesthetic should feel like a security ops tool — dark background, monospace port numbers, color-coded status indicators. Keep it dense and functional, not decorative.

Category badge colors (Tailwind classes):
```
scanner  → bg-blue-900 text-blue-300
exploit  → bg-red-900 text-red-300
proxy    → bg-yellow-900 text-yellow-300
recon    → bg-purple-900 text-purple-300
target   → bg-orange-900 text-orange-300
vulnmgmt → bg-green-900 text-green-300
wireless → bg-cyan-900 text-cyan-300
```

---

## First task for Claude Code

> Scaffold the full project structure above. Create all files with correct boilerplate. Start with `package.json`, `main/index.js`, `main/tunnelManager.js`, `main/healthChecker.js`, and `preload.js`. Then build the renderer starting with `App.jsx` and `ToolCard.jsx`. Wire up the OpenVAS tunnel as the first working end-to-end flow.
