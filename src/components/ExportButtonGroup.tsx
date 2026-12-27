import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Code2,
  Download,
  FileImage,
  FileJson,
  FileText,
  FolderArchive,
  Loader2,
  Presentation,
  X,
} from 'lucide-react';
import type { ExportFileEntry } from '../lib/exportService';
import { executeUniversalExport } from '../lib/universalExport';
import type { ExportFormat, ExportProgressState, PresentationDeck } from '../types/platform';

interface ExportButtonGroupProps {
  projectId?: string;
  projectTitle: string;
  projectType?: string;
  summary?: string;
  previewHtml?: string;
  svgMarkup?: string;
  deck?: PresentationDeck;
  files: ExportFileEntry[];
  loadFiles?: () => Promise<ExportFileEntry[]>;
  compact?: boolean;
  onStatusChange?: (state: ExportProgressState) => void;
  onOpenDownloads?: () => void;
}

interface ExportOption {
  format: ExportFormat;
  label: string;
  hint: string;
}

const EXPORT_GROUPS: Array<{ title: string; items: ExportOption[] }> = [
  {
    title: 'Archive & Code',
    items: [
      { format: 'zip', label: 'ZIP Archive', hint: 'All files + folders' },
      { format: 'html', label: 'HTML', hint: 'Standalone page' },
      { format: 'css', label: 'CSS', hint: 'Stylesheets' },
      { format: 'js', label: 'JavaScript', hint: 'Script bundle' },
      { format: 'react', label: 'React (.jsx)', hint: 'Component file' },
      { format: 'json', label: 'JSON', hint: 'Project bundle' },
    ],
  },
  {
    title: 'Documents & Slides',
    items: [
      { format: 'pdf', label: 'PDF Report', hint: 'Formatted document' },
      { format: 'docx', label: 'Word (.docx)', hint: 'Editable doc' },
      { format: 'pptx', label: 'PowerPoint (.pptx)', hint: 'Slide deck' },
      { format: 'txt', label: 'Plain Text', hint: 'Readable summary' },
    ],
  },
  {
    title: 'Images & Vector',
    items: [
      { format: 'png', label: 'PNG Image', hint: '1200×630 raster' },
      { format: 'jpg', label: 'JPG Image', hint: 'Compressed photo' },
      { format: 'svg', label: 'SVG Vector', hint: 'Scalable graphic' },
    ],
  },
];

function formatIcon(format: ExportFormat) {
  switch (format) {
    case 'zip':
      return <FolderArchive className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />;
    case 'pptx':
      return <Presentation className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />;
    case 'json':
      return <FileJson className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />;
    case 'png':
    case 'jpg':
    case 'svg':
      return <FileImage className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />;
    case 'html':
    case 'css':
    case 'js':
    case 'react':
      return <Code2 className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />;
    default:
      return <FileText className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />;
  }
}

export function ExportButtonGroup({
  projectId,
  projectTitle,
  projectType,
  summary,
  previewHtml,
  svgMarkup,
  deck,
  files,
  loadFiles,
  compact = false,
  onStatusChange,
  onOpenDownloads,
}: ExportButtonGroupProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [status, setStatus] = useState<ExportProgressState>({
    phase: 'idle',
    percent: 0,
    message: '',
  });
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const update = (next: ExportProgressState) => {
    setStatus(next);
    onStatusChange?.(next);
  };

  const resolveFiles = async (): Promise<ExportFileEntry[]> => {
    if (loadFiles) {
      update({ phase: 'preparing', percent: 8, message: 'Loading project files...' });
      const loaded = await loadFiles();
      if (loaded.length > 0) return loaded;
    }
    if (files.length > 0) return files;
    if (previewHtml) {
      return [{ path: 'index.html', language: 'html', content: previewHtml }];
    }
    return [];
  };

  const runExport = async (format: ExportFormat) => {
    if (status.phase === 'preparing' || status.phase === 'compressing') return;
    setMenuOpen(false);
    try {
      const targetFiles = await resolveFiles();
      await executeUniversalExport(
        format,
        {
          projectId,
          projectTitle,
          projectType,
          summary,
          previewHtml,
          svgMarkup,
          deck,
          files: targetFiles,
        },
        update
      );
    } catch (err) {
      update({
        phase: 'error',
        percent: 0,
        message: err instanceof Error ? err.message : `${format.toUpperCase()} export failed.`,
        format,
      });
    }
  };

  const busy = status.phase === 'preparing' || status.phase === 'compressing';
  const handleDownloadsClick = () => {
    setMenuOpen(false);
    if (onOpenDownloads) {
      onOpenDownloads();
    } else {
      window.location.hash = '#/downloads';
    }
  };

  return (
    <div ref={rootRef} className="relative inline-flex flex-col items-end gap-1">
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void runExport('zip')}
          disabled={busy}
          title="Quick export all files and folders as ZIP"
          className={`inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white font-medium text-[#0B1220] hover:bg-[#EEF2F8] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap ${
            compact ? 'px-2.5 py-1.5 text-[11.5px]' : 'px-3 py-1.5 text-[12px]'
          }`}
        >
          {busy && status.format === 'zip' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
          ) : (
            <FolderArchive className="w-3.5 h-3.5 text-[#2563EB]" />
          )}
          <span>ZIP</span>
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          disabled={busy}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className={`inline-flex items-center gap-1.5 rounded-md border border-[#2563EB] bg-[#2563EB] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap ${
            compact ? 'px-2.5 py-1.5 text-[11.5px]' : 'px-3 py-1.5 text-[12px]'
          }`}
        >
          {busy && status.format !== 'zip' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>Export</span>
          <ChevronDown className="w-3.5 h-3.5 opacity-90" />
        </button>
      </div>

      {menuOpen && (
        <div
          role="menu"
          aria-label="Choose export format"
          className="absolute right-0 top-full mt-1.5 z-40 w-[300px] sm:w-[320px] rounded-xl border border-[#CBD5E1] bg-white shadow-xl overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-[#E2E8F2] bg-[#F8FAFC]">
            <p className="text-[12px] font-semibold text-[#0B1220] truncate">
              Export {projectTitle}
            </p>
            <p className="text-[11px] text-[#64748B]">
              Real file downloads · logged in Download Center
            </p>
          </div>

          <div className="max-h-[340px] overflow-y-auto p-2 space-y-2.5">
            {EXPORT_GROUPS.map((group) => (
              <div key={group.title}>
                <p className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#64748B]">
                  {group.title}
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {group.items.map((opt) => (
                    <button
                      key={opt.format}
                      type="button"
                      role="menuitem"
                      onClick={() => void runExport(opt.format)}
                      className="flex items-start gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                    >
                      <span className="mt-0.5">{formatIcon(opt.format)}</span>
                      <span className="min-w-0">
                        <span className="block text-[12px] font-medium text-[#0B1220] leading-tight">
                          {opt.label}
                        </span>
                        <span className="block text-[10.5px] text-[#64748B] truncate">
                          {opt.hint}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-[#E2E8F2] px-3 py-2 bg-[#F8FAFC] flex items-center justify-between">
            <span className="text-[10.5px] text-[#64748B]">PDF is documentation, not a runnable app</span>
            <button
              type="button"
              onClick={handleDownloadsClick}
              className="text-[11.5px] font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer whitespace-nowrap"
            >
              Downloads
            </button>
          </div>
        </div>
      )}

      {!onStatusChange && status.phase !== 'idle' && (
        <div
          role="status"
          aria-live="polite"
          className={`max-w-[320px] flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] border ${
            status.phase === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : status.phase === 'done'
                ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                : 'bg-[#F6F8FC] border-[#E2E8F2] text-[#475569]'
          }`}
        >
          {busy && <Download className="w-3 h-3 shrink-0 text-[#2563EB]" />}
          {status.phase === 'done' && <CheckCircle2 className="w-3 h-3 shrink-0 text-[#2563EB]" />}
          {status.phase === 'error' && <AlertCircle className="w-3 h-3 shrink-0 text-red-600" />}
          <span className="truncate">
            {busy ? `${status.percent}% · ${status.message}` : status.message}
          </span>
          {status.phase === 'done' && (
            <button
              type="button"
              onClick={handleDownloadsClick}
              className="text-[10.5px] underline font-medium cursor-pointer shrink-0"
            >
              Open
            </button>
          )}
          {!busy && (
            <button
              type="button"
              onClick={() => update({ phase: 'idle', percent: 0, message: '' })}
              aria-label="Dismiss export status"
              className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
