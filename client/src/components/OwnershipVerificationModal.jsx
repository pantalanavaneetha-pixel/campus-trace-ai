import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ShieldCheck,
  Lock,
  Unlock,
  MapPin,
  KeyRound,
  Copy,
  Check,
  AlertTriangle,
  EyeOff,
  RotateCcw,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { ItemVisual } from './ItemIllustrations';
import { fetchMatchQuestions, verifyMatchAnswers } from '../api/campusTraceApi';

export function OwnershipVerificationModal({
  isOpen,
  match,
  matches,
  items,
  onSelectMatch,
  onClose,
  onVerifySuccess,
  onLiveVerifyResult,
}) {
  const [answers, setAnswers] = useState({});
  const [attemptResult, setAttemptResult] = useState(null);
  const [copiedPin, setCopiedPin] = useState(false);
  const [showDemoHint, setShowDemoHint] = useState(false);

  // Live AI question generation / evaluation states
  const [liveQuestions, setLiveQuestions] = useState(match?.questions || []);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [apiError, setApiError] = useState('');

  const lostItem = items.find((i) => i.id === match?.lostId);
  const foundItem = items.find((i) => i.id === match?.foundId);
  const isLiveMatch = Boolean(match?.isLive);

  const matchId = match?.id;
  const matchVerified = Boolean(match?.verified);
  const hasPresetQuestions = Boolean(match?.questions && match.questions.length > 0);

  useEffect(() => {
    if (!isOpen || !matchId || !isLiveMatch || matchVerified || hasPresetQuestions) return;

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoadingQuestions(true);
        setApiError('');
      }
    });

    fetchMatchQuestions(matchId)
      .then((data) => {
        if (!cancelled) {
          setLiveQuestions(data.questions || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setApiError(err?.message || 'Could not load AI verification questions.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingQuestions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, matchId, isLiveMatch, matchVerified, hasPresetQuestions]);

  if (!isOpen) return null;

  const demoQuestions = match?.securityQuestions || [];
  const activeQuestions = isLiveMatch ? liveQuestions : demoQuestions;

  const allAnswered =
    activeQuestions.length > 0 &&
    activeQuestions.every((q) => {
      const val = answers[q.id];
      return isLiveMatch ? typeof val === 'string' && val.trim().length > 0 : val !== undefined;
    });

  const handleEvaluate = async () => {
    if (isLiveMatch) {
      setIsEvaluating(true);
      setApiError('');
      try {
        const result = await verifyMatchAnswers(match.id, answers);
        setAttemptResult({
          passed: Boolean(result.verified),
          score: result.score,
          feedback: result.feedback,
        });
        if (onLiveVerifyResult) {
          onLiveVerifyResult(match.id, result);
        }
      } catch (err) {
        setApiError(err?.message || 'Verification request failed.');
      } finally {
        setIsEvaluating(false);
      }
      return;
    }

    // Demo scenario local evaluation
    let correctCount = 0;
    demoQuestions.forEach((q) => {
      if (answers[q.id] === q.correctIndex) {
        correctCount += 1;
      }
    });

    const passed = correctCount === demoQuestions.length;
    setAttemptResult({ passed, correctCount, total: demoQuestions.length });

    if (passed && match && !match.verified) {
      onVerifySuccess(match.id, foundItem?.title || 'Matched Item');
    }
  };

  const handleCopyPin = () => {
    if (!match?.pickupDetails?.handoffPin) return;
    navigator.clipboard?.writeText(match.pickupDetails.handoffPin);
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 1800);
  };

  const isUnlocked = Boolean(match?.verified || attemptResult?.passed);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl glass-beacon-strong rounded-3xl overflow-hidden my-auto"
        >
          {/* Header */}
          <div className="brand-gradient px-6 py-4 text-white flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
                {isUnlocked ? (
                  <Unlock className="w-5 h-5 text-emerald-300" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-cyan-200" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display font-bold text-lg leading-tight">
                    Dynamic Ownership Verification
                  </h2>
                  {isLiveMatch && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 text-cyan-100">
                      Gemini Live
                    </span>
                  )}
                </div>
                <p className="text-xs text-cyan-100/90">
                  Zero-leak challenge generated from private Vision Agent markers
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto thin-scroll">
            {/* Match Selector Tabs if multiple matches exist */}
            {matches.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {matches.map((m) => {
                  const lItem = items.find((i) => i.id === m.lostId);
                  const active = m.id === match?.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMatch(m.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-900 shadow-2xs'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          m.verified ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                        }`}
                      />
                      <span>{lItem?.title || m.id}</span>
                      {m.isLive && (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-violet-100 text-violet-700">
                          AI
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {!match || !lostItem || !foundItem ? (
              <div className="text-center py-8 text-sm text-slate-500">
                No matched pair selected. Load Demo Scenarios or submit a matching report first.
              </div>
            ) : (
              <>
                {/* Item Comparison Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/85 border border-slate-200 p-3 flex items-center gap-3">
                    <div className="w-16 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                      <ItemVisual item={lostItem} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                        Lost Report
                      </span>
                      <p className="text-xs font-bold text-slate-900 truncate">{lostItem.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{lostItem.location}</p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/85 border border-slate-200 p-3 flex items-center gap-3 relative overflow-hidden">
                    <div
                      className={`w-16 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0 transition-all ${
                        isUnlocked ? '' : 'blur-[3px] scale-105'
                      }`}
                    >
                      <ItemVisual item={foundItem} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                        {!isUnlocked && <EyeOff className="w-3 h-3" />}
                        Found Item ({match.overallScore}% Match)
                      </span>
                      <p className="text-xs font-bold text-slate-900 truncate">{foundItem.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {isUnlocked ? foundItem.location : 'Pickup zone sealed until verified'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Either UNLOCKED Pickup Coordinates OR Security Challenge */}
                {isUnlocked && match.pickupDetails ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-3xl bg-emerald-50/85 border border-emerald-200 p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-[#10B981] text-white flex items-center justify-center shadow-md shadow-emerald-900/15">
                          <ShieldCheck className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                            Ownership Confirmed
                            {attemptResult?.score !== undefined && ` (${attemptResult.score}%)`}
                          </span>
                          <h3 className="font-display font-bold text-base text-emerald-950 mt-0.5">
                            Pickup Coordinates &amp; Smart Locker Unlocked
                          </h3>
                          {attemptResult?.feedback && (
                            <p className="text-xs text-emerald-800 mt-0.5">{attemptResult.feedback}</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-white border border-emerald-200/80 p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 mb-1">
                          <MapPin className="w-3.5 h-3.5" />
                          Campus Handoff Location
                        </div>
                        <p className="text-xs font-bold text-slate-900">
                          {match.pickupDetails.desk}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {match.pickupDetails.locker} · {match.pickupDetails.hours}
                        </p>
                        <p className="font-mono-tech text-[11px] text-emerald-700 mt-2 bg-emerald-50 px-2 py-1 rounded-lg">
                          {match.pickupDetails.coordinates}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white border border-emerald-200/80 p-3.5 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 mb-1">
                            <KeyRound className="w-3.5 h-3.5" />
                            Smart Locker Release PIN
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Present this code or scan your Student ID at the desk kiosk.
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 bg-slate-900 text-white px-3.5 py-2.5 rounded-xl">
                          <span className="font-mono-tech text-lg font-bold tracking-widest text-emerald-300">
                            {match.pickupDetails.handoffPin}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyPin}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
                          >
                            {copiedPin ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ) : loadingQuestions ? (
                  <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200/70 p-6 flex flex-col items-center justify-center text-center gap-2">
                    <Loader2 className="w-6 h-6 text-[#312E81] animate-spin" />
                    <p className="text-sm font-semibold text-indigo-950">
                      Ownership Verifier Agent generating security questions...
                    </p>
                    <p className="text-xs text-slate-600">
                      Isolating hidden physical markers from the Found item via Gemini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-700">
                        {isLiveMatch
                          ? `Answer the ${activeQuestions.length} AI-generated security questions below:`
                          : `Answer all ${activeQuestions.length} security questions to unlock pickup coordinates:`}
                      </p>
                      {!isLiveMatch && (
                        <button
                          type="button"
                          onClick={() => setShowDemoHint((v) => !v)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7C3AED] hover:underline cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          {showDemoHint ? 'Hide Tester Hint' : 'Tester Hint'}
                        </button>
                      )}
                    </div>

                    {showDemoHint && !isLiveMatch && foundItem.hiddenDetails && (
                      <div className="rounded-xl bg-violet-50 border border-violet-200 px-3.5 py-2 text-xs text-violet-800">
                        <strong>Found Item Hidden Marker:</strong> {foundItem.hiddenDetails}
                      </div>
                    )}

                    {apiError && (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{apiError}</span>
                      </div>
                    )}

                    <div className="space-y-3.5">
                      {activeQuestions.map((q, qIdx) => (
                        <div
                          key={q.id}
                          className="rounded-2xl bg-white/90 border border-slate-200 p-4 space-y-2.5"
                        >
                          <p className="text-sm font-semibold text-slate-900">
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold mr-2">
                              {qIdx + 1}
                            </span>
                            {isLiveMatch ? q.question : q.prompt}
                          </p>

                          {isLiveMatch ? (
                            <input
                              type="text"
                              value={answers[q.id] || ''}
                              onChange={(e) => {
                                setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                                setAttemptResult(null);
                              }}
                              placeholder="Type your answer based on your item's hidden detail..."
                              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50/80 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]/35 focus:border-[#0284C7]"
                            />
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {q.options.map((opt, optIdx) => {
                                const selected = answers[q.id] === optIdx;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => {
                                      setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                                      setAttemptResult(null);
                                    }}
                                    className={`text-left px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                                      selected
                                        ? 'bg-indigo-50 border-[#312E81] text-indigo-950 ring-2 ring-indigo-500/15 font-semibold'
                                        : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-white hover:border-sky-300'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {attemptResult && !attemptResult.passed && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 text-xs text-amber-900">
                          <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                          <span>
                            {isLiveMatch
                              ? `Verification failed (${attemptResult.score ?? 0}%): ${attemptResult.feedback || 'Answers did not match hidden markers.'}`
                              : `Verification failed (${attemptResult.correctCount}/${attemptResult.total} matched). Pickup coordinates remain sealed.`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAnswers({});
                            setAttemptResult(null);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:underline shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      </motion.div>
                    )}

                    <div className="flex items-center justify-end gap-3 pt-1">
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <motion.button
                        whileHover={allAnswered && !isEvaluating ? { scale: 1.02 } : {}}
                        whileTap={allAnswered && !isEvaluating ? { scale: 0.98 } : {}}
                        type="button"
                        disabled={!allAnswered || isEvaluating}
                        onClick={handleEvaluate}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white brand-gradient shadow-md shadow-indigo-900/15 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                      >
                        {isEvaluating ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isEvaluating
                            ? 'Evaluating with Gemini...'
                            : 'Verify Ownership & Unlock Coordinates'}
                        </span>
                      </motion.button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
