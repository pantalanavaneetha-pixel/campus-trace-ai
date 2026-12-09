import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { RadarDashboardView } from './components/RadarDashboardView';
import { SubmitReportView } from './components/SubmitReportView';
import { OwnershipVerificationModal } from './components/OwnershipVerificationModal';
import { createDemoState, processNewSubmission } from './data/demoScenarios';
import {
  fetchHealth,
  fetchServerState,
  submitReportToServer,
  normalizeServerItem,
  normalizeServerMatch,
  normalizeServerLog,
} from './api/campusTraceApi';

export function App() {
  const [activeView, setActiveView] = useState('radar'); // 'radar' | 'submit'
  const [demoState, setDemoState] = useState(() => createDemoState());
  const [liveState, setLiveState] = useState({ items: [], matches: [], agentLogs: [] });
  const [localVisuals, setLocalVisuals] = useState({});
  const [backendStatus, setBackendStatus] = useState({ ok: false, hasApiKey: false });

  const [selectedMatchId, setSelectedMatchId] = useState(
    () => demoState.matches[0]?.id || null
  );
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const [demoLoadedToast, setDemoLoadedToast] = useState(false);
  const [isSweeping, setIsSweeping] = useState(false);

  const syncFromServer = useCallback(async () => {
    try {
      const [health, state] = await Promise.all([fetchHealth(), fetchServerState()]);
      setBackendStatus(health);
      setLiveState({
        items: state.items || [],
        matches: state.matches || [],
        agentLogs: state.agentLogs || [],
      });
      return true;
    } catch {
      setBackendStatus({ ok: false, hasApiKey: false });
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchHealth(), fetchServerState()])
      .then(([health, state]) => {
        if (!active) return;
        setBackendStatus(health);
        setLiveState({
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

  // Combine live AI items/matches/logs (on top) with demo scenarios
  const combinedItems = useMemo(() => {
    const liveNormalized = liveState.items.map((it) => {
      const vis = localVisuals[it.id] || {};
      const normalized = normalizeServerItem(it, vis.previewUrl);
      if (vis.illustrationKey) {
        normalized.illustrationKey = vis.illustrationKey;
      }
      return normalized;
    });
    return [...liveNormalized, ...demoState.items];
  }, [liveState.items, demoState.items, localVisuals]);

  const combinedMatches = useMemo(() => {
    const liveNormalized = liveState.matches.map(normalizeServerMatch);
    return [...liveNormalized, ...demoState.matches];
  }, [liveState.matches, demoState.matches]);

  const combinedLogs = useMemo(() => {
    const liveNormalized = liveState.agentLogs.map(normalizeServerLog);
    return [...liveNormalized, ...demoState.logs];
  }, [liveState.agentLogs, demoState.logs]);

  const handleLoadDemoScenarios = useCallback(() => {
    const fresh = createDemoState();
    setDemoState(fresh);
    setSelectedMatchId(fresh.matches[0]?.id || null);
    setActiveView('radar');
    setDemoLoadedToast(true);
    setTimeout(() => setDemoLoadedToast(false), 2400);
    syncFromServer();
  }, [syncFromServer]);

  const handleOpenVerification = useCallback(
    (matchId) => {
      if (matchId && typeof matchId === 'string') {
        setSelectedMatchId(matchId);
      } else if (!selectedMatchId && combinedMatches[0]) {
        setSelectedMatchId(combinedMatches[0].id);
      }
      setVerificationModalOpen(true);
    },
    [selectedMatchId, combinedMatches]
  );

  const handleDemoVerifySuccess = useCallback((matchId, itemTitle) => {
    setDemoState((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => (m.id === matchId ? { ...m, verified: true } : m)),
      logs: [
        {
          id: `log-verify-${Date.now()}`,
          agent: 'verification',
          time: new Date().toTimeString().slice(0, 8),
          title: `Ownership Verified: ${itemTitle}`,
          detail:
            'All hidden security markers confirmed. Released smart-locker coordinates & handoff PIN to claimant.',
          metric: 'Handoff unlocked',
        },
        ...prev.logs,
      ],
    }));
  }, []);

  const handleLiveVerifyResult = useCallback((matchId, result) => {
    if (result?.state) {
      setLiveState({
        items: result.state.items || [],
        matches: result.state.matches || [],
        agentLogs: result.state.agentLogs || [],
      });
    }
    if (matchId) {
      setSelectedMatchId(matchId);
    }
  }, []);

  const handleSubmitReport = useCallback(
    async (payload) => {
      if (backendStatus.ok) {
        const res = await submitReportToServer(payload);
        if (res.item?.id && (payload.previewUrl || payload.illustrationKey)) {
          setLocalVisuals((prev) => ({
            ...prev,
            [res.item.id]: {
              previewUrl: payload.previewUrl,
              illustrationKey: payload.illustrationKey,
            },
          }));
        }
        if (res.state) {
          setLiveState({
            items: res.state.items || [],
            matches: res.state.matches || [],
            agentLogs: res.state.agentLogs || [],
          });
        }
        if (res.newMatches?.length > 0) {
          setSelectedMatchId(res.newMatches[0].id);
        }
        setActiveView('radar');
        return;
      }

      // Offline fallback if server is not running
      const fallbackItem = {
        id: `${payload.type.toLowerCase()}-${Date.now()}`,
        type: payload.type.toLowerCase(),
        title: payload.title,
        description: payload.description,
        location: payload.location,
        subLocation: payload.subLocation,
        timestamp: payload.timestamp,
        imageUrl: payload.previewUrl,
        illustrationKey: payload.illustrationKey,
        showHiddenMarkers: payload.type === 'FOUND',
        hiddenDetails: payload.privateNote,
        tags: payload.title.split(/\s+/).filter((w) => w.length > 2).slice(0, 3),
        radarOffset: {
          dAngle: Math.round((Math.random() - 0.5) * 14),
          dRadius: Math.round((Math.random() - 0.5) * 10),
        },
      };

      const { newLogs, createdMatch } = processNewSubmission(fallbackItem, combinedItems);
      setDemoState((prev) => ({
        items: [fallbackItem, ...prev.items],
        matches: createdMatch ? [createdMatch, ...prev.matches] : prev.matches,
        logs: [...newLogs.reverse(), ...prev.logs],
      }));
      if (createdMatch) {
        setSelectedMatchId(createdMatch.id);
      }
      setActiveView('radar');
    },
    [backendStatus.ok, combinedItems]
  );

  const handleTriggerSweep = useCallback(async () => {
    if (isSweeping) return;
    setIsSweeping(true);

    const connected = await syncFromServer();
    if (!connected) {
      const nowTime = () => new Date().toTimeString().slice(0, 8);
      setDemoState((prev) => ({
        ...prev,
        logs: [
          {
            id: `log-sweep-${Date.now()}`,
            agent: 'spatial',
            time: nowTime(),
            title: 'Campus Walking-Graph Re-Evaluation',
            detail: `Validated ${combinedMatches.length} active candidate pairs across all 5 campus zones.`,
            metric: 'Graph synced',
          },
          ...prev.logs,
        ],
      }));
    }

    setTimeout(() => setIsSweeping(false), 500);
  }, [isSweeping, syncFromServer, combinedMatches.length]);

  const activeModalMatch =
    combinedMatches.find((m) => m.id === selectedMatchId) || combinedMatches[0] || null;

  const verifiedCount = combinedMatches.filter((m) => m.verified).length;

  return (
    <div className="min-h-screen bg-alabaster-grid flex flex-col">
      <Navbar
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenVerification={() => handleOpenVerification(selectedMatchId)}
        onLoadDemoScenarios={handleLoadDemoScenarios}
        demoLoadedToast={demoLoadedToast}
        activeMatchesCount={combinedMatches.length}
        verifiedCount={verifiedCount}
        backendStatus={backendStatus}
      />

      <main className="flex-1 pb-10">
        <AnimatePresence mode="wait">
          {activeView === 'radar' ? (
            <RadarDashboardView
              key="radar-view"
              items={combinedItems}
              matches={combinedMatches}
              logs={combinedLogs}
              selectedMatchId={selectedMatchId}
              onSelectMatch={setSelectedMatchId}
              onOpenVerification={handleOpenVerification}
              onTriggerSweep={handleTriggerSweep}
              isSweeping={isSweeping}
            />
          ) : (
            <SubmitReportView
              key="submit-view"
              onSubmitReport={handleSubmitReport}
            />
          )}
        </AnimatePresence>
      </main>

      <OwnershipVerificationModal
        key={`${activeModalMatch?.id || 'none'}-${verificationModalOpen ? 'open' : 'closed'}`}
        isOpen={verificationModalOpen}
        match={activeModalMatch}
        matches={combinedMatches}
        items={combinedItems}
        onSelectMatch={setSelectedMatchId}
        onClose={() => setVerificationModalOpen(false)}
        onVerifySuccess={handleDemoVerifySuccess}
        onLiveVerifyResult={handleLiveVerifyResult}
      />
    </div>
  );
}

export default App;
