import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Lock,
  Unlock,
  MapPin,
  KeyRound,
  Copy,
  Check,
  AlertTriangle,
  EyeOff,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  ArrowRight,
  Sparkles,
  PackageCheck,
} from 'lucide-react';
import { ItemVisual } from './ItemIllustrations';
import {
  fetchMatchQuestions,
  verifyMatchAnswers,
  completeMatchRetrieval,
} from '../api/campusTraceApi';

/**
 * Lightweight deterministic QR-style SVG badge derived from the release PIN (<1 KB).
 */
function RecoveryQrBadge({ code = 'CT-0000' }) {
  const seed = code.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const cells = [];
  for (let r = 0; r < 7; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const inCorner =
        (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
      const active = inCorner || ((seed + r * 13 + c * 7) % 3 !== 0);
      if (active) {
        cells.push(
          <rect
            key={`${r}-${c}`}
            x={4 + c * 6}
            y={4 + r * 6}
            width="4.6"
            height="4.6"
            rx="1"
            fill={inCorner ? '#1E1B4B' : '#0F172A'}
          />
        );
      }
    }
  }

  return (
    <svg
      viewBox="0 0 50 50"
      className="w-24 h-24 rounded-xl bg-white p-1.5 border border-emerald-200 shadow-xs shrink-0"
      aria-label={`Recovery pass code ${code}`}
    >
      <rect width="50" height="50" rx="6" fill="#FFFFFF" />
      {cells}
    </svg>
  );
}

export function VerificationCenterView({
  matches,
  items,
  selectedMatchId,
  onSelectMatch,
  onVerifyResult,
  onCompleteRetrieval,
  onBackToFeed,
}) {
  const match = selectedMatchId
    ? matches.find((m) => m.id === selectedMatchId) || null
    : null;
  const lostItem = match ? items.find((i) => i.id === match.lostId) : null;
  const foundItem = match ? items.find((i) => i.id === match.foundId) : null;

  const [questions, setQuestions] = useState(match?.questions || []);
  const [answers, setAnswers] = useState({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [evalResult, setEvalResult] = useState(null);
  const [apiError, setApiError] = useState('');
  const [copiedPin, setCopiedPin] = useState(false);

  const matchId = match?.id;
  const isVerified = Boolean(match?.verified || evalResult?.verified);
  const isCompleted = Boolean(match?.completed);
  const isLocked = Boolean(match?.locked || evalResult?.locked);
  const failedAttempts = evalResult?.failedAttempts ?? match?.failedAttempts ?? 0;
  const remainingAttempts = Math.max(0, 3 - failedAttempts);
  const presetLength = match?.questions?.length || 0;

  useEffect(() => {
    if (!matchId || isVerified || isLocked || presetLength > 0) return;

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
          setQuestions(data.questions || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setApiError(err?.message || 'Failed to generate security questions.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingQuestions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [matchId, isVerified, isLocked, presetLength]);

  const allAnswered =
    questions.length > 0 &&
    questions.every((q) => typeof answers[q.id] === 'string' && answers[q.id].trim().length > 0);

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!matchId || !allAnswered || isEvaluating) return;

    setIsEvaluating(true);
    setApiError('');
    try {
      const result = await verifyMatchAnswers(matchId, answers);
      setEvalResult(result);
      onVerifyResult(matchId, result);
    } catch (err) {
      setApiError(err?.message || 'Failed to evaluate answers.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleConfirmRetrieved = async () => {
    if (!matchId || isCompleting) return;
    setIsCompleting(true);
    setApiError('');
    try {
      const res = await completeMatchRetrieval(matchId);
      onCompleteRetrieval(matchId, res);
    } catch (err) {
      setApiError(err?.message || 'Could not confirm item retrieval.');
    } finally {
      setIsCompleting(false);
    }
  };

  const handleCopyPin = (pin) => {
    if (!pin) return;
    navigator.clipboard?.writeText(pin);
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 1800);
  };

  const recovery = evalResult?.recovery || match?.recovery;

  // Categorized lists for direct navbar tab overview
  const pendingMatches = matches.filter((m) => !m.verified && !m.locked);
  const unlockedMatches = matches.filter((m) => m.verified && !m.completed);
  const completedMatches = matches.filter((m) => m.completed);
  const lockedMatches = matches.filter((m) => m.locked);

  // OVERVIEW MODE (opened directly from Navbar without a specific match selected)
  if (!match) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
        className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBackToFeed}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#1E1B4B] mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Live Recovery Feed
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Verification &amp; <span className="brand-gradient-text">Pickup Center</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Select a pending match to verify ownership, or open an unlocked Digital Recovery Pass
              to confirm pickup.
            </p>
          </div>
        </div>

        {matches.length === 0 ? (
          <div className="editorial-card rounded-3xl p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-500">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h2 className="font-display font-bold text-lg text-slate-900">
              No Matches Ready for Verification
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              When the Spatial-Temporal Matcher pairs a Lost report with a Found report, pending
              challenges and unlocked pickup passes will appear here.
            </p>
            <button
              type="button"
              onClick={onBackToFeed}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white brand-gradient cursor-pointer mt-2"
            >
              Return to Recovery Feed
            </button>
          </div>
        ) : (
          <div className="space-y-7">
            {/* Pending Verifications */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#F59E0B]" />
                  Pending Verifications ({pendingMatches.length})
                </h2>
              </div>

              {pendingMatches.length === 0 ? (
                <div className="editorial-card rounded-2xl p-6 text-xs text-slate-500">
                  No matches awaiting ownership verification right now.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pendingMatches.map((m) => {
                    const lItem = items.find((i) => i.id === m.lostId);
                    const fItem = items.find((i) => i.id === m.foundId);
                    const leftAttempts = Math.max(0, 3 - (m.failedAttempts || 0));
                    return (
                      <div
                        key={m.id}
                        className="editorial-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-16 h-14 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0 relative">
                              <div className="w-full h-full blur-xs scale-105">
                                <ItemVisual item={fItem || lItem} />
                              </div>
                              <div className="absolute inset-0 bg-slate-900/20 flex items-center justify-center">
                                <Lock className="w-3.5 h-3.5 text-white" />
                              </div>
                            </div>
                            <div className="min-w-0">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-[#1E1B4B] border border-indigo-200 mb-1">
                                <Sparkles className="w-2.5 h-2.5 text-[#0369A1]" />
                                {m.overallScore}% Match
                              </span>
                              <h3 className="font-display font-bold text-sm text-slate-900 truncate">
                                {lItem?.title || m.lostTitle}
                              </h3>
                              <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 text-[#F59E0B]" />
                                {m.location} · {leftAttempts} of 3 attempts left
                              </p>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectMatch(m.id)}
                          className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white brand-gradient flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
                        >
                          <span>Start Verification</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Unlocked Recovery Passes */}
            <section className="space-y-3">
              <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#10B981]" />
                Unlocked Recovery Passes ({unlockedMatches.length})
              </h2>

              {unlockedMatches.length === 0 ? (
                <div className="editorial-card rounded-2xl p-6 text-xs text-slate-500">
                  No verified recovery passes awaiting pickup yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {unlockedMatches.map((m) => {
                    const fItem = items.find((i) => i.id === m.foundId);
                    return (
                      <div
                        key={m.id}
                        className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-16 h-14 rounded-xl overflow-hidden border border-emerald-200 bg-white shrink-0">
                            <ItemVisual item={fItem} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                                Ready for Pickup
                              </span>
                              <span className="font-mono-tech text-xs font-bold px-2 py-0.5 rounded-md bg-slate-900 text-emerald-300">
                                {m.recovery?.releasePin}
                              </span>
                            </div>
                            <h3 className="font-display font-bold text-sm text-slate-900 truncate mt-0.5">
                              {fItem?.title || m.foundTitle}
                            </h3>
                            <p className="text-xs text-slate-600 truncate mt-0.5">
                              {m.recovery?.pickupPoint || m.location}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectMatch(m.id)}
                          className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#10B981] hover:bg-emerald-700 text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <PackageCheck className="w-4 h-4" />
                          <span>Open Recovery Pass &amp; Confirm Pickup</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Completed / Locked History */}
            {(completedMatches.length > 0 || lockedMatches.length > 0) && (
              <section className="space-y-3">
                <h2 className="font-display font-bold text-sm text-slate-700">
                  Completed &amp; Locked Claims ({completedMatches.length + lockedMatches.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {completedMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMatch(m.id)}
                      className="editorial-card rounded-xl p-4 flex items-center justify-between text-left hover:border-slate-300 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase text-emerald-700">
                          RECOVERED
                        </span>
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {m.foundTitle || m.lostTitle}
                        </p>
                      </div>
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                    </button>
                  ))}
                  {lockedMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMatch(m.id)}
                      className="rounded-xl bg-rose-50/70 border border-rose-200 p-4 flex items-center justify-between text-left hover:border-rose-300 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase text-rose-700">
                          LOCKED (3/3 FAILED)
                        </span>
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {m.foundTitle || m.lostTitle}
                        </p>
                      </div>
                      <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </motion.div>
    );
  }

  // FOCUSED MATCH MODE (Stage A / Stage B / Stage C for exact selectedMatchId)
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
    >
      {/* Navigation Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onSelectMatch(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0369A1] hover:text-[#1E1B4B] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Verifications &amp; Passes
          </button>
          <span className="text-slate-300">|</span>
          <button
            type="button"
            onClick={onBackToFeed}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Live Recovery Feed
          </button>
        </div>

        <span className="font-mono-tech text-[11px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-500">
          Match ID: {match.id}
        </span>
      </div>

      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          {foundItem?.title || match.foundTitle || 'Ownership Verification'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Campus Zone: <strong className="text-slate-800">{match.location}</strong> · AI Match
          Confidence: <strong className="text-[#0369A1]">{match.overallScore}%</strong>
        </p>
      </div>

      {/* Matched Pair Overview Card */}
      <section className="editorial-card rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Lost Item */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex gap-4 items-center">
            <div className="w-24 h-20 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-white">
              <ItemVisual item={lostItem} />
            </div>
            <div className="min-w-0">
              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-[#1E1B4B] border border-indigo-200 mb-1">
                Lost Report
              </span>
              <h3 className="font-display font-bold text-sm text-slate-900 truncate">
                {lostItem?.title || match.lostTitle}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#F59E0B]" />
                {lostItem?.location || match.location}
              </p>
            </div>
          </div>

          {/* Found Item (Stage A: Blurred with Protected badge | Stage C: Unblurred) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex gap-4 items-center">
            <div className="relative w-24 h-20 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-white">
              <div
                className={`w-full h-full transition-all duration-500 ${
                  isVerified ? '' : 'blur-md scale-110'
                }`}
              >
                <ItemVisual item={foundItem} />
              </div>
              {!isVerified && (
                <div className="absolute inset-0 bg-slate-900/25 flex items-center justify-center">
                  <EyeOff className="w-4 h-4 text-white drop-shadow" />
                </div>
              )}
            </div>

            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 mb-1">
                {isVerified ? <Unlock className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                {isVerified ? 'Found Item · Unsealed' : 'Protected by Ownership Verifier'}
              </span>
              <h3 className="font-display font-bold text-sm text-slate-900 truncate">
                {foundItem?.title || match.foundTitle}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isVerified
                  ? foundItem?.location || match.location
                  : 'Photo & pickup desk hidden until verified'}
              </p>
            </div>
          </div>
        </div>

        {/* Cross-Modal Sub-Scores */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              Spatial-Temporal &amp; Cross-Modal Telemetry
            </span>
            <div className="flex flex-wrap gap-2 font-mono-tech text-[11px]">
              <span className="px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-200">
                Vision {match.visionScore}%
              </span>
              {match.semanticScore !== undefined && (
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Semantic {match.semanticScore}%
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                Spatial {match.spatialScore}%
              </span>
              <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200">
                Temporal {match.temporalScore}%
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{match.reasoning}</p>
        </div>
      </section>

      {/* STAGE C: Unlocked Digital Recovery Pass (VERIFIED or COMPLETED) */}
      {isVerified && recovery ? (
        <motion.section
          initial={{ opacity: 0, y: 14, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28 }}
          className={`rounded-3xl border-2 p-6 sm:p-7 shadow-sm space-y-5 ${
            isCompleted
              ? 'bg-gradient-to-br from-slate-50 via-white to-emerald-50 border-emerald-400'
              : 'bg-gradient-to-br from-emerald-50 via-white to-sky-50 border-emerald-300'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-200/70 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#10B981] text-white flex items-center justify-center shadow-sm">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  {isCompleted
                    ? 'Handoff Complete · Items Marked RECOVERED'
                    : 'Digital Recovery Pass · Ownership Verified'}
                </span>
                <h2 className="font-display font-extrabold text-xl text-slate-900">
                  {isCompleted ? 'Item Successfully Retrieved' : 'Ready for Campus Pickup'}
                </h2>
              </div>
            </div>

            {evalResult?.score !== undefined && (
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold self-start sm:self-auto">
                Verification Score: {evalResult.score}%
              </span>
            )}
          </div>

          <div className="flex flex-col md:flex-row items-center md:items-stretch gap-5">
            {/* Unblurred Found Photo inside Pass */}
            <div className="w-full md:w-36 h-28 md:h-auto rounded-2xl overflow-hidden border border-emerald-200 bg-white shrink-0">
              <ItemVisual item={foundItem} className="w-full h-full" />
            </div>

            <RecoveryQrBadge code={recovery.releasePin} />

            <div className="flex-1 space-y-2.5 text-center md:text-left">
              <div>
                <p className="text-xs font-semibold text-slate-500">Pickup Desk / Locker</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">{recovery.pickupPoint}</p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{recovery.instructions}</p>
            </div>

            <div className="w-full md:w-auto rounded-2xl bg-slate-900 text-white px-5 py-4 flex flex-col items-center justify-center gap-2 shrink-0">
              <span className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold flex items-center gap-1">
                <KeyRound className="w-3 h-3 text-emerald-400" />
                Release PIN
              </span>
              <span className="font-mono-tech text-2xl font-extrabold tracking-widest text-emerald-300">
                {recovery.releasePin}
              </span>
              <button
                type="button"
                onClick={() => handleCopyPin(recovery.releasePin)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedPin ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy PIN
                  </>
                )}
              </button>
            </div>
          </div>

          {apiError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{apiError}</span>
            </div>
          )}

          {/* Confirm Item Retrieved CTA */}
          <div className="pt-4 border-t border-emerald-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {isCompleted ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                <span>
                  Retrieval confirmed. Both Lost &amp; Found records are closed as{' '}
                  <span className="font-mono-tech">RECOVERED</span>.
                </span>
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-600">
                  Once the owner collects the item at the desk, confirm retrieval to close both
                  records.
                </p>
                <button
                  type="button"
                  onClick={handleConfirmRetrieved}
                  disabled={isCompleting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#10B981] hover:bg-emerald-700 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isCompleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Completing Handoff...</span>
                    </>
                  ) : (
                    <>
                      <PackageCheck className="w-4 h-4" />
                      <span>Confirm Item Retrieved</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </motion.section>
      ) : isLocked ? (
        /* 3-STRIKE LOCKOUT STATE */
        <section
          role="alert"
          className="rounded-3xl bg-rose-50 border-2 border-rose-200 p-7 text-center space-y-3"
        >
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-lg text-rose-950">
            Claim Locked (3-Strike Anti-Fraud Policy)
          </h2>
          <p className="text-xs text-rose-800 max-w-md mx-auto leading-relaxed">
            {evalResult?.feedback ||
              'This match has been locked after 3 failed verification attempts to protect item ownership. Please visit the Campus Security Desk with physical proof.'}
          </p>
        </section>
      ) : (
        /* STAGE A & B: Locked Challenge & Live AI Evaluation */
        <section className="editorial-card rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#10B981]" />
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Ownership Security Challenge
                </h2>
                <p className="text-xs text-slate-500">
                  Dynamic questions generated from hidden physical markers on this Found item.
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                remainingAttempts === 1
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <Lock className="w-3 h-3" />
              {remainingAttempts} of 3 attempts left
            </span>
          </div>

          {loadingQuestions ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 flex flex-col items-center justify-center text-center gap-2.5">
              <Loader2 className="w-6 h-6 text-[#0369A1] animate-spin" />
              <p className="text-sm font-semibold text-slate-800">
                Ownership Verifier generating questions for &ldquo;{foundItem?.title}&rdquo;...
              </p>
              <p className="text-xs text-slate-500">
                Inspecting private security markers via Gemini
              </p>
            </div>
          ) : (
            <form onSubmit={handleVerifySubmit} className="space-y-4">
              {apiError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{apiError}</span>
                </div>
              )}

              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-2.5"
                >
                  <label
                    htmlFor={`q-${q.id}`}
                    className="block text-sm font-semibold text-slate-900"
                  >
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-[#1E1B4B] text-xs font-bold mr-2">
                      {idx + 1}
                    </span>
                    {q.question}
                  </label>
                  <input
                    id={`q-${q.id}`}
                    type="text"
                    value={answers[q.id] || ''}
                    onChange={(e) => {
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                    }}
                    placeholder="Be specific (exact color, placement, text, sticker design, or wear location)..."
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/20 focus:border-[#0369A1]"
                  />
                </div>
              ))}

              {evalResult && !evalResult.verified && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 text-xs text-amber-950">
                    <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        Verification Failed ({evalResult.score ?? 0}% match · {remainingAttempts} of
                        3 attempts left)
                      </p>
                      <p className="mt-0.5 text-amber-900">{evalResult.feedback}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAnswers({})}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:underline shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={!allAnswered || isEvaluating}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white brand-gradient shadow-sm hover:opacity-95 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  {isEvaluating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Grading Answers with Gemini...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>Verify Ownership &amp; Unlock Recovery Pass</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </motion.div>
  );
}
