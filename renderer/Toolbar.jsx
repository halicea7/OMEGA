import React, { useRef, useState, useEffect } from 'react';
import { catStyle } from './categoryPalette';

export default function Toolbar({
  tabs,
  activeTab,
  onTabChange,
  onCloseTab,
  onConnectAll,
  onDisconnectAll,
  onOpenSettings,
  onAddTool,
  profiles,
  activeProfileId,
  onActivateProfile,
  onManageProfiles,
  showLog,
  onToggleLog,
  categories,
  onManageCategories,
}) {
  const tabBarRef = useRef(null);
  const profileMenuRef = useRef(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handler = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [profileMenuOpen]);

  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  return (
    <header
      className="flex items-stretch bg-slate-900 border-b border-slate-800 shrink-0 select-none"
      style={{ WebkitAppRegion: 'drag', minHeight: '40px' }}
    >
      {/* Traffic light spacer */}
      <div className="w-[80px] shrink-0" />

      {/* Branding */}
      <div className="flex items-center pr-3 gap-2 border-r border-slate-800 shrink-0">
        <span className="text-xs font-bold tracking-widest text-slate-400 uppercase">OMEGA</span>
      </div>

      {/* Profile selector */}
      <div ref={profileMenuRef} className="relative flex items-center shrink-0 border-r border-slate-800">
        <button
          onClick={() => setProfileMenuOpen((o) => !o)}
          style={{ WebkitAppRegion: 'no-drag' }}
          className="flex items-center gap-1.5 px-3 h-full text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="max-w-[90px] truncate">{activeProfile?.name ?? 'Default'}</span>
          <span className="text-slate-600 text-[10px]">▾</span>
        </button>
        {profileMenuOpen && (
          <div className="absolute top-full left-0 mt-0.5 min-w-[160px] bg-slate-800 border border-slate-700 rounded shadow-xl z-50">
            {profiles.map((p) => (
              <button
                key={p.id}
                onClick={() => { onActivateProfile(p.id); setProfileMenuOpen(false); }}
                style={{ WebkitAppRegion: 'no-drag' }}
                className={`w-full px-3 py-2 text-xs text-left flex items-center gap-2 transition-colors ${
                  p.id === activeProfileId
                    ? 'text-emerald-300 bg-slate-700'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${p.id === activeProfileId ? 'bg-emerald-500' : 'bg-slate-600'}`} />
                {p.name}
              </button>
            ))}
            <div className="border-t border-slate-700 my-1" />
            <button
              onClick={() => { onManageProfiles(); setProfileMenuOpen(false); }}
              style={{ WebkitAppRegion: 'no-drag' }}
              className="w-full px-3 py-2 text-xs text-left text-slate-500 hover:text-slate-300 hover:bg-slate-700 transition-colors"
            >
              Manage Profiles…
            </button>
          </div>
        )}
      </div>

      {/* Tab strip */}
      <div
        ref={tabBarRef}
        className="flex items-stretch overflow-x-auto flex-1 gap-px"
        style={{ scrollbarWidth: 'none' }}
      >
        <button
          onClick={() => onTabChange('dashboard')}
          style={{ WebkitAppRegion: 'no-drag' }}
          className={`flex items-center px-4 text-xs font-medium shrink-0 border-b-2 transition-colors ${
            activeTab === 'dashboard'
              ? 'border-emerald-500 text-slate-200 bg-slate-950'
              : 'border-transparent text-slate-500 hover:text-slate-300 hover:bg-slate-800'
          }`}
        >
          Dashboard
        </button>

        {tabs.map((tool) => (
          <div
            key={tool.id}
            className={`flex items-center gap-2 px-3 shrink-0 border-b-2 transition-colors ${
              activeTab === tool.id
                ? 'border-emerald-500 bg-slate-950'
                : 'border-transparent hover:bg-slate-800'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: catStyle(categories, tool.category).dot }} />
            <button
              onClick={() => onTabChange(tool.id)}
              style={{ WebkitAppRegion: 'no-drag' }}
              className={`text-xs font-medium transition-colors ${
                activeTab === tool.id ? 'text-slate-200' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {tool.name}
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onCloseTab(tool.id); }}
              style={{ WebkitAppRegion: 'no-drag' }}
              className="text-slate-600 hover:text-slate-300 transition-colors text-xs leading-none px-0.5"
              title="Close tab"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-1.5 px-3 border-l border-slate-800 shrink-0">
        <button
          onClick={onConnectAll}
          style={{ WebkitAppRegion: 'no-drag' }}
          className="px-2.5 py-1 text-xs font-medium rounded bg-emerald-900 text-emerald-300 hover:bg-emerald-800 transition-colors"
        >
          Connect All
        </button>
        <button
          onClick={onDisconnectAll}
          style={{ WebkitAppRegion: 'no-drag' }}
          className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
        >
          Disconnect All
        </button>
        <button
          onClick={onAddTool}
          style={{ WebkitAppRegion: 'no-drag' }}
          className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
        >
          + Add
        </button>
        <button
          onClick={onToggleLog}
          style={{ WebkitAppRegion: 'no-drag' }}
          className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
            showLog ? 'bg-slate-700 text-slate-200' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
          title="Toggle session log"
        >
          Log
        </button>
        <button
          onClick={onManageCategories}
          style={{ WebkitAppRegion: 'no-drag' }}
          className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors"
          title="Manage categories"
        >
          Labels
        </button>
        <button
          onClick={onOpenSettings}
          style={{ WebkitAppRegion: 'no-drag' }}
          className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors"
          title="SSH Settings"
        >
          SSH
        </button>
      </div>
    </header>
  );
}
