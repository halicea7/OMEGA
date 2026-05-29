import React, { useRef, useEffect, useState } from 'react';

export default function ToolWebView({ tool, active, preloadPath }) {
  const wvRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [nav, setNav] = useState({ canGoBack: false, canGoForward: false, loading: true, url: '' });
  const [loadError, setLoadError] = useState(null);
  const [saveBanner, setSaveBanner] = useState(null); // { origin, username, password }
  const [savedConfirm, setSavedConfirm] = useState(false);

  const src = `${tool.protocol}://127.0.0.1:${tool.localPort}${tool.path}`;
  const webviewPreload = preloadPath ? `file://${preloadPath}` : undefined;

  useEffect(() => {
    const wv = wvRef.current;
    if (!wv) return;

    const refresh = () => setNav({
      canGoBack: wv.canGoBack(),
      canGoForward: wv.canGoForward(),
      loading: false,
      url: wv.getURL(),
    });

    const onReady   = () => { setReady(true); setLoadError(null); refresh(); };
    const onStart   = () => setNav((s) => ({ ...s, loading: true }));
    const onStop    = () => refresh();
    const onNav     = () => refresh();
    const onFail    = (e) => {
      if (e.errorCode !== -3) setLoadError(e.errorDescription || 'Failed to load');
      setNav((s) => ({ ...s, loading: false }));
    };
    const onIpc     = (e) => {
      if (e.channel === 'credentials:detected') setSaveBanner(e.args[0]);
    };

    wv.addEventListener('dom-ready',            onReady);
    wv.addEventListener('did-start-loading',    onStart);
    wv.addEventListener('did-stop-loading',     onStop);
    wv.addEventListener('did-navigate',         onNav);
    wv.addEventListener('did-navigate-in-page', onNav);
    wv.addEventListener('did-fail-load',        onFail);
    wv.addEventListener('ipc-message',          onIpc);

    return () => {
      wv.removeEventListener('dom-ready',            onReady);
      wv.removeEventListener('did-start-loading',    onStart);
      wv.removeEventListener('did-stop-loading',     onStop);
      wv.removeEventListener('did-navigate',         onNav);
      wv.removeEventListener('did-navigate-in-page', onNav);
      wv.removeEventListener('did-fail-load',        onFail);
      wv.removeEventListener('ipc-message',          onIpc);
    };
  }, []);

  const handleSave = async () => {
    await window.OMEGA.saveCredentials(saveBanner.origin, saveBanner.username, saveBanner.password);
    setSaveBanner(null);
    setSavedConfirm(true);
    setTimeout(() => setSavedConfirm(false), 2500);
  };

  const goBack    = () => ready && wvRef.current?.goBack();
  const goForward = () => ready && wvRef.current?.goForward();
  const reload    = () => {
    if (!ready) return;
    if (nav.loading) wvRef.current?.stop();
    else wvRef.current?.reload();
  };
  const openInBrowser = () => window.OMEGA.openExternal(nav.url || src);

  const [saveHint, setSaveHint] = useState(null); // 'none' | null

  const handleManualSave = async () => {
    const wv = wvRef.current;
    if (!ready || !wv) return;

    const creds = await wv.executeJavaScript(`
      (() => {
        const pw = document.querySelector('input[type="password"]');
        if (!pw || !pw.value) return null;
        const sel = 'input[type="text"],input[type="email"],input[name*="user" i],input[name*="login" i],input[name*="email" i],input[id*="user" i],input[id*="login" i],input[id*="email" i]';
        const form = pw.closest('form');
        const user = form?.querySelector(sel) ?? document.querySelector(sel);
        return user?.value ? { origin: location.origin, username: user.value, password: pw.value } : null;
      })()
    `);

    if (creds) {
      setSaveBanner(creds);
      setSaveHint(null);
    } else {
      setSaveHint('none');
      setTimeout(() => setSaveHint(null), 2500);
    }
  };

  return (
    <div style={{ display: active ? 'flex' : 'none', flexDirection: 'column', height: '100%' }}>
      {/* Nav bar */}
      <div className="flex items-center gap-1 px-2 py-1.5 bg-slate-900 border-b border-slate-800 shrink-0">
        <NavBtn onClick={goBack} disabled={!nav.canGoBack} title="Back">←</NavBtn>
        <NavBtn onClick={goForward} disabled={!nav.canGoForward} title="Forward">→</NavBtn>
        <NavBtn onClick={reload} title={nav.loading ? 'Stop' : 'Reload'}>
          <span className={nav.loading ? 'inline-block animate-spin' : ''}>↻</span>
        </NavBtn>
        <div className="flex-1 mx-2 px-2.5 py-1 bg-slate-800 rounded text-xs font-mono text-slate-400 truncate border border-slate-700">
          {nav.url || src}
        </div>
        <NavBtn onClick={handleManualSave} disabled={!ready} title={saveHint === 'none' ? 'No login form found' : 'Save password'}>
          {saveHint === 'none' ? '✕' : '🔑'}
        </NavBtn>
        <NavBtn onClick={openInBrowser} title="Open in browser">↗</NavBtn>
      </div>

      {/* Save credentials banner */}
      {saveBanner && (
        <div className="flex items-center gap-3 px-4 py-2 bg-slate-800 border-b border-slate-700 shrink-0">
          <span className="text-xs text-slate-300 flex-1">
            Save password for <span className="font-mono text-slate-200">{saveBanner.username}</span>?
          </span>
          <button
            onClick={handleSave}
            className="px-3 py-1 text-xs font-medium rounded bg-emerald-900 text-emerald-300 hover:bg-emerald-800 transition-colors"
          >
            Save
          </button>
          <button
            onClick={() => setSaveBanner(null)}
            className="px-3 py-1 text-xs font-medium rounded bg-slate-700 text-slate-400 hover:bg-slate-600 transition-colors"
          >
            Not now
          </button>
        </div>
      )}

      {/* Saved confirmation */}
      {savedConfirm && (
        <div className="flex items-center gap-2 px-4 py-2 bg-emerald-950 border-b border-emerald-900 shrink-0">
          <span className="text-xs text-emerald-400">Password saved — will autofill on next visit.</span>
        </div>
      )}

      {/* Load error banner */}
      {loadError && (
        <div className="flex items-center gap-3 px-4 py-2 bg-red-950 border-b border-red-900 shrink-0">
          <span className="text-xs text-red-300 flex-1">⚠ {loadError}</span>
          <button
            onClick={() => { setLoadError(null); wvRef.current?.reload(); }}
            className="text-xs text-red-400 underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      <webview
        ref={wvRef}
        src={src}
        partition="persist:omega"
        preload={webviewPreload}
        style={{ flex: 1, width: '100%' }}
      />
    </div>
  );
}

function NavBtn({ onClick, disabled, title, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="w-7 h-7 flex items-center justify-center rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-sm"
    >
      {children}
    </button>
  );
}
