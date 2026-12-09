import React from 'react';
import { motion } from 'framer-motion';
import {
  Radio,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

export function Navbar({
  activeView,
  onSelectView,
  onOpenVerification,
  onLoadDemoScenarios,
  demoLoadedToast,
  activeMatchesCount,
  verifiedCount,
  backendStatus,
}) {
  const navItems = [
    { id: 'radar', label: 'Radar Dashboard', icon: Radio },
    { id: 'submit', label: 'Submit Report', icon: PlusCircle },
  ];

  return (
    <header className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pb-2">
      <div className="max-w-[1440px] mx-auto glass-beacon rounded-2xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onSelectView('radar')}
          className="flex items-center gap-3 text-left group cursor-pointer"
        >
          <div className="relative w-10 h-10 rounded-xl brand-gradient flex items-center justify-center shadow-md shadow-indigo-900/20">
            <Radio className="w-5 h-5 text-white" />
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-lg tracking-tight brand-gradient-text">
                CampusTrace AI
              </span>
              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-indigo-50 text-indigo-800 border border-indigo-200/80">
                Multi-Agent
              </span>
            </div>
            <p className="text-xs text-slate-500 hidden sm:block">
              Campus Radar &amp; Glassmorphic Beacon Network
            </p>
          </div>
        </button>

        {/* Center View Switcher */}
        <nav className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-200/80">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="navActivePill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-lg brand-gradient shadow-sm"
                  />
                )}
                <Icon className="w-4 h-4 relative z-10" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenVerification}
            className="relative flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-emerald-700 hover:bg-emerald-50/90 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            <span className="hidden sm:inline">Ownership Gate</span>
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-100 text-emerald-800">
              {verifiedCount}/{activeMatchesCount}
            </span>
          </button>
        </nav>

        {/* Right Actions: Backend Status + Load Demo Scenarios */}
        <div className="flex items-center gap-2.5">
          <div
            className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/75 border border-slate-200/80 text-xs text-slate-600"
            title={
              backendStatus?.ok
                ? `Connected to http://localhost:5000 (${backendStatus.hasApiKey ? 'Gemini API Key Active' : 'No API Key'})`
                : 'Backend offline — using local demo mode'
            }
          >
            <span
              className={`w-2 h-2 rounded-full ${
                backendStatus?.ok ? 'bg-[#10B981] animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span className="font-medium text-slate-700">
              {backendStatus?.ok
                ? backendStatus.hasApiKey
                  ? '4-Agent Gemini Live'
                  : 'Server Live (No Key)'
                : 'Demo Mode'}
            </span>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={onLoadDemoScenarios}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white brand-gradient shadow-md shadow-sky-900/15 hover:shadow-lg hover:shadow-sky-900/20 transition-shadow cursor-pointer"
          >
            {demoLoadedToast ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>3 Scenarios Loaded</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-cyan-200" />
                <span>Load Demo Scenarios</span>
              </>
            )}
          </motion.button>
        </div>
      </div>
    </header>
  );
}
