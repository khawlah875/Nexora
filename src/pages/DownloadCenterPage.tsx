import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Download,
  FileImage,
  FileJson,
  FileText,
  FolderArchive,
  HardDrive,
  Loader2,
  Presentation,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  cacheExportBlob,
  clearCachedExportBlobs,
  deleteCachedExportBlob,
  getCachedExportBlob,
  listCachedExportIds,
} from '../lib/exportBlobStore';
import { formatByteSize } from '../lib/exportService';
import {
  clearUserExports,
  deleteExportRecord,
  getProjectById,
  listProjectFiles,
  listUserExports,
} from '../lib/firestoreService';
import { generateExportArtifact, triggerDownloadFromBlob } from '../lib/universalExport';
import type { AppRoute, ExportFormat, ExportHistoryRecord } from '../types/platform';

interface DownloadCenterPageProps {
  onNavigate: (route: AppRoute) => void;
}

type FormatFilter = 'all' | 'zip' | 'pdf' | 'docs' | 'code' | 'images' | 'data';

const FILTER_TABS: Array<{ id: FormatFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'zip', label: 'ZIP' },
  { id: 'pdf', label: 'PDF' },
  { id: 'docs', label: 'DOCX / PPTX / TXT' },
  { id: 'code', label: 'HTML / CSS / JS / React' },
  { id: 'images', label: 'PNG / JPG / SVG' },
  { id: 'data', label: 'JSON' },
];

function matchesFilter(format: ExportFormat, filter: FormatFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'zip') return format === 'zip';
  if (filter === 'pdf') return format === 'pdf';
  if (filter === 'docs') return format === 'docx' || format === 'pptx' || format === 'txt';
  if (filter === 'code') return format === 'html' || format === 'css' || format === 'js' || format === 'react';
  if (filter === 'images') return format === 'png' || format === 'jpg' || format === 'svg';
  if (filter === 'data') return format === 'json';
  return true;
}

function renderFormatIcon(format: ExportFormat) {
  switch (format) {
    case 'zip':
      return <FolderArchive className="w-4 h-4 text-[#2563EB]" />;
    case 'pptx':
      return <Presentation className="w-4 h-4 text-[#2563EB]" />;
    case 'json':
      return <FileJson className="w-4 h-4 text-[#2563EB]" />;
    case 'png':
    case 'jpg':
    case 'svg':
      return <FileImage className="w-4 h-4 text-[#2563EB]" />;
    case 'html':
    case 'css':
    case 'js':
    case 'react':
      return <Code2 className="w-4 h-4 text-[#2563EB]" />;
    default:
      return <FileText className="w-4 h-4 text-[#2563EB]" />;
  }
}

export function DownloadCenterPage({ onNavigate }: DownloadCenterPageProps) {
  const { user } = useAuth();
  const [records, setRecords] = useState<ExportHistoryRecord[]>([]);
  const [cachedIds, setCachedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FormatFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const loadExports = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setRecords([]);
      setCachedIds(new Set());
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotice(null);
    try {
      const [items, localIds] = await Promise.all([
        listUserExports(user.uid),
        listCachedExportIds(),
      ]);
      setRecords(items);
      setCachedIds(localIds);
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to load export history.',
      });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadExports();
  }, [loadExports]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (!matchesFilter(rec.format, filter)) return false;
      if (!q) return true;
      return (
        rec.filename.toLowerCase().includes(q) ||
        rec.projectTitle.toLowerCase().includes(q) ||
        rec.format.toLowerCase().includes(q) ||
        rec.projectType.toLowerCase().includes(q)
      );
    });
  }, [records, filter, search]);

  const totalBytes = useMemo(
    () => records.reduce((sum, rec) => sum + (Number.isFinite(rec.byteSize) ? rec.byteSize : 0), 0),
    [records]
  );

  const localReadyCount = useMemo(
    () => records.filter((rec) => cachedIds.has(rec.id)).length,
    [records, cachedIds]
  );

  const handleRedownload = async (rec: ExportHistoryRecord) => {
    setBusyId(rec.id);
    setNotice(null);
    try {
      const cached = await getCachedExportBlob(rec.id);
      if (cached && cached.size > 0) {
        triggerDownloadFromBlob(cached, rec.filename);
        setNotice({ kind: 'ok', text: `Downloaded ${rec.filename} from local cache.` });
        return;
      }

      if (!rec.projectId) {
        setNotice({
          kind: 'error',
          text: `The file "${rec.filename}" was exported on another browser and has no linked project. Re-export it from its workspace tool.`,
        });
        return;
      }

      const project = await getProjectById(rec.projectId);
      if (!project) {
        setNotice({
          kind: 'error',
          text: `The source project for "${rec.filename}" is no longer available.`,
        });
        return;
      }

      const files = await listProjectFiles(project.id);
      const artifact = await generateExportArtifact(rec.format, {
        projectId: project.id,
        projectTitle: project.title,
        projectType: project.type,
        summary: project.summary,
        previewHtml: project.previewHtml,
        files: files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
      });

      if (artifact.byteSize === 0) {
        throw new Error('Regenerated file was empty.');
      }

      triggerDownloadFromBlob(artifact.blob, rec.filename || artifact.filename);
      await cacheExportBlob(rec.id, artifact.blob);
      setCachedIds((prev) => new Set(prev).add(rec.id));
      setNotice({
        kind: 'ok',
        text: `Regenerated and downloaded ${rec.filename} (${formatByteSize(artifact.byteSize)}).`,
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to download this file.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (rec: ExportHistoryRecord) => {
    if (!user) return;
    setBusyId(rec.id);
    setNotice(null);
    try {
      await Promise.all([deleteExportRecord(user.uid, rec.id), deleteCachedExportBlob(rec.id)]);
      setRecords((prev) => prev.filter((item) => item.id !== rec.id));
      setCachedIds((prev) => {
        const next = new Set(prev);
        next.delete(rec.id);
        return next;
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete export record.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAll = async () => {
    if (!user) return;
    setClearing(true);
    setNotice(null);
    try {
      await Promise.all([clearUserExports(user.uid), clearCachedExportBlobs()]);
      setRecords([]);
      setCachedIds(new Set());
      setConfirmClear(false);
      setNotice({ kind: 'ok', text: 'Cleared export history and local file cache.' });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to clear export history.',
      });
    } finally {
      setClearing(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center">
        <Download className="w-10 h-10 text-[#CBD5E1] mx-auto mb-3" />
        <h2 className="text-[20px] font-semibold text-[#0B1220]">Sign in to view Download Center</h2>
        <p className="text-[13.5px] text-[#64748B] mt-1.5">
          Your exported files, sizes, dates, and re-download records are kept privately in your account.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="mt-5 px-5 py-2.5 rounded-lg bg-[#2563EB] text-white text-[13px] font-medium hover:bg-[#1D4ED8] cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[#0B1220]">
            Download Center
          </h1>
          <p className="text-[13.5px] text-[#64748B] mt-1">
            Re-download exported ZIP archives, documents, slide decks, code files, and images across all your projects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadExports()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[12.5px] font-medium text-[#0B1220] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {records.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[12.5px] font-medium text-red-600 hover:bg-red-50 hover:border-red-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          )}

          {confirmClear && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-[12px]">
              <span className="text-red-700 font-medium">Clear history & cache?</span>
              <button
                type="button"
                onClick={() => void handleClearAll()}
                disabled={clearing}
                className="px-2.5 py-1 rounded bg-red-600 text-white font-medium hover:bg-red-700 cursor-pointer"
              >
                {clearing ? 'Clearing...' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2 py-1 rounded text-[#475569] hover:text-[#0B1220] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-xl border border-[#E2E8F2] bg-white">
          <p className="text-[11.5px] font-medium text-[#64748B]">Exported Files</p>
          <p className="mt-1 text-[24px] font-semibold text-[#0B1220] tabular-nums">{records.length}</p>
        </div>
        <div className="p-4 rounded-xl border border-[#E2E8F2] bg-white">
          <p className="text-[11.5px] font-medium text-[#64748B]">Total Export Size</p>
          <p className="mt-1 text-[24px] font-semibold text-[#0B1220] tabular-nums">
            {formatByteSize(totalBytes)}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-[#E2E8F2] bg-white">
          <p className="text-[11.5px] font-medium text-[#64748B]">Cached in This Browser</p>
          <p className="mt-1 text-[24px] font-semibold text-[#2563EB] tabular-nums">
            {localReadyCount} / {records.length}
          </p>
        </div>
      </div>

      {notice && (
        <div
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-[13px] ${
            notice.kind === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
          }`}
        >
          {notice.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Search & Format Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full lg:max-w-sm">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by file name, project, or format..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[13px] text-[#0B1220] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#0B1220] text-white'
                  : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0] hover:text-[#0B1220]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table / Empty State */}
      <div className="rounded-xl border border-[#E2E8F2] bg-white overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-2 text-[13px] text-[#64748B]">
            <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
            <span>Loading download history...</span>
          </div>
        ) : !user.emailVerified ? (
          <div className="py-14 px-6 text-center">
            <AlertCircle className="w-8 h-8 text-amber-600 mx-auto mb-2.5" />
            <p className="text-[14px] font-semibold text-[#0B1220]">Verify your email to sync downloads</p>
            <p className="text-[13px] text-[#64748B] mt-1">
              Cloud export history requires a verified email address.
            </p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <Download className="w-9 h-9 text-[#CBD5E1] mx-auto mb-3" />
            <p className="text-[15px] font-semibold text-[#0B1220]">
              {records.length === 0 ? 'No exports yet' : 'No matching exports'}
            </p>
            <p className="text-[13px] text-[#64748B] mt-1 max-w-md mx-auto">
              {records.length === 0
                ? 'Use the Export menu inside any project, editor, or studio to generate ZIP, PDF, DOCX, PPTX, code, or image downloads.'
                : 'Try adjusting your search query or format filter.'}
            </p>
            {records.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="mt-4 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-[13px] font-medium hover:bg-[#1D4ED8] cursor-pointer"
              >
                Open Projects
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F2] bg-[#F8FAFC] text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  <th className="py-3 px-4">File</th>
                  <th className="py-3 px-3">Project</th>
                  <th className="py-3 px-3">Format</th>
                  <th className="py-3 px-3 text-right">Size</th>
                  <th className="py-3 px-3">Exported</th>
                  <th className="py-3 px-3">Availability</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F8] text-[13px]">
                {filteredRecords.map((rec) => {
                  const isCached = cachedIds.has(rec.id);
                  const canRegenerate = Boolean(rec.projectId);
                  const isBusy = busyId === rec.id;

                  return (
                    <tr key={rec.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center shrink-0">
                            {renderFormatIcon(rec.format)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#0B1220] truncate max-w-[240px]">
                              {rec.filename}
                            </p>
                            {rec.note && (
                              <p className="text-[11px] text-[#64748B] truncate max-w-[240px]">
                                {rec.note}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">
                        <span className="block truncate max-w-[160px]">{rec.projectTitle}</span>
                        <span className="text-[11px] text-[#94A3B8] uppercase">{rec.projectType}</span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] font-medium text-[#0B1220] uppercase">
                        {rec.format}
                      </td>
                      <td className="py-3 px-3 text-right text-[#334155] tabular-nums whitespace-nowrap">
                        {formatByteSize(rec.byteSize)}
                      </td>
                      <td className="py-3 px-3 text-[#64748B] tabular-nums whitespace-nowrap text-[12px]">
                        {new Date(rec.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-[12px] whitespace-nowrap">
                        {isCached ? (
                          <span className="inline-flex items-center gap-1 text-[#1D4ED8] font-medium">
                            <HardDrive className="w-3.5 h-3.5" />
                            Ready locally
                          </span>
                        ) : canRegenerate ? (
                          <span className="text-[#475569]">Regenerate from project</span>
                        ) : (
                          <span className="text-[#94A3B8]">Re-export in tool</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleRedownload(rec)}
                            disabled={isBusy || (!isCached && !canRegenerate)}
                            title={
                              isCached
                                ? 'Download instantly from browser cache'
                                : canRegenerate
                                  ? 'Regenerate fresh file from saved project'
                                  : 'File was cached on another browser'
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#0B1220] hover:bg-[#EFF6FF] hover:border-[#93C5FD] hover:text-[#1D4ED8] disabled:opacity-45 cursor-pointer transition-colors"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                            ) : (
                              <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                            )}
                            <span>Download</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(rec)}
                            disabled={isBusy}
                            aria-label={`Delete ${rec.filename}`}
                            className="p-1.5 rounded-md text-[#64748B] hover:text-red-600 hover:bg-red-50 disabled:opacity-45 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[12px] text-[#64748B]">
        Exported file binaries are cached privately in your browser for instant re-download without bloating cloud storage. Metadata syncs across devices so linked projects can be freshly regenerated anytime.
      </p>
    </div>
  );
}
