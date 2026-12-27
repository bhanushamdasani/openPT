import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Circle } from 'lucide-react';
import { toLogicalMinutes, WakeSyncedTask } from '../../utils/calculations';
import { haptic } from '../../utils/haptics';

interface Props {
  tasks: WakeSyncedTask[];
  completedIds: Record<string, boolean>;
  currentTaskId?: string;
  nowLogical: number;
  onToggleTask: (taskId: string) => void;
  onQuickAction: (task: WakeSyncedTask) => void;
  onOpenTask: (task: WakeSyncedTask) => void;
}

export const TodayTodoList: React.FC<Props> = ({
  tasks,
  completedIds,
  currentTaskId,
  nowLogical,
  onToggleTask,
  onQuickAction,
  onOpenTask
}) => {
  const [showEarlier, setShowEarlier] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  const pending = tasks.filter((t) => !completedIds[t.id]);
  const completed = tasks.filter((t) => completedIds[t.id]);
  const upcoming = pending.filter(
    (t) => t.id === currentTaskId || toLogicalMinutes(t.time) >= nowLogical - 30
  );
  const earlier = pending.filter(
    (t) => t.id !== currentTaskId && toLogicalMinutes(t.time) < nowLogical - 30
  );
  const progressPct = tasks.length > 0 ? Math.round((completed.length / tasks.length) * 100) : 0;

  const renderTaskRow = (task: WakeSyncedTask, isEarlier = false) => {
    const isNext = currentTaskId ? task.id === currentTaskId : false;
    const actionText =
      task.kind === 'workout'
        ? 'Lift'
        : task.kind === 'recovery'
        ? 'Steps'
        : task.kind === 'meal'
        ? 'Log'
        : task.kind === 'hydration'
        ? '+500 ml'
        : task.kind === 'bedtime'
        ? 'Sleep'
        : 'Done';

    return (
      <div
        key={task.id}
        className={`px-3.5 sm:px-5 py-3 flex items-center gap-3 transition-colors ${
          isNext ? 'bg-[var(--surface-elevated)]/65' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => {
            haptic('tap');
            onToggleTask(task.id);
          }}
          className="w-9 h-9 flex items-center justify-center shrink-0 text-[var(--text-muted)] hover:text-[var(--accent-text)] active:scale-95 transition-all"
          aria-label={`Mark ${task.title} complete`}
        >
          <Circle className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            haptic('tap');
            onOpenTask(task);
          }}
          className="flex-1 min-w-0 text-left active:scale-[0.99] transition-all"
        >
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-[#00F0FF] tabular-nums shrink-0">
              {task.time}
            </span>
            {isNext && (
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#C6FF00] text-black shrink-0">
                Now
              </span>
            )}
            {isEarlier && !isNext && (
              <span className="text-[10px] font-medium text-[var(--text-muted)] bg-[var(--surface-elevated)] px-1.5 py-0.5 rounded shrink-0">
                Earlier
              </span>
            )}
          </div>
          <div className="text-sm font-semibold leading-snug line-clamp-2 mt-0.5">{task.title}</div>
          <div className="text-xs text-[var(--text-muted)] line-clamp-1 mt-0.5">{task.subtitle}</div>
        </button>

        <button
          type="button"
          onClick={() => {
            haptic('tap');
            onQuickAction(task);
          }}
          className={`w-[74px] h-10 rounded-xl text-xs font-bold shrink-0 inline-flex items-center justify-center active:scale-95 transition-all ${
            isNext
              ? 'bg-[#C6FF00] text-black'
              : 'bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text)]'
          }`}
        >
          {actionText}
        </button>
      </div>
    );
  };

  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--border)] space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-tight">Today’s Plan</h2>
          <span className="font-mono text-xs font-bold text-[var(--accent-text)] tabular-nums">
            {completed.length}/{tasks.length} done
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-[var(--surface-elevated)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#C6FF00] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="divide-y divide-[var(--border)]">
        {upcoming.map((task) => renderTaskRow(task, false))}

        {earlier.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => {
                haptic('tap');
                setShowEarlier((v) => !v);
              }}
              className="w-full px-4 sm:px-5 py-2.5 flex items-center justify-between text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] bg-[var(--surface-elevated)]/30"
            >
              <span>Earlier today ({earlier.length})</span>
              {showEarlier ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            {showEarlier && (
              <div className="divide-y divide-[var(--border)]">
                {earlier.map((task) => renderTaskRow(task, true))}
              </div>
            )}
          </div>
        )}

        {pending.length === 0 && (
          <div className="px-4 py-6 text-center text-xs text-[var(--text-muted)]">
            All tasks completed for today.
          </div>
        )}
      </div>

      {completed.length > 0 && (
        <div className="border-t border-[var(--border)]">
          <button
            type="button"
            onClick={() => {
              haptic('tap');
              setShowCompleted(!showCompleted);
            }}
            className="w-full min-h-[48px] px-4 sm:px-5 flex items-center justify-between text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <span>Completed ({completed.length})</span>
            {showCompleted ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {showCompleted && (
            <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {completed.map((task) => (
                <button
                  type="button"
                  key={task.id}
                  onClick={() => {
                    haptic('tap');
                    onToggleTask(task.id);
                  }}
                  className="w-full min-h-[48px] px-4 sm:px-5 py-2 flex items-center gap-3 opacity-60 text-left"
                >
                  <CheckCircle2 className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
                  <span className="font-mono text-xs tabular-nums shrink-0">{task.time}</span>
                  <span className="text-xs line-through truncate">{task.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
