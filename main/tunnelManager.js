const { spawn } = require('child_process');
const os = require('os');

const MAX_RETRIES = 5;
const BACKOFF_BASE = 5000; // 5s, 10s, 20s, 40s, 80s

class TunnelManager {
  constructor() {
    this.tunnels = new Map();       // toolId → { process, localPort, tool, sshConfig }
    this.retryTimers = new Map();   // toolId → timerId
    this.retryCounts = new Map();   // toolId → number
    this.reconnectData = new Map(); // toolId → { tool, sshConfig } — set during backoff
    this.intentional = new Set();   // toolIds being intentionally closed
    this.x11Procs = new Map();      // toolId → process (X11 forwarding sessions)
    this.onStatusChange = null;
  }

  openTunnel(tool, sshConfig) {
    if (this.tunnels.has(tool.id)) return;

    const keyPath = sshConfig.keyPath.replace(/^~/, os.homedir());
    const args = [
      '-N',
      '-o', 'StrictHostKeyChecking=no',
      '-o', 'ExitOnForwardFailure=yes',
      '-o', 'ServerAliveInterval=10',
      '-o', 'BatchMode=yes',
      '-i', keyPath,
      '-L', `${tool.localPort}:127.0.0.1:${tool.remotePort}`,
      `${sshConfig.user}@${sshConfig.host}`,
    ];

    const proc = spawn('/usr/bin/ssh', args, {
      stdio: 'ignore',
      env: { ...process.env, SSH_ASKPASS_REQUIRE: 'force', SSH_ASKPASS: '/usr/bin/false' },
    });

    this.tunnels.set(tool.id, { process: proc, localPort: tool.localPort, tool, sshConfig });

    const scheduleRetry = (errMsg) => {
      const retries = this.retryCounts.get(tool.id) ?? 0;
      if (retries >= MAX_RETRIES) {
        this.retryCounts.delete(tool.id);
        this.reconnectData.delete(tool.id);
        this.onStatusChange?.(tool.id, 'error', `${errMsg} — gave up after ${MAX_RETRIES} attempts`);
        return;
      }
      const delay = Math.min(BACKOFF_BASE * Math.pow(2, retries), 120000);
      this.retryCounts.set(tool.id, retries + 1);
      this.reconnectData.set(tool.id, { tool, sshConfig });
      this.onStatusChange?.(tool.id, 'reconnecting', `attempt ${retries + 1}/${MAX_RETRIES} in ${delay / 1000}s`);

      const timer = setTimeout(() => {
        this.retryTimers.delete(tool.id);
        this.reconnectData.delete(tool.id);
        if (!this.intentional.has(tool.id)) {
          this.onStatusChange?.(tool.id, 'opening');
          this.openTunnel(tool, sshConfig);
        }
      }, delay);
      this.retryTimers.set(tool.id, timer);
    };

    proc.on('exit', (code) => {
      this.tunnels.delete(tool.id);
      if (this.intentional.has(tool.id)) {
        this.intentional.delete(tool.id);
        this.retryCounts.delete(tool.id);
        this.onStatusChange?.(tool.id, 'closed');
        return;
      }
      scheduleRetry(`SSH exited (code ${code})`);
    });

    proc.on('error', (err) => {
      this.tunnels.delete(tool.id);
      if (this.intentional.has(tool.id)) {
        this.intentional.delete(tool.id);
        this.retryCounts.delete(tool.id);
        this.onStatusChange?.(tool.id, 'error', err.message);
        return;
      }
      scheduleRetry(err.message);
    });
  }

  closeTunnel(toolId) {
    const timer = this.retryTimers.get(toolId);
    if (timer) {
      clearTimeout(timer);
      this.retryTimers.delete(toolId);
      this.retryCounts.delete(toolId);
      this.reconnectData.delete(toolId);
      if (!this.tunnels.has(toolId)) {
        // Was waiting to retry — no process to kill, just emit closed
        this.onStatusChange?.(toolId, 'closed');
        return;
      }
    }
    const entry = this.tunnels.get(toolId);
    if (!entry) return;
    this.intentional.add(toolId);
    entry.process.kill();
    // Status emitted in exit handler
  }

  closeAll() {
    for (const [toolId, timer] of this.retryTimers) {
      clearTimeout(timer);
      this.reconnectData.delete(toolId);
      this.retryCounts.delete(toolId);
    }
    this.retryTimers.clear();

    for (const [toolId, entry] of this.tunnels) {
      this.intentional.add(toolId);
      entry.process.kill();
    }
    this.tunnels.clear();

    for (const [, proc] of this.x11Procs) proc.kill();
    this.x11Procs.clear();
  }

  launchX11(tool, sshConfig) {
    if (this.x11Procs.has(tool.id)) return;

    const keyPath = sshConfig.keyPath.replace(/^~/, os.homedir());
    const args = [
      '-Y',
      '-o', 'StrictHostKeyChecking=no',
      '-o', 'BatchMode=yes',
      '-i', keyPath,
      `${sshConfig.user}@${sshConfig.host}`,
      tool.command,
    ];

    const proc = spawn('/usr/bin/ssh', args, {
      stdio: 'ignore',
      env: {
        ...process.env,
        SSH_ASKPASS_REQUIRE: 'force',
        SSH_ASKPASS: '/usr/bin/false',
        DISPLAY: process.env.DISPLAY || ':0',
      },
    });

    this.x11Procs.set(tool.id, proc);
    this.onStatusChange?.(tool.id, 'running');

    proc.on('exit', (code) => {
      this.x11Procs.delete(tool.id);
      this.onStatusChange?.(tool.id, code === 0 ? 'closed' : 'error', code !== 0 ? `exited with code ${code}` : undefined);
    });

    proc.on('error', (err) => {
      this.x11Procs.delete(tool.id);
      this.onStatusChange?.(tool.id, 'error', err.message);
    });
  }

  killX11(toolId) {
    const proc = this.x11Procs.get(toolId);
    if (!proc) return;
    proc.kill();
    this.x11Procs.delete(toolId);
    this.onStatusChange?.(toolId, 'closed');
  }

  isX11Running(toolId) {
    return this.x11Procs.has(toolId);
  }

  isOpen(toolId) {
    return this.tunnels.has(toolId);
  }

  getOpenTunnels() {
    return Array.from(this.tunnels.entries()).map(([toolId, { localPort }]) => ({ toolId, localPort }));
  }

  // Returns active processes + anything in reconnect backoff — used for wake reconnect
  getWakeTargets() {
    const seen = new Set();
    const targets = [];
    for (const [toolId, { tool, sshConfig }] of this.tunnels) {
      seen.add(toolId);
      targets.push({ tool, sshConfig });
    }
    for (const [toolId, data] of this.reconnectData) {
      if (!seen.has(toolId)) targets.push(data);
    }
    return targets;
  }
}

module.exports = TunnelManager;
