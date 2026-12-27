import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCode2,
  History,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  createProjectVersion,
  deleteProjectVersion,
  listProjectVersions,
} from '../lib/firestoreService';
import type { ProjectVersionRecord } from '../types/platform';

interface VersionHistoryModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string | null;
  projectTitle: string;
  projectSummary: string;
  previewHtml?: string;
  files: Array<{ path: string; language: string; content: string }>;
  canPersist: boolean;
  onRestoreVersion: (version: ProjectVersionRecord) => Promise<void> | void;
}

export function VersionHistoryModal({
  open,
  onClose,
  projectId,
  projectTitle,
  projectSummary,
  previewHtml,
  files,
  canPersist,
  onRestoreVersion,
}: VersionHistoryModalProps) {
  const [versions, setVersions] = useState<ProjectVersionRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadVersions = useCallback(async () => {
    if (!projectId || !canPersist) {
      setVersions([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const items = await listProjectVersions(projectId);
      setVersions(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load version history.');
    } finally {
      setLoading(false);
    }
  }, [projectId, canPersist]);

  useEffect(() => {
    if (open) {
      setFeedback(null);
      setError(null);
      void loadVersions();
    }
  }, [open, loadVersions]);

  if (!open) return null;

  const handleSaveSnapshot = async () => {
    if (!projectId || !canPersist) {
      setError('Save this project to your verified account first to record version snapshots.');
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const nextLabel =
        label.trim() || `Checkpoint ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      const created = await createProjectVersion(projectId, {
        label: nextLabel,
        title: projectTitle,
        summary: projectSummary,
        previewHtml,
        files,
      });
      setVersions((prev) => [created, ...prev]);
      setLabel('');
      setFeedback(`Saved snapshot "${created.label}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create version snapshot.');
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (version: ProjectVersionRecord) => {
    setRestoringId(version.id);
    setError(null);
    setFeedback(null);
    try {
      await onRestoreVersion(version);
      setFeedback(`Restored "${version.label}". Save or continue editing.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore selected version.');
    } finally {
      setRestoringId(null);
    }
  };

  const handleDelete = async (version: ProjectVersionRecord) => {
    if (!projectId) return;
    setDeletingId(version.id);
    setError(null);
    try {
      await deleteProjectVersion(projectId, version.id);
      setVersions((prev) => prev.filter((item) => item.id !== version.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete version.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1220]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="version-history-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[#E2E8F2] bg-white shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F2]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center shrink-0">
              <History className="w-4 h-4 text-[#2563EB]" />
            </div>
            <div className="min-w-0">
              <h2 id="version-history-title" className="text-[15px] font-semibold text-[#0B1220] truncate">
                Version History
              </h2>
              <p className="text-[12px] text-[#64748B] truncate">{projectTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close version history"
            className="p-1.5 rounded-md text-[#64748B] hover:text-[#0B1220] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Create new checkpoint */}
        <div className="px-5 py-3.5 border-b border-[#E2E8F2] bg-[#F8FAFC]">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !saving) void handleSaveSnapshot();
              }}
              placeholder="Checkpoint label (e.g. Before hero redesign)"
              maxLength={80}
              disabled={!projectId || !canPersist || saving}
              className="flex-1 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[13px] text-[#0B1220] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => void handleSaveSnapshot()}
              disabled={!projectId || !canPersist || saving}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-[13px] font-medium hover:bg-[#1D4ED8] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>Save Version</span>
            </button>
          </div>
          {!projectId && (
            <p className="mt-2 text-[11.5px] text-[#64748B]">
              Save this project once to start recording restore points in your account.
            </p>
          )}
        </div>

        {(error || feedback) && (
          <div className="px-5 pt-3">
            {error && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {feedback && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[12.5px] text-[#1D4ED8]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}
          </div>
        )}

        {/* List of versions */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
          {loading ? (
            <div className="py-12 flex flex-col items-center gap-2 text-[#64748B] text-[13px]">
              <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
              <span>Loading saved versions...</span>
            </div>
          ) : versions.length === 0 ? (
            <div className="py-12 text-center">
              <Clock className="w-8 h-8 text-[#CBD5E1] mx-auto mb-2.5" />
              <p className="text-[13.5px] font-medium text-[#0B1220]">No versions recorded yet</p>
              <p className="text-[12.5px] text-[#64748B] mt-1">
                Create a checkpoint above before major edits so you can roll back anytime.
              </p>
            </div>
          ) : (
            versions.map((ver) => (
              <div
                key={ver.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-[#E2E8F2] bg-white hover:border-[#CBD5E1] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-[13.5px] font-semibold text-[#0B1220] truncate">{ver.label}</p>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#64748B] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(ver.createdAt).toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileCode2 className="w-3 h-3" />
                      {ver.fileCount} file{ver.fileCount === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleRestore(ver)}
                    disabled={restoringId !== null}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#0B1220] hover:bg-[#EFF6FF] hover:border-[#93C5FD] hover:text-[#1D4ED8] disabled:opacity-55 cursor-pointer transition-colors"
                  >
                    {restoringId === ver.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5 text-[#2563EB]" />
                    )}
                    <span>Restore</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(ver)}
                    disabled={deletingId === ver.id}
                    aria-label={`Delete version ${ver.label}`}
                    className="p-1.5 rounded-md border border-transparent text-[#64748B] hover:text-red-600 hover:bg-red-50 disabled:opacity-55 cursor-pointer transition-colors"
                  >
                    {deletingId === ver.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
