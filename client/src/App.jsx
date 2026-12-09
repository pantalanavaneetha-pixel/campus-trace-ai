import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { RecoveryFeedView } from './components/RecoveryFeedView';
import { SubmitReportView } from './components/SubmitReportView';
import { VerificationCenterView } from './components/VerificationCenterView';
import { AgentReasoningDrawer } from './components/AgentReasoningDrawer';
import {
  fetchHealth,
  fetchServerState,
  submitReportToServer,
  normalizeServerItem,
  normalizeServerMatch,
  normalizeServerLog,
} from './api/campusTraceApi';

export function App() {
  const [activeTab, setActiveTab] = useState('feed'); // 'feed' | 'submit' | 'verify'
  const [serverState, setServerState] = useState({ items: [], matches: [], agentLogs: [] });
  const [localPreviews, setLocalPreviews] = useState({});
  const [backendStatus, setBackendStatus] = useState({ ok: false, hasApiKey: false });
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [logsDrawerOpen, setLogsDrawerOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState('');
  const [activePipelineStage, setActivePipelineStage] = useState(null);

  const syncFromServer = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsSyncing(true);
    try {
      const [health, state] = await Promise.all([fetchHealth(), fetchServerState()]);
      setBackendStatus(health);
      setServerState({
        items: state.items || [],
        matches: state.matches || [],
        agentLogs: state.agentLogs || [],
      });
      setLastSyncedLabel(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    } catch {
      setBackendStatus({ ok: false, hasApiKey: false });
    } finally {
      if (!silent) setIsSyncing(false);
    }
  }, []);

  // Initial load + real-time multi-user sync on window focus and 8s interval
  useEffect(() => {
    let active = true;

    const runSync = async () => {
      try {
        const [health, state] = await Promise.all([fetchHealth(), fetchServerState()]);
        if (!active) return;
        setBackendStatus(health);
        setServerState({
          items: state.items || [],
          matches: state.matches || [],
          agentLogs: state.agentLogs || [],
        });
        setLastSyncedLabel(
          new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      } catch {
        if (!active) return;
        setBackendStatus({ ok: false, hasApiKey: false });
      }
    };

    runSync();

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        runSync();
      }
    }, 8000);

    const handleFocus = () => runSync();
    window.addEventListener('focus', handleFocus);

    return () => {
      active = false;
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const items = useMemo(
    () => serverState.items.map((it) => normalizeServerItem(it, localPreviews[it.id])),
    [serverState.items, localPreviews]
  );

  const matches = useMemo(
    () => serverState.matches.map(normalizeServerMatch),
    [serverState.matches]
  );

  const logs = useMemo(
    () => serverState.agentLogs.map(normalizeServerLog),
    [serverState.agentLogs]
  );

  const handleSelectTab = useCallback((tabId) => {
    if (tabId === 'verify') {
      setSelectedMatchId(null);
    }
    setActiveTab(tabId);
  }, []);

  const handleSubmitReport = useCallback(async (payload) => {
    setActivePipelineStage('vision');
    const stageTimer = setTimeout(() => setActivePipelineStage('spatial'), 1200);

    try {
      const res = await submitReportToServer(payload);
      if (res.item?.id && payload.previewUrl) {
        setLocalPreviews((prev) => ({
          ...prev,
          [res.item.id]: payload.previewUrl,
        }));
      }
      if (res.state) {
        setServerState({
          items: res.state.items || [],
          matches: res.state.matches || [],
          agentLogs: res.state.agentLogs || [],
        });
        setLastSyncedLabel(
          new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      }
      if (res.newMatches?.length > 0) {
        setSelectedMatchId(res.newMatches[0].id);
      }
      setActiveTab('feed');
    } finally {
      clearTimeout(stageTimer);
      setActivePipelineStage(null);
    }
  }, []);

  const handleVerifyMatch = useCallback((matchId) => {
    setSelectedMatchId(matchId);
    setActiveTab('verify');
  }, []);

  const handleVerifyResult = useCallback((matchId, result) => {
    if (result?.verified) {
      setActivePipelineStage('coordinator');
      setTimeout(() => setActivePipelineStage(null), 1600);
    }
    if (result?.state) {
      setServerState({
        items: result.state.items || [],
        matches: result.state.matches || [],
        agentLogs: result.state.agentLogs || [],
      });
    }
    if (matchId) {
      setSelectedMatchId(matchId);
    }
  }, []);

  const handleCompleteRetrieval = useCallback((matchId, result) => {
    if (result?.state) {
      setServerState({
        items: result.state.items || [],
        matches: result.state.matches || [],
        agentLogs: result.state.agentLogs || [],
      });
    }
    if (matchId) {
      setSelectedMatchId(matchId);
    }
  }, []);

  const pendingMatchesCount = matches.filter((m) => !m.verified && !m.locked).length;
  const unlockedPassesCount = matches.filter((m) => m.verified && !m.completed).length;

  return (
    <div className="min-h-screen bg-editorial-canvas flex flex-col">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        pendingMatchesCount={pendingMatchesCount}
        unlockedPassesCount={unlockedPassesCount}
        logsCount={logs.length}
        onToggleLogsDrawer={() => setLogsDrawerOpen((v) => !v)}
        onSyncNow={() => syncFromServer({ silent: false })}
        isSyncing={isSyncing}
        lastSyncedLabel={lastSyncedLabel}
        backendStatus={backendStatus}
      />

      <main className="flex-1 pb-12">
        <AnimatePresence mode="wait">
          {activeTab === 'feed' && (
            <RecoveryFeedView
              key="tab-feed"
              items={items}
              matches={matches}
              logs={logs}
              activePipelineStage={activePipelineStage}
              onSyncState={() => syncFromServer({ silent: false })}
              isSyncing={isSyncing}
              onGoToSubmit={() => setActiveTab('submit')}
              onVerifyMatch={handleVerifyMatch}
              onOpenLogsDrawer={() => setLogsDrawerOpen(true)}
            />
          )}

          {activeTab === 'submit' && (
            <SubmitReportView
              key="tab-submit"
              onSubmitReport={handleSubmitReport}
            />
          )}

          {activeTab === 'verify' && (
            <VerificationCenterView
              key={`tab-verify-${selectedMatchId || 'overview'}`}
              matches={matches}
              items={items}
              selectedMatchId={selectedMatchId}
              onSelectMatch={setSelectedMatchId}
              onVerifyResult={handleVerifyResult}
              onCompleteRetrieval={handleCompleteRetrieval}
              onBackToFeed={() => setActiveTab('feed')}
            />
          )}
        </AnimatePresence>
      </main>

      <AgentReasoningDrawer
        isOpen={logsDrawerOpen}
        onClose={() => setLogsDrawerOpen(false)}
        logs={logs}
      />
    </div>
  );
}

export default App;
