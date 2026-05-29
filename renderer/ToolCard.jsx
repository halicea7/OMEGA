import React, { useState, useEffect, useRef } from 'react';
import { catStyle } from './categoryPalette';

const STATUS_DOT = {
  closed:       'bg-slate-500',
  opening:      'bg-amber-400 animate-pulse',
  reconnecting: 'bg-orange-400 animate-pulse',
  launching:    'bg-violet-400 animate-pulse',
  running:      'bg-emerald-500',
  up:           'bg-emerald-500',
  down:         'bg-red-500',
  error:        'bg-red-500',
};

const STATUS_LABEL = {
  closed:       'Offline',
  opening:      'Connecting…',
  reconnecting: 'Reconnecting…',
  launching:    'Launching…',
  running:      'Running',
  up:           'Up',
  down:         'Tunnel up, service unreachable',
  error:        'Error',
};

export default function ToolCard({ tool, categories, onConnect, onOpenInApp, onOpenInBrowser, onRemove }) {
  const { name, localPort, remotePort, category, visualStatus, uiType, command } = tool;
  const isBackend = uiType === 'backend';
  const isX11     = uiType === 'x11';
  const isRunning = isX11 && (visualStatus === 'running' || visualStatus === 'launching');
  const isConnected = !isX11 && ['up', 'down', 'opening', 'reconnecting'].includes(visualStatus);
  const canOpen = visualStatus === 'up';
  const cs = catStyle(categories ?? [], category);
  const dotClass = STATUS_DOT[visualStatus] ?? 'bg-slate-500';

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  return (
    <div className="flex flex-col gap-3 p-4 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="font-semibold text-slate-100 text-sm">{name}</span>
          <span
            className="text-xs font-mono px-1.5 py-0.5 rounded self-start"
            style={{ backgroundColor: cs.bg, color: cs.text }}
          >
            {categories?.find((c) => c.id === category)?.name ?? category}
          </span>
        </div>
        <div className="flex items-center gap-1.5 mt-0.5" title={STATUS_LABEL[visualStatus] ?? visualStatus}>
          <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
          <span className="text-xs text-slate-500 font-mono">{STATUS_LABEL[visualStatus] ?? visualStatus}</span>
        </div>
      </div>

      {isX11 ? (
        <div className="font-mono text-xs text-slate-500 truncate">
          <span className="text-slate-600">cmd </span>
          <span className="text-slate-400">{command || '—'}</span>
        </div>
      ) : (
        <div className="font-mono text-xs text-slate-400">
          <span className="text-slate-500">local </span>
          <span className="text-slate-200">{localPort}</span>
          <span className="text-slate-600"> → </span>
          <span className="text-slate-500">remote </span>
          <span className="text-slate-200">{remotePort}</span>
        </div>
      )}

      <div className="flex items-center gap-2 mt-auto">
        {isX11 ? (
          <button
            onClick={() => onConnect(tool.id)}
            className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
              isRunning
                ? 'bg-slate-700 text-slate-300 hover:bg-red-900 hover:text-red-300'
                : 'bg-violet-900 text-violet-300 hover:bg-violet-800'
            }`}
          >
            {isRunning ? 'Kill' : 'Launch'}
          </button>
        ) : (
          <button
            onClick={() => onConnect(tool.id)}
            className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
              isConnected
                ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {isConnected ? 'Disconnect' : 'Connect'}
          </button>
        )}

        {/* Split Open button — web tools only */}
        {!isBackend && (
          <div ref={menuRef} className="relative flex flex-1">
            <button
              onClick={() => canOpen && onOpenInApp(tool)}
              disabled={!canOpen}
              className={`flex-1 py-1.5 text-xs font-medium rounded-l transition-colors ${
                canOpen
                  ? 'bg-emerald-900 text-emerald-300 hover:bg-emerald-800'
                  : 'bg-slate-800 text-slate-600 cursor-not-allowed'
              }`}
            >
              Open
            </button>
            <button
              onClick={() => canOpen && setMenuOpen((o) => !o)}
              disabled={!canOpen}
              className={`px-2 py-1.5 text-xs font-medium rounded-r border-l transition-colors ${
                canOpen
                  ? 'bg-emerald-900 text-emerald-300 hover:bg-emerald-800 border-emerald-800'
                  : 'bg-slate-800 text-slate-600 cursor-not-allowed border-slate-700'
              }`}
              title="More options"
            >
              ▾
            </button>
            {menuOpen && (
              <div className="absolute bottom-full right-0 mb-1 w-40 bg-slate-800 border border-slate-700 rounded shadow-xl z-10">
                <button
                  onClick={() => { setMenuOpen(false); onOpenInBrowser(tool); }}
                  className="w-full px-3 py-2 text-xs text-left text-slate-300 hover:bg-slate-700 rounded transition-colors"
                >
                  Open in Browser ↗
                </button>
              </div>
            )}
          </div>
        )}

        <button
          onClick={() => onRemove(tool.id)}
          className="py-1.5 px-2 text-xs text-slate-600 hover:text-red-400 rounded hover:bg-slate-800 transition-colors"
          title="Remove tool"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
