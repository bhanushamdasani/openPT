import React from 'react';
import { Exercise } from '../types';
import { MuscleAnatomySvg } from './MuscleAnatomySvg';
import { X, AlertTriangle, Sparkles, Video, ExternalLink } from 'lucide-react';

interface Props {
  exercise: Exercise | null;
  onClose: () => void;
}

export const ExerciseVisualModal: React.FC<Props> = ({ exercise, onClose }) => {
  const [gifError, setGifError] = React.useState(false);

  React.useEffect(() => {
    setGifError(false);
  }, [exercise?.id]);

  React.useEffect(() => {
    if (!exercise) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [exercise, onClose]);

  if (!exercise) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-t-2xl rounded-b-none sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl space-y-5 max-h-[88dvh] overflow-y-auto overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-3">
            {exercise.gifUrl && (
              <img
                src={exercise.gifUrl}
                alt={exercise.name}
                className="w-12 h-12 rounded-xl object-cover bg-[#F4F5F7] dark:bg-white/95 ring-1 ring-black/10 dark:ring-white/10 p-0.5 shrink-0"
              />
            )}
            <div>
              <h2 className="text-lg font-bold leading-snug">{exercise.name}</h2>
              <p className="text-xs text-[var(--text-muted)]">
                {exercise.equipment} · {exercise.defaultSets} ×{' '}
                {exercise.repRange[0] === exercise.repRange[1]
                  ? `${exercise.repRange[0]}s`
                  : `${exercise.repRange[0]}–${exercise.repRange[1]}`}{' '}
                · Tempo {exercise.tempo} · RIR {exercise.targetRIR} · {exercise.restSeconds}s rest
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] shrink-0"
            aria-label="Close guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Real GitHub GIF + Muscle Map */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {exercise.gifUrl && (
            <div className="rounded-xl bg-[#F4F5F7] dark:bg-white/95 p-3 flex flex-col items-center justify-center min-h-[160px]">
              {!gifError ? (
                <img
                  src={exercise.gifUrl}
                  alt={exercise.name}
                  decoding="async"
                  onError={() => setGifError(true)}
                  className="max-h-48 object-contain rounded-lg"
                />
              ) : (
                <div className="text-center px-3 py-6 text-xs text-slate-600">
                  GIF preview unavailable offline. Connect once while viewing this exercise to cache it for offline use.
                </div>
              )}
              <span className="text-[10px] text-slate-600 mt-1.5 font-medium">
                Form demonstration · {exercise.primaryMuscle}
                {exercise.secondaryMuscles.length > 0 ? ` + ${exercise.secondaryMuscles.join(', ')}` : ''} ·{' '}
                <a
                  href="https://github.com/hasaneyldrm/exercises-dataset"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-slate-900"
                >
                  exercises-dataset
                </a>
              </span>
            </div>
          )}
          <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-3.5 flex flex-col justify-center">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] text-center mb-1">
              Muscles Trained
            </div>
            <MuscleAnatomySvg primary={exercise.primaryMuscle} secondary={exercise.secondaryMuscles} />
          </div>
        </div>

        {/* Quick Google AI Mode & Video Tutorials */}
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={`https://www.google.com/search?udm=50&q=${encodeURIComponent(`${exercise.name} proper form setup cues and common mistakes`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-11 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] font-bold text-xs px-3 inline-flex items-center justify-center gap-2 hover:brightness-95 transition-all"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Google AI Guide</span>
            <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
          </a>
          <a
            href={`https://www.google.com/search?tbm=vid&q=${encodeURIComponent(`${exercise.name} proper form tutorial`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-11 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text)] font-bold text-xs px-3 inline-flex items-center justify-center gap-2 hover:border-[var(--accent-border)] transition-all"
          >
            <Video className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
            <span>Form Videos</span>
            <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
          </a>
        </div>

        {/* Minimal 3-Step How To Do It */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[var(--surface-elevated)] p-3 space-y-1">
            <div className="font-semibold text-emerald-600 dark:text-emerald-400">1. Setup</div>
            <p className="text-[var(--text-muted)] leading-relaxed">{exercise.setup}</p>
          </div>
          <div className="rounded-xl bg-[var(--surface-elevated)] p-3 space-y-1">
            <div className="font-semibold text-blue-600 dark:text-blue-400">2. Movement</div>
            <p className="text-[var(--text-muted)] leading-relaxed">{exercise.movement}</p>
          </div>
          <div className="rounded-xl bg-[var(--surface-elevated)] p-3 space-y-1">
            <div className="font-semibold text-violet-600 dark:text-violet-400">3. Breathing &amp; ROM</div>
            <p className="text-[var(--text-muted)] leading-relaxed">{exercise.breathing} {exercise.rangeOfMotion}</p>
          </div>
        </div>

        {/* Mistakes */}
        <div className="space-y-2 text-xs">
          <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 p-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-amber-700 dark:text-amber-300">Avoid: </strong>
              <span className="text-[var(--text-muted)]">{exercise.commonMistakes.join(' • ')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
