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
} from 'lucide-react';
import { ItemVisual } from './ItemIllustrations';
import { fetchMatchQuestions, verifyMatchAnswers } from '../api/campusTraceApi';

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
  onBackToFeed,
}) {
  const match = matches.find((m) => m.id === selectedMatchId) || matches[0] || null;
  const lostItem = items.find((i) => i.id === match?.lostId);
  const foundItem = items.find((i) => i.id === match?.foundId);

  const [questions, setQuestions] = useState(match?.questions || []);
  const [answers, setAnswers] = useState({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState(null);
  const [apiError, setApiError] = useState('');
  const [copiedPin, setCopiedPin] = useState(false);

  const matchId = match?.id;
  const isVerified = Boolean(match?.verified || evalResult?.verified);
  const presetLength = match?.questions?.length || 0;

  useEffect(() => {
    if (!matchId || isVerified || presetLength > 0) return;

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
  }, [matchId, isVerified, presetLength]);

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

  const handleCopyPin = (pin) => {
    if (!pin) return;
    navigator.clipboard?.writeText(pin);
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 1800);
  };

  const recovery = evalResult?.recovery || match?.recovery;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
            Zero-leak AI ownership challenge. Answer based on hidden markers to unlock your
            Digital Recovery Pass.
          </p>
        </div>
      </div>

      {/* Match Switcher */}
      {matches.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {matches.map((m) => {
            const active = m.id === match?.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMatch(m.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer flex items-center gap-2 ${
                  active
                    ? 'bg-white border-[#0369A1] text-[#1E1B4B] shadow-xs ring-2 ring-[#0369A1]/15'
                    : 'bg-white/70 border-slate-200 text-slate-600 hover:bg-white'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    m.verified ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                  }`}
                />
                <span>{m.lostTitle || 'Matched Pair'}</span>
                <span className="font-mono-tech text-[10px] text-slate-400">
                  {m.overallScore}%
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!match || !lostItem || !foundItem ? (
        <div className="editorial-card rounded-3xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-500">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-lg text-slate-900">
            No Matches Ready for Verification
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            When the Spatial-Temporal Matcher pairs a Lost report with a Found report, you can
            verify ownership and claim your recovery pass here.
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
        <div className="space-y-6">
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
                    {lostItem.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#F59E0B]" />
                    {lostItem.location}
                  </p>
                </div>
              </div>

              {/* Found Item (Blurred until verified) */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex gap-4 items-center">
                <div className="relative w-24 h-20 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-white">
                  <div className={`w-full h-full transition-all duration-500 ${isVerified ? '' : 'blur-md scale-110'}`}>
                    <ItemVisual item={foundItem} />
                  </div>
                  {!isVerified && (
                    <div className="absolute inset-0 bg-slate-900/20 flex items-center justify-center">
                      <EyeOff className="w-4 h-4 text-white drop-shadow" />
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 mb-1">
                    {isVerified ? <Unlock className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                    Found Item · {match.overallScore}% Match
                  </span>
                  <h3 className="font-display font-bold text-sm text-slate-900 truncate">
                    {foundItem.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isVerified
                      ? foundItem.location
                      : 'Photo & pickup details protected until verified'}
                  </p>
                </div>
              </div>
            </div>

            {/* Granular AI Match Telemetry */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Cross-Modal Match Reasoning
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

          {/* Either Digital Recovery Pass OR Dynamic AI Challenge */}
          {isVerified && recovery ? (
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-sky-50 border-2 border-emerald-300 p-6 sm:p-7 shadow-sm space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-200/70 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#10B981] text-white flex items-center justify-center shadow-sm">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Digital Recovery Pass · Ownership Verified
                    </span>
                    <h2 className="font-display font-extrabold text-xl text-slate-900">
                      Ready for Campus Pickup
                    </h2>
                  </div>
                </div>

                {evalResult?.score !== undefined && (
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold self-start sm:self-auto">
                    Verification Score: {evalResult.score}%
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-5">
                <RecoveryQrBadge code={recovery.releasePin} />

                <div className="flex-1 space-y-3 text-center sm:text-left">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Pickup Desk / Locker</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {recovery.pickupPoint}
                    </p>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {recovery.instructions}
                  </p>
                </div>

                <div className="w-full sm:w-auto rounded-2xl bg-slate-900 text-white px-5 py-4 flex flex-col items-center justify-center gap-2 shrink-0">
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
            </motion.section>
          ) : (
            <section className="editorial-card rounded-3xl p-6 sm:p-7 space-y-5">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900">
                    AI Ownership Security Challenge
                  </h2>
                  <p className="text-xs text-slate-500">
                    Generated dynamically from hidden physical markers on the Found item.
                  </p>
                </div>
              </div>

              {loadingQuestions ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 flex flex-col items-center justify-center text-center gap-2.5">
                  <Loader2 className="w-6 h-6 text-[#0369A1] animate-spin" />
                  <p className="text-sm font-semibold text-slate-800">
                    Ownership Verifier generating custom questions...
                  </p>
                  <p className="text-xs text-slate-500">
                    Inspecting hidden markers via Gemini 2.5 Flash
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
                          setEvalResult(null);
                        }}
                        placeholder="Be specific (exact color, placement, text, sticker design, or wear location)..."
                        className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/20 focus:border-[#0369A1]"
                      />
                    </div>
                  ))}

                  {evalResult && !evalResult.verified && (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 text-xs text-amber-950">
                        <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">
                            Verification Denied ({evalResult.score ?? 0}% match)
                          </p>
                          <p className="mt-0.5 text-amber-900">{evalResult.feedback}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers({});
                          setEvalResult(null);
                        }}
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
        </div>
      )}
    </motion.div>
  );
}
