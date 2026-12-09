import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { RecoveryFeedView } from './components/RecoveryFeedView';
import { SubmitReportView } from './components/SubmitReportView';
import { VerificationCenterView } from './components/VerificationCenterView';
import { AgentReasoningDrawer } from './components/AgentReasoningDrawer';
import { SAMPLE_TEST_PAIR } from './data/demoScenarios';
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
  const [localFallbacks, setLocalFallbacks] = useState({});
  const [backendStatus, setBackendStatus] = useState({ ok: false, hasApiKey: false });
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [logsDrawerOpen, setLogsDrawerOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSeedingSample, setIsSeedingSample] = useState(false);
  const [activePipelineStage, setActivePipelineStage] = useState(null);

  const syncFromServer = useCallback(async () => {
    setIsSyncing(true);
    try {
      const [health, state] = await Promise.all([fetchHealth(), fetchServerState()]);
      setBackendStatus(health);
      setServerState({
        items: state.items || [],
        matches: state.matches || [],
        agentLogs: state.agentLogs || [],
      });
    } catch {
      setBackendStatus({ ok: false, hasApiKey: false });
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchHealth(), fetchServerState()])
      .then(([health, state]) => {
        if (!active) return;
        setBackendStatus(health);
        setServerState({
          items: state.items || [],
          matches: state.matches || [],
          agentLogs: state.agentLogs || [],
        });
      })
      .catch(() => {
        if (!active) return;
        setBackendStatus({ ok: false, hasApiKey: false });
      });
    return () => {
      active = false;
    };
  }, []);

  const items = useMemo(
    () => serverState.items.map((it) => normalizeServerItem(it, localFallbacks[it.id])),
    [serverState.items, localFallbacks]
  );

  const matches = useMemo(
    () => serverState.matches.map(normalizeServerMatch),
    [serverState.matches]
  );

  const logs = useMemo(
    () => serverState.agentLogs.map(normalizeServerLog),
    [serverState.agentLogs]
  );

  const handleSubmitReport = useCallback(async (payload) => {
    setActivePipelineStage('vision');
    const stageTimer = setTimeout(() => setActivePipelineStage('spatial'), 1200);

    try {
      const res = await submitReportToServer(payload);
      if (res.item?.id && (payload.previewUrl || payload.illustrationKey)) {
        setLocalFallbacks((prev) => ({
          ...prev,
          [res.item.id]: {
            previewUrl: payload.previewUrl,
            illustrationKey: payload.illustrationKey,
          },
        }));
      }
      if (res.state) {
        setServerState({
          items: res.state.items || [],
          matches: res.state.matches || [],
          agentLogs: res.state.agentLogs || [],
        });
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

  const handleLoadSampleTestCase = useCallback(async () => {
    if (isSeedingSample) return;
    setIsSeedingSample(true);
    setActivePipelineStage('vision');

    try {
      const lostTime = new Date(
        Date.now() - SAMPLE_TEST_PAIR.lost.timestampOffsetMinutes * 60 * 1000
      ).toISOString();
      const lostRes = await submitReportToServer({
        ...SAMPLE_TEST_PAIR.lost,
        timestamp: lostTime,
      });

      if (lostRes.item?.id) {
        setLocalFallbacks((prev) => ({
          ...prev,
          [lostRes.item.id]: { illustrationKey: SAMPLE_TEST_PAIR.lost.illustrationKey },
        }));
      }

      setActivePipelineStage('spatial');
      const foundTime = new Date(
        Date.now() - SAMPLE_TEST_PAIR.found.timestampOffsetMinutes * 60 * 1000
      ).toISOString();
      const foundRes = await submitReportToServer({
        ...SAMPLE_TEST_PAIR.found,
        timestamp: foundTime,
      });

      if (foundRes.item?.id) {
        setLocalFallbacks((prev) => ({
          ...prev,
          [foundRes.item.id]: { illustrationKey: SAMPLE_TEST_PAIR.found.illustrationKey },
        }));
      }

      if (foundRes.state) {
        setServerState({
          items: foundRes.state.items || [],
          matches: foundRes.state.matches || [],
          agentLogs: foundRes.state.agentLogs || [],
        });
      }
      if (foundRes.newMatches?.length > 0) {
        setSelectedMatchId(foundRes.newMatches[0].id);
      }
    } catch (err) {
      console.error('Sample test case submission failed:', err);
    } finally {
      setActivePipelineStage(null);
      setIsSeedingSample(false);
    }
  }, [isSeedingSample]);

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

  const pendingMatchesCount = matches.filter((m) => !m.verified).length;

  return (
    <div className="min-h-screen bg-editorial-canvas flex flex-col">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pendingMatchesCount={pendingMatchesCount}
        totalMatchesCount={matches.length}
        logsCount={logs.length}
        onToggleLogsDrawer={() => setLogsDrawerOpen((v) => !v)}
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
              onSyncState={syncFromServer}
              isSyncing={isSyncing}
              onGoToSubmit={() => setActiveTab('submit')}
              onVerifyMatch={handleVerifyMatch}
              onOpenLogsDrawer={() => setLogsDrawerOpen(true)}
              onLoadSampleTestCase={handleLoadSampleTestCase}
              isSeedingSample={isSeedingSample}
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
              key={`tab-verify-${selectedMatchId || 'default'}`}
              matches={matches}
              items={items}
              selectedMatchId={selectedMatchId}
              onSelectMatch={setSelectedMatchId}
              onVerifyResult={handleVerifyResult}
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
