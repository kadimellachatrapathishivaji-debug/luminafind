import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ItemMatch, ItemReport } from '../types';

interface VerificationModalProps {
  isOpen: boolean;
  match: ItemMatch | null;
  lostItem: ItemReport | null;
  foundItem: ItemReport | null;
  onClose: () => void;
  onSubmitVerification: (params: {
    matchId: string;
    questions: string[];
    answers: string[];
  }) => Promise<void>;
  onMarkRecovered: (matchId: string) => Promise<void>;
}

const DEFAULT_QUESTIONS = [
  'What exact initials, engraving, or serial marking is on the rear caseback or tag?',
  'Can you describe the specific position of any hairline wear mark or secondary strap/lining color?',
  'What companion detail, date setting, or accessory is stored inside or attached to the item?',
];

export const VerificationModal: React.FC<VerificationModalProps> = ({
  isOpen,
  match,
  lostItem,
  foundItem,
  onClose,
  onSubmitVerification,
  onMarkRecovered,
}) => {
  const questions =
    match?.challengeQuestions && match.challengeQuestions.length >= 2
      ? match.challengeQuestions
      : foundItem?.finderQuestions && foundItem.finderQuestions.length >= 2
      ? foundItem.finderQuestions
      : DEFAULT_QUESTIONS;

  const [answers, setAnswers] = useState<string[]>(['', '', '']);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAnswers(['', '', '']);
    setErrorMsg(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, match?.id, onClose]);

  if (!isOpen || !match) return null;

  const handleAnswerChange = (index: number, value: string) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const filledCount = answers.filter((a) => a.trim().length >= 3).length;
    if (filledCount < 2) {
      setErrorMsg('Please answer at least 2 blind challenge questions with specific details.');
      return;
    }

    setIsEvaluating(true);
    try {
      await onSubmitVerification({
        matchId: match.id,
        questions,
        answers,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to evaluate ownership claim.'
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const isAlreadyVerified = match.status === 'Verified' || match.status === 'Recovered';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm overflow-y-auto"
    >
      <div className="liquid-glass w-full max-w-2xl rounded-3xl p-6 sm:p-8 space-y-6 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200/70 dark:border-slate-800/80 pb-4">
          <div>
            <p className="text-xs font-mono text-sky-700 dark:text-sky-400">
              Stage 3 &amp; Stage 4 · Finder’s Item Detail Challenge &amp; Ownership Proof
            </p>
            <h2
              id="verification-modal-title"
              className="text-xl font-bold text-slate-950 dark:text-white"
            >
              {foundItem?.title || lostItem?.title || 'Matched Item Verification'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ownership verification modal"
            className="p-2 rounded-xl liquid-glass-subtle text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Verdict & Safe Handoff Panel when Verified */}
        {isAlreadyVerified ? (
          <div className="space-y-6" aria-live="polite">
            <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-base">
                  <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Ownership Verified by Stage 3 Agent</span>
                </div>
                <span className="font-mono text-sm font-bold text-emerald-800 dark:text-emerald-300">
                  {match.verificationConfidence || 94}% Confidence
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {match.verificationReasoning ||
                  'Claimant responses matched the finder’s private item details vaulted during Stage 1 Vision Intake.'}
              </p>
            </div>

            <div className="p-5 rounded-2xl liquid-glass-subtle space-y-4">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                Stage 4 Safe Handoff Meeting Summary &amp; Checklist
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {match.handoffSummary ||
                  `Meet at the staffed administrative reception desk at ${
                    foundItem?.locationName ||
                    'Main Building, Annamacharya College, Boyanapalli'
                  } during college hours.`}
              </p>

              <ul className="space-y-2 text-xs text-slate-800 dark:text-slate-200">
                {(
                  match.handoffChecklist || [
                    `Coordinate pickup at the staffed reception or security desk at ${
                      foundItem?.locationName ||
                      'Main Building, Annamacharya College, Boyanapalli'
                    }`,
                    'Confirm matching LuminaFind Case ID on both devices before handoff',
                    'Inspect the physical caseback/engraving trait together on-site',
                    'Mark the item as Recovered below to close the case log',
                  ]
                ).map((step, i) => (
                  <li key={step} className="flex items-start gap-2.5">
                    <span className="font-mono font-bold text-sky-700 dark:text-sky-400">
                      0{i + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold rounded-xl liquid-glass-subtle text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Close
              </button>
              {match.status !== 'Recovered' && (
                <button
                  type="button"
                  onClick={async () => {
                    await onMarkRecovered(match.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-xl cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Confirm Physical Handoff &amp; Mark as Recovered</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Blind Ownership Challenge Form */
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                The person who found this item ({foundItem?.reporterName || 'Community Finder'}) set these detail questions. Answer the specific details of the item below so Stage 3 AI can verify your ownership.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-4">
              {questions.slice(0, 3).map((q, idx) => (
                <div key={q} className="space-y-1.5">
                  <label
                    htmlFor={`challenge-q-${idx}`}
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    0{idx + 1}. {q}
                  </label>
                  <input
                    id={`challenge-q-${idx}`}
                    type="text"
                    value={answers[idx] || ''}
                    onChange={(e) => handleAnswerChange(idx, e.target.value)}
                    placeholder="Enter specific physical detail..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200/70 dark:border-slate-800/80">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-semibold rounded-xl liquid-glass-subtle text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isEvaluating}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-sky-500 dark:text-slate-950 rounded-xl hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {isEvaluating && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {isEvaluating
                    ? 'Evaluating with Stage 3 Agent...'
                    : 'Submit Answers for AI Verification'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
