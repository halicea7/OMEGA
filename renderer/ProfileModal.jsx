import React, { useState } from 'react';

const EMPTY_FORM = { name: '', ssh: { host: '', user: '', keyPath: '' } };

export default function ProfileModal({ profiles, activeProfileId, onActivate, onSave, onDelete, onClose }) {
  const [view, setView] = useState('list');       // 'list' | 'edit'
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

  const startEdit = (profile) => {
    setForm({ name: profile.name, ssh: { ...profile.ssh } });
    setEditingId(profile.id);
    setView('edit');
  };

  const startNew = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setView('edit');
  };

  const handleSave = async () => {
    const profile = editingId ? { id: editingId, ...form } : { ...form };
    await onSave(profile);
    setView('list');
  };

  const handleDelete = async (id) => {
    if (profiles.length <= 1) return;
    await onDelete(id);
  };

  const setField = (path) => (e) => {
    const value = e.target.value;
    if (path.startsWith('ssh.')) {
      const key = path.slice(4);
      setForm((prev) => ({ ...prev, ssh: { ...prev.ssh, [key]: value } }));
    } else {
      setForm((prev) => ({ ...prev, [path]: value }));
    }
  };

  const canSave = form.name.trim() && form.ssh.host.trim() && form.ssh.user.trim() && form.ssh.keyPath.trim();

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-slate-900 border border-slate-700 rounded-lg p-6 w-full max-w-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {view === 'list' && (
          <>
            <h2 className="text-sm font-bold text-slate-200 mb-4 tracking-wide uppercase">Profiles</h2>
            <div className="flex flex-col gap-2">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded border ${
                    p.id === activeProfileId
                      ? 'border-emerald-700 bg-emerald-950/60'
                      : 'border-slate-800 bg-slate-800'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-slate-200 font-medium truncate">{p.name}</div>
                    <div className="text-xs font-mono text-slate-500 truncate">{p.ssh.user}@{p.ssh.host}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {p.id === activeProfileId ? (
                      <span className="px-2 py-0.5 text-xs text-emerald-400 font-medium">Active</span>
                    ) : (
                      <button
                        onClick={() => onActivate(p.id)}
                        className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-300 hover:bg-emerald-900 hover:text-emerald-300 transition-colors"
                      >
                        Use
                      </button>
                    )}
                    <button
                      onClick={() => startEdit(p)}
                      className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(p.id)}
                      disabled={profiles.length <= 1}
                      title={profiles.length <= 1 ? 'Cannot delete the last profile' : 'Delete'}
                      className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-500 hover:text-red-400 hover:bg-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={startNew}
                className="flex-1 py-2 text-xs font-medium rounded bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
              >
                + New Profile
              </button>
              <button
                onClick={onClose}
                className="py-2 px-4 text-xs font-medium rounded bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors"
              >
                Done
              </button>
            </div>
          </>
        )}

        {view === 'edit' && (
          <>
            <h2 className="text-sm font-bold text-slate-200 mb-4 tracking-wide uppercase">
              {editingId ? 'Edit Profile' : 'New Profile'}
            </h2>
            <div className="flex flex-col gap-3">
              <Field label="Profile Name" value={form.name}         onChange={setField('name')}         placeholder="Kali Lab" />
              <Field label="Host"         value={form.ssh.host}     onChange={setField('ssh.host')}     placeholder="172.16.235.130" />
              <Field label="User"         value={form.ssh.user}     onChange={setField('ssh.user')}     placeholder="alex" />
              <Field label="Key Path"     value={form.ssh.keyPath}  onChange={setField('ssh.keyPath')}  placeholder="~/.ssh/id_ed25519" />
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={handleSave}
                disabled={!canSave}
                className="flex-1 py-2 text-xs font-medium rounded bg-emerald-900 text-emerald-300 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Save
              </button>
              <button
                onClick={() => setView('list')}
                className="flex-1 py-2 text-xs font-medium rounded bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </>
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
