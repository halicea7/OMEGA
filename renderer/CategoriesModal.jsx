import React, { useState } from 'react';
import { PALETTE, PALETTE_KEYS } from './categoryPalette';

const EMPTY_FORM = { name: '', color: 'blue' };

export default function CategoriesModal({ categories, onSave, onDelete, onClose }) {
  const [view, setView] = useState('list');       // 'list' | 'edit'
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

  const startEdit = (cat) => {
    setForm({ name: cat.name, color: cat.color });
    setEditingId(cat.id);
    setView('edit');
  };

  const startNew = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setView('edit');
  };

  const handleSave = async () => {
    await onSave(editingId ? { id: editingId, ...form } : { ...form });
    setView('list');
  };

  const handleDelete = async (id) => {
    await onDelete(id);
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-slate-900 border border-slate-700 rounded-lg p-6 w-full max-w-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {view === 'list' && (
          <>
            <h2 className="text-sm font-bold text-slate-200 mb-4 tracking-wide uppercase">Categories</h2>
            <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
              {categories.map((cat) => {
                const style = PALETTE[cat.color] ?? PALETTE.slate;
                return (
                  <div key={cat.id} className="flex items-center gap-3 px-3 py-2 rounded bg-slate-800 border border-slate-700">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: style.dot }}
                    />
                    <span
                      className="text-xs font-mono px-1.5 py-0.5 rounded flex-1"
                      style={{ backgroundColor: style.bg, color: style.text }}
                    >
                      {cat.name}
                    </span>
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() => startEdit(cat)}
                        className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(cat.id)}
                        disabled={categories.length <= 1}
                        className="px-2 py-1 text-xs rounded bg-slate-700 text-slate-500 hover:text-red-400 hover:bg-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        title={categories.length <= 1 ? 'Cannot delete last category' : 'Delete'}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={startNew}
                className="flex-1 py-2 text-xs font-medium rounded bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
              >
                + New Category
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
              {editingId ? 'Edit Category' : 'New Category'}
            </h2>
            <div className="flex flex-col gap-4">
              {/* Name */}
              <div className="flex flex-col gap-1">
                <label className="text-xs text-slate-400">Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. C2 Framework"
                  className="bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-slate-500"
                />
              </div>

              {/* Color picker */}
              <div className="flex flex-col gap-2">
                <label className="text-xs text-slate-400">Color</label>
                <div className="grid grid-cols-7 gap-2">
                  {PALETTE_KEYS.map((key) => {
                    const p = PALETTE[key];
                    const selected = form.color === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, color: key }))}
                        title={key}
                        className={`w-8 h-8 rounded-full border-2 transition-all ${
                          selected ? 'border-white scale-110' : 'border-transparent hover:scale-105'
                        }`}
                        style={{ backgroundColor: p.dot }}
                      />
                    );
                  })}
                </div>

                {/* Preview */}
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-slate-500">Preview:</span>
                  <span
                    className="text-xs font-mono px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: PALETTE[form.color]?.bg, color: PALETTE[form.color]?.text }}
                  >
                    {form.name || 'Category'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 mt-5">
              <button
                onClick={handleSave}
                disabled={!form.name.trim()}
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
