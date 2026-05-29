const net = require('net');

const POLL_INTERVAL = 5000;
const CONNECT_TIMEOUT = 2000;

class HealthChecker {
  constructor() {
    this.timer = null;
    this.onHealthChange = null; // (toolId, status) — used for session log
  }

  start(mainWindow, tunnelManager) {
    this.timer = setInterval(() => {
      const open = tunnelManager.getOpenTunnels();
      for (const { toolId, localPort } of open) {
        this._probe(localPort).then((up) => {
          const status = up ? 'up' : 'down';
          if (!mainWindow.isDestroyed()) {
            mainWindow.webContents.send('health:update', { toolId, status });
          }
          this.onHealthChange?.(toolId, status);
        });
      }
    }, POLL_INTERVAL);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  _probe(port) {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let settled = false;

      const done = (result) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve(result);
      };

      socket.setTimeout(CONNECT_TIMEOUT);
      socket.on('connect', () => done(true));
      socket.on('error', () => done(false));
      socket.on('timeout', () => done(false));
      socket.connect(port, '127.0.0.1');
    });
  }
}

module.exports = HealthChecker;
