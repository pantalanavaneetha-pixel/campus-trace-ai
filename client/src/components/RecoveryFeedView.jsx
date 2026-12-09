import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  MapPin,
  Clock,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Eye,
  Compass,
  KeyRound,
  CheckCircle2,
  PlusCircle,
  Terminal,
  ArrowRight,
  PackageOpen,
  Lock,
  Maximize2,
} from 'lucide-react';
import { AGENT_PIPELINE, CAMPUS_LOCATIONS } from '../config/campusConfig';
import { ItemVisual } from './ItemIllustrations';

const STAGE_ICON = {
  vision: Eye,
  spatial: Compass,
  verifier: ShieldCheck,
  coordinator: KeyRound,
};

function formatRelativeTime(iso) {
  const diffMins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const hrs = Math.floor(diffMins / 60);
  const rem = diffMins % 60;
  return rem ? `${hrs}h ${rem}m ago` : `${hrs}h ago`;
}

export function RecoveryFeedView({
  items,
  matches,
  logs,
  activePipelineStage,
  onSyncState,
  isSyncing,
  onGoToSubmit,
  onVerifyMatch,
  onOpenLogsDrawer,
}) {
  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('ALL');

  const matchByItemId = useMemo(() => {
    const map = new Map();
    matches.forEach((m) => {
      if (!map.has(m.lostId)) map.set(m.lostId, m);
      if (!map.has(m.foundId)) map.set(m.foundId, m);
    });
    return map;
  }, [matches]);

  const activeLostCount = items.filter(
    (i) => i.type === 'lost' && i.status !== 'RECOVERED'
  ).length;
  const activeFoundCount = items.filter(
    (i) => i.type === 'found' && i.status !== 'RECOVERED'
  ).length;
  const readyMatchesCount = matches.filter((m) => !m.verified && !m.locked).length;
  const recoveredCount = matches.filter((m) => m.completed).length;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matched = matchByItemId.get(item.id);
      if (filterType === 'lost' && item.type !== 'lost') return false;
      if (filterType === 'found' && item.type !== 'found') return false;
      if (filterType === 'matched' && !matched) return false;
      if (locationFilter !== 'ALL' && item.location !== locationFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.location} ${(item.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filterType, locationFilter, searchQuery, matchByItemId]);

  const latestLogAgentId = logs[0]?.agentId || null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5"
    >
      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="editorial-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">Active Lost</p>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#1E1B4B]">
              {activeLostCount}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              Open reports
            </span>
          </div>
        </div>

        <div className="editorial-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">Active Found</p>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-700">
              {activeFoundCount}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
              Awaiting claim
            </span>
          </div>
        </div>

        <div className="editorial-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">Matches Ready</p>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="font-display text-2xl sm:text-3xl font-extrabold text-amber-600">
              {readyMatchesCount}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
              Pending verify
            </span>
          </div>
        </div>

        <div className="editorial-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">Recovered</p>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#0369A1]">
              {recoveredCount}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-[#0369A1]">
              Closed handoffs
            </span>
          </div>
        </div>
      </div>

      {/* Horizontal 4-Agent Pipeline Bar */}
      <div
        aria-live="polite"
        className="editorial-card rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          {AGENT_PIPELINE.map((agent, idx) => {
            const Icon = STAGE_ICON[agent.id] || Sparkles;
            const isActive = activePipelineStage === agent.id;
            const isRecent = !activePipelineStage && latestLogAgentId === agent.id;

            return (
              <React.Fragment key={agent.id}>
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                    isActive
                      ? `${agent.ringClass} ring-2 shadow-xs`
                      : isRecent
                        ? `${agent.badgeClass}`
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${agent.dotClass} ${
                      isActive ? 'animate-ping' : ''
                    }`}
                  />
                  <Icon className="w-3.5 h-3.5" />
                  <span>{agent.name}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] font-bold uppercase tracking-wider ${
                      isActive
                        ? 'bg-white/90 text-slate-900'
                        : 'bg-white text-slate-500 border border-slate-200/80'
                    }`}
                  >
                    {isActive ? 'Active' : 'Ready'}
                  </span>
                </div>
                {idx < AGENT_PIPELINE.length - 1 && (
                  <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                    →
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenLogsDrawer}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0369A1] hover:text-[#1E1B4B] transition-colors cursor-pointer self-start xl:self-auto shrink-0"
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Full Trace ({logs.length})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="editorial-card rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start md:self-auto overflow-x-auto max-w-full">
          {[
            { id: 'all', label: `All (${items.length})` },
            { id: 'lost', label: 'Lost' },
            { id: 'found', label: 'Found' },
            { id: 'matched', label: `Matched (${matches.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filterType === tab.id}
              onClick={() => setFilterType(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0369A1] ${
                filterType === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 flex-1 md:max-w-lg justify-end">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search reported items"
              placeholder="Search items, brands, locations..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0369A1]"
            />
          </div>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            aria-label="Filter by campus location"
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-[#0369A1]"
          >
            <option value="ALL">All Campus Zones</option>
            {CAMPUS_LOCATIONS.map((loc) => (
              <option key={loc.name} value={loc.name}>
                {loc.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onSyncState}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
            title="Refresh live state from backend"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0369A1] ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Sync</span>
          </button>
        </div>
      </div>

      {/* Balanced 2-Column Workspace: Item Cards (2/3) + Live Agent Activity Panel (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          {items.length === 0 ? (
            <div className="editorial-card rounded-3xl p-10 sm:p-14 text-center">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-4 text-[#1E1B4B]">
                <PackageOpen className="w-7 h-7" />
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                No Lost or Found Reports Yet
              </h2>
              <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
                Upload a real photo, snap a live webcam image, or submit a text report to launch
                Gemini multimodal extraction, spatial-temporal matching, and zero-leak verification.
              </p>

              <div className="mt-6 flex items-center justify-center">
                <button
                  type="button"
                  onClick={onGoToSubmit}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white brand-gradient shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Report Lost / Found Item</span>
                </button>
              </div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="editorial-card rounded-2xl p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No items match your current filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilterType('all');
                  setSearchQuery('');
                  setLocationFilter('ALL');
                }}
                className="mt-2 text-xs font-semibold text-[#0369A1] hover:underline cursor-pointer"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <AnimatePresence initial={false}>
                {filteredItems.map((item) => {
                  const matched = matchByItemId.get(item.id);
                  const isLost = item.type === 'lost';
                  const isRecovered = item.status === 'RECOVERED';

                  return (
                    <motion.article
                      layout
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      className="editorial-card rounded-2xl overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md"
                    >
                      <div>
                        <div className="relative h-44 bg-slate-50 border-b border-slate-200 overflow-hidden">
                          <ItemVisual item={item} className="w-full h-full" />

                          <div className="absolute top-3 left-3 flex items-center gap-1.5">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shadow-xs border ${
                                isRecovered
                                  ? 'bg-slate-900 text-emerald-300 border-slate-700'
                                  : isLost
                                    ? 'bg-white/95 text-[#1E1B4B] border-indigo-200'
                                    : 'bg-emerald-600 text-white border-emerald-500'
                              }`}
                            >
                              {isRecovered ? 'Recovered' : isLost ? 'Lost' : 'Found'}
                            </span>
                          </div>

                          {matched && (
                            <div className="absolute top-3 right-3">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shadow-xs ${
                                  matched.completed
                                    ? 'bg-slate-900 text-emerald-300 border border-slate-700'
                                    : matched.verified
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                      : matched.locked
                                        ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                        : 'brand-gradient text-white'
                                }`}
                              >
                                {matched.completed ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Recovered
                                  </>
                                ) : matched.verified ? (
                                  <>
                                    <KeyRound className="w-3.5 h-3.5" />
                                    Ready for Pickup
                                  </>
                                ) : matched.locked ? (
                                  <>
                                    <Lock className="w-3.5 h-3.5" />
                                    Locked (3/3)
                                  </>
                                ) : (
                                  <>
                                    <Sparkles className="w-3.5 h-3.5" />
                                    {matched.overallScore}% Match
                                  </>
                                )}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="p-5 space-y-3">
                          <div>
                            <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                              {item.title}
                            </h3>

                            <div className="flex items-center gap-3 text-xs text-slate-500 mt-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                                <MapPin className="w-3 h-3 text-[#F59E0B]" />
                                {item.location}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                {formatRelativeTime(item.timestamp)}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                            {item.description}
                          </p>

                          {item.tags && item.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {item.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="px-2 py-0.5 rounded-md bg-violet-50/70 text-violet-800 border border-violet-200/60 text-[11px] font-medium"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}

                          {matched && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-slate-700">
                                  Match Breakdown
                                </span>
                                <span className="font-mono-tech text-slate-500">
                                  V:{matched.visionScore}% · S:{matched.spatialScore}% · T:
                                  {matched.temporalScore}%
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                                {matched.reasoning}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-1">
                        {matched ? (
                          <button
                            type="button"
                            onClick={() => onVerifyMatch(matched.id)}
                            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                              matched.completed
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
                                : matched.verified
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : matched.locked
                                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200'
                                    : 'brand-gradient text-white shadow-sm hover:opacity-95'
                            }`}
                          >
                            {matched.completed ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>View Recovery Record</span>
                              </>
                            ) : matched.verified ? (
                              <>
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Open Digital Recovery Pass</span>
                              </>
                            ) : matched.locked ? (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                <span>View Locked Claim</span>
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Verify &amp; Claim</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="w-full py-2 px-3 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px] font-medium text-slate-500 text-center">
                            Indexed by Vision AI · Monitoring for {isLost ? 'Found' : 'Lost'} match
                          </div>
                        )}
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Right 1/3 Column: Live Agent Activity Panel */}
        <aside
          aria-label="Live Agent Activity Panel"
          className="lg:col-span-4 editorial-card rounded-3xl p-5 flex flex-col lg:sticky lg:top-24 max-h-[680px]"
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl brand-gradient text-white flex items-center justify-center shadow-2xs">
                <Terminal className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-bold text-sm text-slate-900">
                  Live Agent Activity
                </h2>
                <p className="text-[11px] text-slate-500">
                  Real-time multi-agent reasoning stream
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenLogsDrawer}
              aria-label="Expand full agent reasoning drawer"
              title="Expand full drawer"
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          <div
            aria-live="polite"
            className="mt-3.5 space-y-2.5 overflow-y-auto thin-scroll pr-1 flex-1"
          >
            {logs.length === 0 ? (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-500 leading-relaxed mb-2">
                  All 4 Gemini agents are standing by. Real-time extraction, matching, and
                  verification traces will stream here on report submission.
                </p>
                {AGENT_PIPELINE.map((ag) => {
                  const Icon = STAGE_ICON[ag.id] || Terminal;
                  return (
                    <div
                      key={ag.id}
                      className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${ag.badgeClass}`}
                        >
                          <Icon className="w-3 h-3" />
                          {ag.shortName}
                        </span>
                        <span className="text-[10px] font-semibold text-emerald-700">Ready</span>
                      </div>
                      <p className="text-[11px] text-slate-600">{ag.role}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              logs.slice(0, 15).map((entry) => {
                const meta =
                  AGENT_PIPELINE.find((a) => a.id === entry.agentId) || AGENT_PIPELINE[0];
                const Icon = STAGE_ICON[entry.agentId] || Terminal;

                return (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="rounded-2xl bg-slate-50/80 border border-slate-200/80 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
                      >
                        <Icon className="w-3 h-3" />
                        {entry.agentName}
                      </span>
                      <span className="font-mono-tech text-[10px] text-slate-400">
                        {entry.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{entry.message}</p>
                  </motion.div>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
