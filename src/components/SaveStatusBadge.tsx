import { AlertCircle, CheckCircle2, CloudOff, Loader2 } from 'lucide-react';
import type { SaveStatus } from '../types/platform';

interface SaveStatusBadgeProps {
  status: SaveStatus;
  lastSavedAt?: string | null;
  errorMessage?: string;
  compact?: boolean;
}

function formatClock(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function SaveStatusBadge({
  status,
  lastSavedAt,
  errorMessage,
  compact = false,
}: SaveStatusBadgeProps) {
  const timeLabel = formatClock(lastSavedAt);

  if (status === 'saving') {
    return (
      <span
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#2563EB] whitespace-nowrap"
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span>Saving...</span>
      </span>
    );
  }

  if (status === 'unsaved') {
    return (
      <span
        role="status"
        aria-live="polite"
        title="You have unsaved edits"
        className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-amber-700 whitespace-nowrap"
      >
        <CloudOff className="w-3.5 h-3.5 shrink-0" />
        <span>Unsaved{compact ? '' : ' changes'}</span>
      </span>
    );
  }

  if (status === 'error') {
    return (
      <span
        role="alert"
        title={errorMessage || 'Could not save changes'}
        className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-red-600 whitespace-nowrap"
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Save failed</span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      title={timeLabel ? `Last saved at ${timeLabel}` : 'All changes saved'}
      className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#475569] whitespace-nowrap"
    >
      <CheckCircle2 className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
      <span className="tabular-nums">
        {compact ? 'Saved' : timeLabel ? `Saved ${timeLabel}` : 'Saved'}
      </span>
    </span>
  );
}
