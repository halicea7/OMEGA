import React, { useState } from 'react';

export default function AddToolModal({ categories, onAdd, onClose }) {
  const defaultCat = categories?.[0]?.id ?? 'scanner';
  const [form, setForm] = useState({
    name: '',
    remotePort: '',
    localPort: '',
    protocol: 'http',
    path: '/',
    category: defaultCat,
    uiType: 'web',
    command: '',
  });

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const setUiType = (val) => setForm((prev) => ({ ...prev, uiType: val }));

  const isX11 = form.uiType === 'x11';

  const handleSubmit = (e) => {
    e.preventDefault();
    const tool = {
      id: form.name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now(),
      name: form.name,
      remotePort: isX11 ? 0 : parseInt(form.remotePort, 10),
      localPort:  isX11 ? 0 : parseInt(form.localPort, 10),
      protocol: form.protocol,
      path: form.path,
      category: form.category,
      uiType: form.uiType,
      command: form.command,
    };
    onAdd(tool);
  };

  const canSubmit = form.name.trim() && (
    isX11
      ? form.command.trim()
      : form.remotePort && form.localPort
  );

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-slate-900 border border-slate-700 rounded-lg p-6 w-full max-w-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-sm font-bold text-slate-200 mb-4 tracking-wide uppercase">Add Tool</h2>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <Field label="Name" value={form.name} onChange={set('name')} required placeholder="e.g. Wireshark" />

          {/* Type toggle */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">Type</label>
            <div className="flex rounded border border-slate-700 overflow-hidden">
              {[
                { val: 'web',     label: 'Web UI' },
                { val: 'backend', label: 'Backend' },
                { val: 'x11',     label: 'X11 GUI' },
              ].map(({ val, label }) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setUiType(val)}
                  className={`flex-1 py-1.5 text-xs font-medium border-l first:border-l-0 border-slate-700 transition-colors ${
                    form.uiType === val
                      ? val === 'web'
                        ? 'bg-emerald-900 text-emerald-300'
                        : val === 'x11'
                        ? 'bg-violet-900 text-violet-300'
                        : 'bg-slate-700 text-slate-200'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* X11: remote command */}
          {isX11 && (
            <Field
              label="Remote Command"
              value={form.command}
              onChange={set('command')}
              required
              placeholder="wireshark"
            />
          )}

          {/* Tunnel tools: ports */}
          {!isX11 && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Remote Port" value={form.remotePort} onChange={set('remotePort')} required type="number" placeholder="8080" />
              <Field label="Local Port"  value={form.localPort}  onChange={set('localPort')}  required type="number" placeholder="8080" />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {!isX11 && (
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">Protocol</label>
                <select
                  value={form.protocol}
                  onChange={set('protocol')}
                  className="bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-slate-500"
                >
                  <option value="http">http</option>
                  <option value="https">https</option>
                </select>
              </div>
            )}
            <div className={`flex flex-col gap-1 ${isX11 ? 'col-span-2' : ''}`}>
              <label className="text-xs text-slate-400">Category</label>
              <select
                value={form.category}
                onChange={set('category')}
                className="bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-slate-500"
              >
                {(categories ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          {!isX11 && (
            <Field label="Path" value={form.path} onChange={set('path')} placeholder="/" />
          )}

          <div className="flex gap-2 mt-2">
            <button
              type="submit"
              disabled={!canSubmit}
              className="flex-1 py-2 text-xs font-medium rounded bg-emerald-900 text-emerald-300 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Add Tool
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
      </div>
    </div>
  );
}

function Field({ label, value, onChange, required, type = 'text', placeholder }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-slate-400">{label}</label>
      <input
        type={type}
        value={value}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        className="bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-slate-500"
      />
    </div>
  );
}
