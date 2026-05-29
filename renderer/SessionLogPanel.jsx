import React from 'react';

const EVENT_STYLE = {
  'opening':        { label: 'connecting',    color: 'text-amber-300' },
  'service-up':     { label: 'up',            color: 'text-emerald-400' },
  'service-down':   { label: 'down',          color: 'text-red-400' },
  'disconnected':   { label: 'disconnected',  color: 'text-slate-500' },
  'reconnecting':   { label: 'reconnecting',  color: 'text-orange-300' },
  'error':          { label: 'error',         color: 'text-red-400' },
  'wake-reconnect': { label: 'wake',          color: 'text-cyan-300' },
  'profile-switch': { label: 'profile',       color: 'text-purple-300' },
  'x11-launch':     { label: 'x11 launch',    color: 'text-violet-300' },
  'x11-killed':     { label: 'x11 killed',    color: 'text-slate-500' },
};

export default function SessionLogPanel({ log, onClose, onClear }) {
  return (
    <div className="h-[200px] flex flex-col bg-slate-950 border-t border-slate-800 shrink-0">
      <div className="flex items-center px-3 py-1 border-b border-slate-800 shrink-0 gap-2">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide flex-1">Session Log</span>
        <button
          onClick={onClear}
          className="text-xs text-slate-600 hover:text-slate-400 transition-colors px-2 py-0.5 rounded hover:bg-slate-800"
        >
          Clear
        </button>
        <button
          onClick={onClose}
          className="text-xs text-slate-600 hover:text-slate-300 transition-colors w-5 h-5 flex items-center justify-center rounded hover:bg-slate-800"
        >
          ×
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-1 font-mono text-xs">
        {log.length === 0 && (
          <div className="text-slate-600 py-2 text-center">No events yet.</div>
        )}
        {log.map((entry) => {
          const style = EVENT_STYLE[entry.event] ?? { label: entry.event, color: 'text-slate-500' };
          const time  = new Date(entry.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          return (
            <div key={entry.id} className="flex items-baseline gap-2 py-0.5 border-b border-slate-900 last:border-0">
              <span className="text-slate-600 shrink-0 w-[70px]">{time}</span>
              <span className={`shrink-0 w-[80px] truncate ${style.color}`}>{style.label}</span>
              <span className="text-slate-300 shrink-0">{entry.toolName}</span>
              {entry.detail && (
                <span className="text-slate-600 truncate">{entry.detail}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
