import React, { useEffect, useState, useCallback } from 'react';
import Toolbar from './Toolbar';
import ToolGrid from './ToolGrid';
import ToolWebView from './ToolWebView';
import AddToolModal from './AddToolModal';
import SettingsModal from './SettingsModal';
import PassphraseModal from './PassphraseModal';
import SessionLogPanel from './SessionLogPanel';
import ProfileModal from './ProfileModal';
import CategoriesModal from './CategoriesModal';

function deriveVisualStatus(tunnelStatus, healthStatus) {
  if (!tunnelStatus || tunnelStatus === 'closed') return 'closed';
  if (tunnelStatus === 'error') return 'error';
  if (tunnelStatus === 'reconnecting') return 'reconnecting';
  if (tunnelStatus === 'running')   return 'running';
  if (tunnelStatus === 'launching') return 'launching';
  if (tunnelStatus === 'opening' && healthStatus === 'up') return 'up';
  if (tunnelStatus === 'opening') return 'opening';
  if (tunnelStatus === 'open') return healthStatus === 'up' ? 'up' : 'down';
  return 'closed';
}

export default function App() {
  const [tools, setTools] = useState([]);
  const [tunnelStatus, setTunnelStatus] = useState({});
  const [healthStatus, setHealthStatus] = useState({});
  const [sshConfig, setSshConfig] = useState({ host: '', user: '', keyPath: '' });
  const [webviewPreloadPath, setWebviewPreloadPath] = useState('');
  const [profiles, setProfiles] = useState([]);
  const [activeProfileId, setActiveProfileId] = useState(null);
  const [categories, setCategories] = useState([]);
  const [showCategories, setShowCategories] = useState(false);
  const [keybinds, setKeybinds] = useState({ toggleWindow: 'Ctrl+Alt+O' });
  const [sessionLog, setSessionLog] = useState([]);
  const [showLog, setShowLog] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAddTool, setShowAddTool] = useState(false);
  const [showProfiles, setShowProfiles] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [openTabs, setOpenTabs] = useState([]);

  useEffect(() => {
    window.OMEGA.getConfig().then(({ ssh, tools: t, webviewPreloadPath: p, profiles: pr, activeProfileId: aid, categories: cats, keybinds: kb }) => {
      setSshConfig(ssh);
      setTools(t);
      setWebviewPreloadPath(p);
      setProfiles(pr || []);
      setActiveProfileId(aid);
      setCategories(cats || []);
      if (kb) setKeybinds(kb);
    });

    window.OMEGA.getLog().then(setSessionLog);

    const unsubTunnel   = window.OMEGA.onTunnelStatus(({ toolId, status }) => {
      setTunnelStatus((prev) => ({ ...prev, [toolId]: status }));
    });
    const unsubHealth   = window.OMEGA.onHealthUpdate(({ toolId, status }) => {
      setHealthStatus((prev) => ({ ...prev, [toolId]: status }));
    });
    const unsubTools    = window.OMEGA.onToolsUpdated((updated) => {
      setTools(updated);
    });
    const unsubProfiles = window.OMEGA.onProfilesUpdated(({ profiles: p, activeProfileId: aid }) => {
      setProfiles(p);
      setActiveProfileId(aid);
      setPendingAction(null);
      const active = p.find((prof) => prof.id === aid);
      if (active) setSshConfig(active.ssh);
    });
    const unsubLog      = window.OMEGA.onLogEntry((entry) => {
      setSessionLog((prev) => [entry, ...prev].slice(0, 500));
    });

    const unsubCats = window.OMEGA.onCategoriesUpdated(setCategories);

    return () => { unsubTunnel(); unsubHealth(); unsubTools(); unsubProfiles(); unsubLog(); unsubCats(); };
  }, []);

  // --- Tab management ---

  const openInApp = useCallback((tool) => {
    setOpenTabs((prev) => prev.find((t) => t.id === tool.id) ? prev : [...prev, tool]);
    setActiveTab(tool.id);
  }, []);

  const closeTab = useCallback((toolId) => {
    setOpenTabs((prev) => prev.filter((t) => t.id !== toolId));
    setActiveTab((cur) => cur === toolId ? 'dashboard' : cur);
  }, []);

  const openInBrowser = useCallback((tool) => {
    window.OMEGA.openExternal(`${tool.protocol}://127.0.0.1:${tool.localPort}${tool.path}`);
  }, []);

  // --- Connection flow ---

  const connectWithAgentCheck = useCallback(async (action) => {
    const inAgent = await window.OMEGA.agentHasKey(sshConfig.keyPath);
    if (inAgent) executeAction(action);
    else setPendingAction(action);
  }, [sshConfig.keyPath]); // eslint-disable-line

  const executeAction = (action) => {
    if (action.type === 'single') {
      setTunnelStatus((prev) => ({ ...prev, [action.toolId]: 'opening' }));
      window.OMEGA.openTunnel(action.toolId);
    } else if (action.type === 'x11') {
      setTunnelStatus((prev) => ({ ...prev, [action.toolId]: 'launching' }));
      window.OMEGA.launchX11(action.toolId).then((res) => {
        if (!res?.ok) {
          setTunnelStatus((prev) => ({ ...prev, [action.toolId]: 'error' }));
          alert(res?.error || 'Failed to launch X11 session');
        }
      });
    } else {
      window.OMEGA.openAllTunnels();
    }
  };

  const handleConnect = async (toolId) => {
    const tool = tools.find((t) => t.id === toolId);

    if (tool?.uiType === 'x11') {
      const ts = tunnelStatus[toolId];
      if (ts === 'running' || ts === 'launching') {
        await window.OMEGA.killX11(toolId);
      } else {
        connectWithAgentCheck({ type: 'x11', toolId });
      }
      return;
    }

    const ts = tunnelStatus[toolId];
    if (ts === 'open' || ts === 'opening' || ts === 'up' || ts === 'reconnecting') {
      setTunnelStatus((prev) => ({ ...prev, [toolId]: 'closed' }));
      setHealthStatus((prev) => ({ ...prev, [toolId]: 'closed' }));
      await window.OMEGA.closeTunnel(toolId);
    } else {
      connectWithAgentCheck({ type: 'single', toolId });
    }
  };

  const handleConnectAll    = () => connectWithAgentCheck({ type: 'all' });

  const handleDisconnectAll = () => {
    window.OMEGA.closeAllTunnels();
    const cleared = {};
    for (const t of tools) cleared[t.id] = 'closed';
    setTunnelStatus(cleared);
    setHealthStatus(cleared);
  };

  const handlePassphraseUnlocked = () => {
    const action = pendingAction;
    setPendingAction(null);
    if (action) executeAction(action);
  };

  // --- Tool management ---

  const handleAddTool = async (tool) => {
    await window.OMEGA.addTool(tool);
    setShowAddTool(false);
  };

  const handleRemoveTool = async (toolId) => {
    closeTab(toolId);
    await window.OMEGA.removeTool(toolId);
  };

  // --- Settings ---

  const handleSaveSettings = async (newSsh) => {
    await window.OMEGA.saveConfig({ ssh: newSsh });
    setSshConfig(newSsh);
    setShowSettings(false);
  };

  const handleSaveKeybind = useCallback(async (name, accelerator) => {
    const result = await window.OMEGA.setKeybind(name, accelerator);
    if (result?.ok !== false) {
      setKeybinds((prev) => ({ ...prev, [name]: accelerator }));
    }
    return result;
  }, []);

  // --- Profiles ---

  const handleActivateProfile = useCallback(async (id) => {
    await window.OMEGA.activateProfile(id);
    // State updates arrive via onProfilesUpdated + tunnel:status/health:update IPC
  }, []);

  const handleSaveProfile  = useCallback(async (profile) => { await window.OMEGA.saveProfile(profile); }, []);
  const handleDeleteProfile  = useCallback(async (id) => { await window.OMEGA.deleteProfile(id); }, []);

  // --- Categories ---

  const handleSaveCategory   = useCallback(async (cat) => { await window.OMEGA.saveCategory(cat); }, []);
  const handleDeleteCategory = useCallback(async (id)  => { await window.OMEGA.deleteCategory(id); }, []);

  // --- Log ---

  const handleClearLog = useCallback(async () => {
    await window.OMEGA.clearLog();
    setSessionLog([]);
  }, []);

  const toolsWithStatus = tools.map((tool) => ({
    ...tool,
    visualStatus: deriveVisualStatus(tunnelStatus[tool.id], healthStatus[tool.id]),
  }));

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Toolbar
        tabs={openTabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onCloseTab={closeTab}
        onConnectAll={handleConnectAll}
        onDisconnectAll={handleDisconnectAll}
        onOpenSettings={() => setShowSettings(true)}
        onAddTool={() => setShowAddTool(true)}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onActivateProfile={handleActivateProfile}
        onManageProfiles={() => setShowProfiles(true)}
        showLog={showLog}
        onToggleLog={() => setShowLog((s) => !s)}
        categories={categories}
        onManageCategories={() => setShowCategories(true)}
      />

      {/* Dashboard */}
      <main
        style={{ display: activeTab === 'dashboard' ? 'block' : 'none' }}
        className="flex-1 overflow-y-auto p-4"
      >
        <ToolGrid
          tools={toolsWithStatus}
          categories={categories}
          onConnect={handleConnect}
          onOpenInApp={openInApp}
          onOpenInBrowser={openInBrowser}
          onRemove={handleRemoveTool}
        />
      </main>

      {/* Tool webviews */}
      {openTabs.map((tool) => (
        <div
          key={tool.id}
          style={{ display: activeTab === tool.id ? 'flex' : 'none', flex: 1, flexDirection: 'column', overflow: 'hidden' }}
        >
          <ToolWebView tool={tool} active={activeTab === tool.id} preloadPath={webviewPreloadPath} />
        </div>
      ))}

      {/* Session log panel */}
      {showLog && (
        <SessionLogPanel log={sessionLog} onClose={() => setShowLog(false)} onClear={handleClearLog} />
      )}

      {/* Modals */}
      {pendingAction && (
        <PassphraseModal
          keyPath={sshConfig.keyPath}
          onUnlocked={handlePassphraseUnlocked}
          onCancel={() => setPendingAction(null)}
        />
      )}
      {showAddTool && (
        <AddToolModal categories={categories} onAdd={handleAddTool} onClose={() => setShowAddTool(false)} />
      )}
      {showSettings && (
        <SettingsModal
          sshConfig={sshConfig}
          keybinds={keybinds}
          onSave={handleSaveSettings}
          onSaveKeybind={handleSaveKeybind}
          onClose={() => setShowSettings(false)}
        />
      )}
      {showProfiles && (
        <ProfileModal
          profiles={profiles}
          activeProfileId={activeProfileId}
          onActivate={handleActivateProfile}
          onSave={handleSaveProfile}
          onDelete={handleDeleteProfile}
          onClose={() => setShowProfiles(false)}
        />
      )}
      {showCategories && (
        <CategoriesModal
          categories={categories}
          onSave={handleSaveCategory}
          onDelete={handleDeleteCategory}
          onClose={() => setShowCategories(false)}
        />
      )}
    </div>
  );
}
