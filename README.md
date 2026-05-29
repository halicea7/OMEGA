# OMEGA

A macOS desktop app for managing SSH port-forward tunnels to a Kali Linux VM. One-click dashboard to connect, monitor, and open every tool's web UI — no more typing `ssh -L` by hand.

## Features

- **Tunnel management** — open/close SSH tunnels per tool or all at once
- **Live health checks** — TCP probe every 5s; status dot goes green when the service is actually up
- **Auto-reconnect** — tunnels reconnect automatically on drop or wake from sleep
- **In-app webview** — open tools in a tab inside OMEGA instead of the browser
- **X11 forwarding** — launch GUI apps (e.g. Wireshark) over SSH -Y
- **Profiles** — switch between SSH configs (host/user/key) without editing settings
- **Custom categories** — create, rename, and color-code tool groups
- **Global keybind** — show/hide the window with a configurable shortcut (default: Ctrl+Alt+O)
- **Session log** — timestamped record of every tunnel event
- **Menu bar icon** — lives in the macOS status bar, hidden from the dock

## Requirements

- macOS (primary target; Linux works with minor limitations)
- Node.js 18+
- A Kali Linux VM reachable over the network
- SSH key auth configured (`~/.ssh/id_ed25519` by default)
- XQuartz (only needed for X11 tools)

## Getting started

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
```

## Configuration

On first launch OMEGA creates a config file at:

```
~/Library/Application Support/omega/config.json
```

SSH host, user, and key path are set in **Settings → SSH**. The active profile's SSH config is used for all tunnels.

## Default tools

| Tool | Category | Port |
|------|----------|------|
| OpenVAS | Scanner | 9392 |
| Metasploit | Exploit | 55553 |
| Burp Suite | Proxy | 8080 |
| BloodHound | Recon | 7474 |
| Nessus | Scanner | 8834 |
| Juice Shop | Target | 3000 |
| Faraday | Vuln Mgmt | 5985 |
| Xpra | Recon | 14500 |

Additional tools can be added via the **+ Add Tool** button (web UI, backend-only, or X11).
