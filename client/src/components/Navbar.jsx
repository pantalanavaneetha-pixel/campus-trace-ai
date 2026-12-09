import React from 'react';
import { motion } from 'framer-motion';
import {
  LayoutGrid,
  PlusCircle,
  ShieldCheck,
  Terminal,
  Compass,
  RefreshCw,
} from 'lucide-react';

export function Navbar({
  activeTab,
  onSelectTab,
  pendingMatchesCount,
  unlockedPassesCount,
  logsCount,
  onToggleLogsDrawer,
  onSyncNow,
  isSyncing,
  lastSyncedLabel,
  backendStatus,
}) {
  const activeVerifyBadge = pendingMatchesCount + unlockedPassesCount;

  const tabs = [
    { id: 'feed', label: 'Live Recovery Feed', icon: LayoutGrid },
    { id: 'submit', label: 'Report Lost / Found', icon: PlusCircle },
    {
      id: 'verify',
      label: 'Verification & Pickup',
      icon: ShieldCheck,
      badge: activeVerifyBadge > 0 ? String(activeVerifyBadge) : null,
    },
  ];

  return (
    <header className="sticky top-0 z-40 editorial-glass border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelectTab('feed')}
          className="flex items-center gap-3 text-left cursor-pointer group shrink-0"
        >
          <div className="w-9 h-9 rounded-xl brand-gradient flex items-center justify-center shadow-sm shadow-indigo-950/15">
            <Compass className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-display font-extrabold text-base sm:text-lg tracking-tight brand-gradient-text block leading-none">
              CampusTrace AI
            </span>
            <span className="text-[11px] font-medium text-slate-500 hidden sm:block mt-0.5">
              4-Agent Multimodal Recovery
            </span>
          </div>
        </button>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectTab(tab.id)}
                className={`relative flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0369A1] ${
                  active
                    ? 'text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="editorialNavPill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-lg brand-gradient shadow-xs"
                  />
                )}
                <Icon className="w-4 h-4 relative z-10 shrink-0" />
                <span className="relative z-10">{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`relative z-10 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-600"
            title={
              backendStatus?.ok
                ? `Connected to Express backend (${backendStatus.hasApiKey ? 'Gemini Live' : 'API Key Missing'})`
                : 'Backend server offline'
            }
          >
            <span
              className={`w-2 h-2 rounded-full ${
                backendStatus?.ok
                  ? backendStatus.hasApiKey
                    ? 'bg-[#10B981]'
                    : 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
            />
            <span className="font-medium text-slate-700">
              {backendStatus?.ok
                ? backendStatus.hasApiKey
                  ? 'Gemini Live'
                  : 'Key Missing'
                : 'Server Offline'}
            </span>
          </div>

          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncing}
            aria-label="Sync live state across users"
            title={lastSyncedLabel ? `Last synced at ${lastSyncedLabel}` : 'Sync live state'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#0369A1] ${isSyncing ? 'animate-spin' : ''}`}
            />
            <span className="hidden md:inline">{isSyncing ? 'Syncing...' : 'Sync'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLogsDrawer}
            aria-label="Open AI agent reasoning logs"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5 text-[#0369A1]" />
            <span className="hidden sm:inline">Logs</span>
            <span className="font-mono-tech text-[11px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700">
              {logsCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
