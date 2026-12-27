import React from 'react';
import { DailyInsight } from '../../utils/calculations';
import { OpenPTLogo } from '../OpenPTLogo';

interface Props {
  insight: DailyInsight;
}

export const SmartInsightCard: React.FC<Props> = ({ insight }) => {
  return (
    <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-5 flex items-start gap-3.5">
      <div className="w-9 h-9 rounded-xl bg-[var(--surface-elevated)] dark:bg-[#040407] border border-[var(--border)] flex items-center justify-center shrink-0">
        <OpenPTLogo size="sm" showWordmark={false} className="w-5 h-5" />
      </div>
      <div className="min-w-0 space-y-1">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">
          {insight.tag}
        </div>
        <div className="text-sm font-bold">{insight.headline}</div>
        <p className="text-xs text-[var(--text-muted)]">{insight.detail}</p>
      </div>
    </div>
  );
};
