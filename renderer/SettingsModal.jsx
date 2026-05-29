import React, { useState, useEffect, useRef } from 'react';

const MODIFIER_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta']);

function eventToAccelerator(e) {
  if (MODIFIER_KEYS.has(e.key)) return null;

  const parts = [];
  if (e.ctrlKey)  parts.push('Ctrl');
  if (e.altKey)   parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey)  parts.push('Meta');

  if (parts.length === 0) return null; // require at least one modifier

  const KEY_MAP = {
    ' ': 'Space', 'ArrowUp': 'Up', 'ArrowDown': 'Down',
    'ArrowLeft': 'Left', 'ArrowRight': 'Right',
    'Enter': 'Return', 'Escape': 'Escape', 'Tab': 'Tab',
    'Backspace': 'Backspace', 'Delete': 'Delete', 'Insert': 'Insert',
    'Home': 'Home', 'End': 'End', 'PageUp': 'PageUp', 'PageDown': 'PageDown',
    '+': 'Plus',
  };
  const key = KEY_MAP[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase() : null);
  if (!key) return null;

  parts.push(key);
  return parts.join('+');
}

function formatAccelerator(acc) {
  if (!acc) return '—';
  return acc
    .replace('Ctrl', '⌃')
    .replace('Alt', '⌥')
    .replace('Shift', '⇧')
    .replace('Meta', '⌘')
    .replace(/\+/g, ' ');
}

function KeybindRow({ label, name, current, onSave }) {
  const [recording, setRecording] = useState(false);
  const [candidate, setCandidate] = useState(null);
  const [error, setError] = useState('');
  const btnRef = useRef(null);

  useEffect(() => {
    if (!recording) return;
    const handleKey = (e) => {
      e.preventDefault();
      const acc = eventToAccelerator(e);
      if (acc) setCandidate(acc);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [recording]);

  const startRecording = () => {
    setRecording(true);
    setCandidate(null);
    setError('');
  };

  const confirmSave = async () => {
    if (!candidate) return;
    const result = await onSave(name, candidate);
    if (result?.ok === false) {
      setError(result.error || 'Failed to register shortcut (may be taken by another app)');
    } else {
      setError('');
      setRecording(false);
      setCandidate(null);
    }
  };

  const cancelRecording = () => {
    setRecording(false);
    setCandidate(null);
    setError('');
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-slate-400">{label}</span>
        <div className="flex items-center gap-2">
          {!recording ? (
            <>
              <span className="font-mono text-xs text-slate-200 bg-slate-800 border border-slate-700 rounded px-2 py-1 min-w-24 text-center">
                {formatAccelerator(current)}
              </span>
              <button
                ref={btnRef}
                onClick={startRecording}
                className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
              >
                Change
              </button>
            </>
          ) : (
            <>
              <span className={`font-mono text-xs rounded px-2 py-1 min-w-24 text-center border ${
                candidate
                  ? 'bg-slate-800 border-emerald-700 text-emerald-300'
                  : 'bg-slate-800 border-amber-700 text-amber-400 animate-pulse'
              }`}>
                {candidate ? formatAccelerator(candidate) : 'Press keys…'}
              </span>
              <button
                onClick={confirmSave}
                disabled={!candidate}
                className="px-2 py-1 text-xs rounded bg-emerald-900 text-emerald-300 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Save
              </button>
              <button
                onClick={cancelRecording}
                className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-400 hover:bg-slate-600 transition-colors"
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

export default function SettingsModal({ sshConfig, keybinds, onSave, onSaveKeybind, onClose }) {
  const [tab, setTab] = useState('ssh');
  const [form, setForm] = useState({ ...sshConfig });
  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-slate-900 border border-slate-700 rounded-lg p-6 w-full max-w-sm shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Tab bar */}
        <div className="flex rounded border border-slate-700 overflow-hidden mb-5">
          {[{ id: 'ssh', label: 'SSH' }, { id: 'keybinds', label: 'Keybinds' }].map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 py-1.5 text-xs font-medium border-l first:border-l-0 border-slate-700 transition-colors ${
                tab === id ? 'bg-slate-700 text-slate-100' : 'bg-slate-800 text-slate-400 hover:bg-slate-750'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'ssh' && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <Field label="Host" value={form.host} onChange={set('host')} placeholder="172.16.235.130" />
            <Field label="User" value={form.user} onChange={set('user')} placeholder="alex" />
            <Field label="Key Path" value={form.keyPath} onChange={set('keyPath')} placeholder="~/.ssh/id_ed25519" />
            <div className="flex gap-2 mt-2">
              <button
                type="submit"
                className="flex-1 py-2 text-xs font-medium rounded bg-emerald-900 text-emerald-300 hover:bg-emerald-800 transition-colors"
              >
                Save
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2 text-xs font-medium rounded bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {tab === 'keybinds' && (
          <div className="flex flex-col gap-4">
            <p className="text-xs text-slate-500">
              Global shortcuts work even when OMEGA is in the background.
              Click <span className="text-slate-300">Change</span>, then press your desired key combination.
            </p>
            <KeybindRow
              label="Show / Hide Window"
              name="toggleWindow"
              current={keybinds?.toggleWindow}
              onSave={onSaveKeybind}
            />
            <button
              onClick={onClose}
              className="mt-2 py-2 text-xs font-medium rounded bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-slate-400">{label}</label>
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 placeholder-slate-600 font-mono focus:outline-none focus:border-slate-500"
      />
    </div>
  );
}
