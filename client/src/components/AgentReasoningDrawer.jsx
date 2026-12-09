import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Terminal, Eye, Compass, ShieldCheck, KeyRound } from 'lucide-react';
import { AGENT_PIPELINE } from '../config/campusConfig';

const ICON_BY_AGENT = {
  vision: Eye,
  spatial: Compass,
  verifier: ShieldCheck,
  coordinator: KeyRound,
};

export function AgentReasoningDrawer({ isOpen, onClose, logs }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-slate-900/25 backdrop-blur-[2px]"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col"
            aria-label="AI Agent Reasoning Drawer"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl brand-gradient text-white flex items-center justify-center">
                  <Terminal className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900">
                    AI Agent Reasoning Logs
                  </h2>
                  <p className="text-xs text-slate-500">
                    Live Gemini execution trace ({logs.length} events)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0369A1]"
                aria-label="Close AI agent reasoning drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap gap-1.5">
              {AGENT_PIPELINE.map((ag) => (
                <span
                  key={ag.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${ag.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${ag.dotClass}`} />
                  {ag.name}
                </span>
              ))}
            </div>

            <div
              aria-live="polite"
              className="flex-1 overflow-y-auto thin-scroll p-5 space-y-3 bg-[#F8FAFC]"
            >
              {logs.length === 0 ? (
                <div className="text-center py-14 px-4">
                  <p className="text-sm font-semibold text-slate-700">No agent events yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Submit a Lost or Found report to watch the 4 Gemini agents collaborate in real
                    time.
                  </p>
                </div>
              ) : (
                logs.map((entry) => {
                  const meta =
                    AGENT_PIPELINE.find((a) => a.id === entry.agentId) || AGENT_PIPELINE[0];
                  const Icon = ICON_BY_AGENT[entry.agentId] || Terminal;

                  return (
                    <motion.div
                      key={entry.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="editorial-card rounded-2xl p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeClass}`}
                        >
                          <Icon className="w-3 h-3" />
                          {entry.agentName}
                        </span>
                        <span className="font-mono-tech text-[11px] text-slate-400">
                          {entry.timestamp}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{entry.message}</p>
                    </motion.div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
