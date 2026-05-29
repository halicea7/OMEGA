import React, { useState } from 'react';

export default function PassphraseModal({ keyPath, onUnlocked, onCancel }) {
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await window.OMEGA.addKeyToAgent(keyPath, passphrase);
    setLoading(false);
    if (result.ok) {
      onUnlocked();
    } else {
      setError(result.error || 'Wrong passphrase or ssh-agent not running');
      setPassphrase('');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-slate-900 border border-slate-700 rounded-lg p-6 w-full max-w-sm shadow-2xl">
        <h2 className="text-sm font-bold text-slate-200 mb-1 tracking-wide uppercase">SSH Key Passphrase</h2>
        <p className="text-xs text-slate-500 mb-4 font-mono truncate">{keyPath}</p>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="password"
            autoFocus
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Enter passphrase"
            className="bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-slate-500"
          />
          {error && <p className="text-xs text-red-400">{error}</p>}
          <div className="flex gap-2 mt-1">
            <button
              type="submit"
              disabled={loading || !passphrase}
              className="flex-1 py-2 text-xs font-medium rounded bg-emerald-900 text-emerald-300 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Unlocking…' : 'Unlock'}
            </button>
            <button
              type="button"
              onClick={onCancel}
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
