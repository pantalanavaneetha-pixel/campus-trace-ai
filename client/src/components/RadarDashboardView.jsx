import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Radio,
  MapPin,
  Clock,
  ShieldCheck,
  Eye,
  Compass,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  ArrowLeftRight,
  Lock,
  Unlock,
} from 'lucide-react';
import { AGENT_META, CAMPUS_LOCATIONS } from '../data/demoScenarios';
import { ItemVisual } from './ItemIllustrations';

function formatRelativeTime(iso) {
  const diffMins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const hrs = Math.floor(diffMins / 60);
  const rem = diffMins % 60;
  return rem ? `${hrs}h ${rem}m ago` : `${hrs}h ago`;
}

function getRadarXY(item) {
  const loc = CAMPUS_LOCATIONS.find((l) => l.name === item.location) || CAMPUS_LOCATIONS[0];
  const angle = ((loc.angleDeg + (item.radarOffset?.dAngle || 0)) * Math.PI) / 180;
  const r = Math.min(43, Math.max(12, (loc.radiusPct + (item.radarOffset?.dRadius || 0)) * 0.52));
  return {
    x: 50 + r * Math.cos(angle),
    y: 50 + r * Math.sin(angle),
  };
}

export function RadarDashboardView({
  items,
  matches,
  logs,
  selectedMatchId,
  onSelectMatch,
  onOpenVerification,
  onTriggerSweep,
  isSweeping,
}) {
  const [listFilter, setListFilter] = useState('all'); // 'all' | 'lost' | 'found'

  const selectedMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) || matches[0] || null,
    [matches, selectedMatchId]
  );

  const itemMap = useMemo(() => {
    const map = new Map();
    items.forEach((it) => map.set(it.id, it));
    return map;
  }, [items]);

  const matchByItemId = useMemo(() => {
    const map = new Map();
    matches.forEach((m) => {
      map.set(m.lostId, m);
      map.set(m.foundId, m);
    });
    return map;
  }, [matches]);

  const filteredItems = useMemo(() => {
    if (listFilter === 'all') return items;
    return items.filter((it) => it.type === listFilter);
  }, [items, listFilter]);

  const lostCount = items.filter((i) => i.type === 'lost').length;
  const foundCount = items.filter((i) => i.type === 'found').length;

  const selectedLostItem = selectedMatch ? itemMap.get(selectedMatch.lostId) : null;
  const selectedFoundItem = selectedMatch ? itemMap.get(selectedMatch.foundId) : null;

  const lostPos = selectedLostItem ? getRadarXY(selectedLostItem) : null;
  const foundPos = selectedFoundItem ? getRadarXY(selectedFoundItem) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5"
    >
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="glass-beacon rounded-2xl px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Beacons
            </p>
            <p className="font-display text-xl font-extrabold text-slate-900 mt-0.5">
              {lostCount} Lost <span className="text-slate-300 font-normal">/</span> {foundCount} Found
            </p>
          </div>
          <div className="w-9 h-9 rounded-xl brand-gradient-soft flex items-center justify-center text-[#312E81]">
            <Radio className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-beacon rounded-2xl px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Vision Embeddings
            </p>
            <p className="font-display text-xl font-extrabold text-[#7C3AED] mt-0.5">
              {items.length} Indexed
            </p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-violet-50 border border-violet-100 flex items-center justify-center text-[#7C3AED]">
            <Eye className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-beacon rounded-2xl px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Spatial-Temporal Pairs
            </p>
            <p className="font-display text-xl font-extrabold text-amber-600 mt-0.5">
              {matches.length} High-Confidence
            </p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-[#F59E0B]">
            <Compass className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-beacon rounded-2xl px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Verified Handoffs
            </p>
            <p className="font-display text-xl font-extrabold text-[#10B981] mt-0.5">
              {matches.filter((m) => m.verified).length} / {matches.length} Unlocked
            </p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#10B981]">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3-Column Split Radar Dashboard */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* LEFT: Active Lost vs Found Cards */}
        <section className="xl:col-span-4 glass-beacon rounded-3xl p-4 sm:p-5 flex flex-col max-h-[760px]">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Lost &amp; Found Beacons
              </h2>
              <p className="text-xs text-slate-500">Select any item to lock radar &amp; inspect</p>
            </div>

            <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/70">
              {[
                { id: 'all', label: 'All' },
                { id: 'lost', label: 'Lost' },
                { id: 'found', label: 'Found' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setListFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    listFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 overflow-y-auto thin-scroll pr-1 flex-1">
            <AnimatePresence initial={false}>
              {filteredItems.map((item) => {
                const pairedMatch = matchByItemId.get(item.id);
                const isSelected =
                  selectedMatch &&
                  (selectedMatch.lostId === item.id || selectedMatch.foundId === item.id);
                const isLost = item.type === 'lost';

                return (
                  <motion.div
                    layout
                    key={item.id}
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    onClick={() => pairedMatch && onSelectMatch(pairedMatch.id)}
                    className={`rounded-2xl p-3 border transition-all ${
                      pairedMatch ? 'cursor-pointer' : ''
                    } ${
                      isSelected
                        ? 'bg-white border-[#0284C7] shadow-md shadow-sky-900/10 ring-2 ring-[#0284C7]/15'
                        : 'bg-white/75 border-slate-200/80 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className="w-20 h-16 rounded-xl overflow-hidden border border-slate-200/80 shrink-0 bg-slate-50">
                        <ItemVisual item={item} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                isLost
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {isLost ? 'Lost' : 'Found'}
                            </span>
                            {item.isLive && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-violet-100 text-violet-800 border border-violet-200">
                                AI Live
                              </span>
                            )}
                          </div>

                          {pairedMatch ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                pairedMatch.verified
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {pairedMatch.verified ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  Verified
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-3 h-3" />
                                  {pairedMatch.overallScore}% Match
                                </>
                              )}
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-400">
                              Scanning...
                            </span>
                          )}
                        </div>

                        <h3 className="font-semibold text-sm text-slate-900 truncate">
                          {item.title}
                        </h3>

                        <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1">
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 text-[#F59E0B] shrink-0" />
                            {item.location}
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {formatRelativeTime(item.timestamp)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        {item.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      {pairedMatch && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectMatch(pairedMatch.id);
                            onOpenVerification(pairedMatch.id);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                            pairedMatch.verified
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                              : 'brand-gradient text-white shadow-xs hover:opacity-95'
                          }`}
                        >
                          {pairedMatch.verified ? (
                            <>
                              <Unlock className="w-3 h-3" />
                              Pickup Info
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              Verify
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </section>

        {/* CENTER: Concentric Radar Scanner + Selected Match Telemetry */}
        <section className="xl:col-span-4 glass-beacon rounded-3xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                Concentric Radar Scanner
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-[#0284C7] border border-sky-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7] animate-ping" />
                  LIVE
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Spatial-temporal campus beacon triangulation
              </p>
            </div>
            <button
              type="button"
              onClick={onTriggerSweep}
              disabled={isSweeping}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-sky-300 text-xs font-semibold text-slate-700 shadow-xs transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0284C7] ${isSweeping ? 'animate-spin' : ''}`} />
              <span>{isSweeping ? 'Sweeping...' : 'Agent Sweep'}</span>
            </button>
          </div>

          {/* Radar Circle */}
          <div className="relative w-full max-w-[340px] aspect-square mx-auto my-2 flex items-center justify-center">
            {/* Outer Glass Disc */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/95 to-indigo-50/70 border border-indigo-200/75 shadow-inner overflow-hidden">
              {/* Concentric rings */}
              <div className="absolute inset-[14%] rounded-full border border-indigo-200/70 border-dashed" />
              <div className="absolute inset-[31%] rounded-full border border-sky-200/80" />
              <div className="absolute inset-[46%] rounded-full border border-indigo-300/60" />

              {/* Crosshairs */}
              <div className="absolute inset-y-0 left-1/2 w-px bg-indigo-200/50" />
              <div className="absolute inset-x-0 top-1/2 h-px bg-indigo-200/50" />

              {/* Sweeping Radar Beam */}
              <div
                className="absolute inset-0 rounded-full animate-radar-sweep pointer-events-none"
                style={{
                  background:
                    'conic-gradient(from 0deg, rgba(2, 132, 199, 0.28) 0deg, rgba(49, 46, 129, 0.10) 42deg, transparent 78deg, transparent 360deg)',
                }}
              />

              {/* Active Center Pulse */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                <span className="absolute -inset-4 rounded-full border-2 border-[#0284C7]/45 animate-pulse-ring" />
                <span className="relative block w-3.5 h-3.5 rounded-full brand-gradient ring-4 ring-white shadow-md" />
              </div>

              {/* Campus Zone Labels */}
              {CAMPUS_LOCATIONS.map((loc) => {
                const rad = (loc.angleDeg * Math.PI) / 180;
                const r = loc.radiusPct * 0.56;
                const x = 50 + r * Math.cos(rad);
                const y = 50 + r * Math.sin(rad);
                return (
                  <span
                    key={loc.name}
                    style={{ left: `${x}%`, top: `${y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[9px] font-semibold tracking-tight text-slate-400/90 pointer-events-none whitespace-nowrap select-none"
                  >
                    {loc.name}
                  </span>
                );
              })}

              {/* Connection Arc between Selected Lost & Found Pair */}
              {lostPos && foundPos && (
                <svg
                  viewBox="0 0 100 100"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <defs>
                    <linearGradient id="pairArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#312E81" />
                      <stop offset="100%" stopColor="#10B981" />
                    </linearGradient>
                  </defs>
                  <motion.line
                    key={selectedMatch.id}
                    initial={{ pathLength: 0, opacity: 0.2 }}
                    animate={{ pathLength: 1, opacity: 0.9 }}
                    transition={{ duration: 0.65, ease: 'easeOut' }}
                    x1={lostPos.x}
                    y1={lostPos.y}
                    x2={foundPos.x}
                    y2={foundPos.y}
                    stroke="url(#pairArcGrad)"
                    strokeWidth="1.2"
                    strokeDasharray="2.5 2"
                  />
                </svg>
              )}

              {/* Item Beacons */}
              {items.map((item) => {
                const pos = getRadarXY(item);
                const paired = matchByItemId.get(item.id);
                const isSelected =
                  selectedMatch &&
                  (selectedMatch.lostId === item.id || selectedMatch.foundId === item.id);
                const isLost = item.type === 'lost';

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => paired && onSelectMatch(paired.id)}
                    title={`${item.type.toUpperCase()}: ${item.title} (${item.location})`}
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus:outline-none z-10`}
                  >
                    {isSelected && (
                      <span
                        className={`absolute -inset-2 rounded-full animate-ping opacity-60 ${
                          isLost ? 'bg-[#0284C7]' : 'bg-[#10B981]'
                        }`}
                      />
                    )}
                    <span
                      className={`relative flex items-center justify-center rounded-full border-2 border-white shadow-md transition-transform ${
                        isSelected ? 'w-4 h-4 scale-125' : 'w-3 h-3 group-hover:scale-125'
                      } ${isLost ? 'bg-[#312E81]' : 'bg-[#10B981]'}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-4 text-[11px] text-slate-500 mb-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#312E81]" /> Lost Beacon
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" /> Found Beacon
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-t-2 border-dashed border-[#0284C7]" /> Match Arc
            </span>
          </div>

          {/* Selected Match Telemetry Summary */}
          {selectedMatch && selectedLostItem && selectedFoundItem ? (
            <motion.div
              key={selectedMatch.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl bg-white/90 border border-slate-200/90 p-3.5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ArrowLeftRight className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {selectedLostItem.title}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold shrink-0 ${
                    selectedMatch.verified
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'brand-gradient text-white'
                  }`}
                >
                  {selectedMatch.overallScore}% Match
                </span>
              </div>

              {/* Sub-scores */}
              <div className="grid grid-cols-3 gap-2 mb-2.5">
                <div className="rounded-xl bg-violet-50/80 border border-violet-100 px-2.5 py-1.5">
                  <div className="text-[10px] font-semibold text-violet-700">Vision</div>
                  <div className="font-mono-tech text-xs font-bold text-violet-950">
                    {selectedMatch.visionScore}%
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50/80 border border-amber-100 px-2.5 py-1.5">
                  <div className="text-[10px] font-semibold text-amber-700">Spatial</div>
                  <div className="font-mono-tech text-xs font-bold text-amber-950">
                    {selectedMatch.spatialScore}%
                  </div>
                </div>
                <div className="rounded-xl bg-sky-50/80 border border-sky-100 px-2.5 py-1.5">
                  <div className="text-[10px] font-semibold text-sky-700">Temporal</div>
                  <div className="font-mono-tech text-xs font-bold text-sky-950">
                    {selectedMatch.temporalScore}%
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-600 leading-relaxed mb-3">
                {selectedMatch.spatialReasoning}
              </p>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onOpenVerification(selectedMatch.id)}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  selectedMatch.verified
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                    : 'brand-gradient text-white shadow-md shadow-indigo-900/15'
                }`}
              >
                {selectedMatch.verified ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Ownership Verified — View Pickup Coordinates</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Launch Dynamic Ownership Verification</span>
                  </>
                )}
              </motion.button>
            </motion.div>
          ) : (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-center text-xs text-slate-500">
              Click <strong>Load Demo Scenarios</strong> in the top bar or submit a matching report to
              inspect triangulation telemetry.
            </div>
          )}
        </section>

        {/* RIGHT: Live Scrolling Agent Collaboration Feed */}
        <section className="xl:col-span-4 glass-beacon rounded-3xl p-4 sm:p-5 flex flex-col max-h-[760px]">
          <div className="flex items-center justify-between mb-3.5">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Agent Collaboration Feed
              </h2>
              <p className="text-xs text-slate-500">
                Real-time multi-agent reasoning &amp; handoff logs
              </p>
            </div>
            <span className="font-mono-tech text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
              {logs.length} events
            </span>
          </div>

          {/* Agent Color Key */}
          <div className="flex flex-wrap gap-1.5 mb-3 pb-3 border-b border-slate-200/70">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-violet-50 text-violet-700 border border-violet-200">
              <span className="w-2 h-2 rounded-full bg-[#7C3AED]" /> Vision
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> Spatial-Temporal
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" /> Verification
            </span>
          </div>

          <div className="space-y-2.5 overflow-y-auto thin-scroll pr-1 flex-1">
            <AnimatePresence initial={false}>
              {logs.map((entry) => {
                const agent = AGENT_META[entry.agent] || AGENT_META.vision;
                return (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22 }}
                    className="rounded-2xl bg-white/85 border border-slate-200/80 p-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${agent.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${agent.dotClass}`} />
                        {entry.agentLabel || agent.shortName}
                      </span>
                      <span className="font-mono-tech text-[10px] text-slate-400">
                        {entry.time}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900">{entry.title}</h3>
                      {entry.metric && (
                        <span
                          className={`font-mono-tech text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                            entry.isLive
                              ? 'bg-sky-50 text-[#0284C7] border border-sky-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {entry.metric}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {entry.detail}
                    </p>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </motion.div>
  );
}
