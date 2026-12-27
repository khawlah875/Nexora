import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bug,
  Check,
  CheckCircle2,
  Code2,
  Download,
  FileCode2,
  FolderOpen,
  Info,
  Loader2,
  RotateCcw,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { ProUpgradePrompt } from '../components/ProUpgradePrompt';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { exportGuardianReportAsPdf, exportProjectZip } from '../lib/exportService';
import { listProjectFiles, listUserProjects, saveProjectFile } from '../lib/firestoreService';
import { analyzeProjectGuardian } from '../lib/platformApi';
import type {
  ExportProgressState,
  GuardianAnalysisResult,
  GuardianCategory,
  GuardianFinding,
  GuardianSeverity,
  NexoraProject,
  ProjectFile,
} from '../types/platform';

interface ProjectGuardianPageProps {
  initialProject?: NexoraProject | null;
  initialFiles?: ProjectFile[];
  onOpenInCoder?: (project: NexoraProject, files: ProjectFile[]) => void;
}

const MAX_UPLOAD_BYTES = 120_000;
const ALLOWED_CODE_EXT = /\.(html|htm|css|scss|js|jsx|ts|tsx|mjs|cjs|json|md|txt|py|sql|yaml|yml|xml|sh)$/i;

function severityBadge(sev: GuardianSeverity) {
  switch (sev) {
    case 'critical':
      return { label: 'Critical', cls: 'bg-red-50 text-red-700 border-red-200' };
    case 'high':
      return { label: 'High', cls: 'bg-orange-50 text-orange-800 border-orange-200' };
    case 'medium':
      return { label: 'Medium', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'low':
      return { label: 'Low', cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' };
    default:
      return { label: 'Info', cls: 'bg-[#F6F8FC] text-[#475569] border-[#CBD5E1]' };
  }
}

function categoryIcon(cat: GuardianCategory) {
  if (cat === 'security') return ShieldAlert;
  if (cat === 'bug') return Bug;
  if (cat === 'accessibility') return ShieldCheck;
  return Code2;
}

export function ProjectGuardianPage({
  initialProject,
  initialFiles,
  onOpenInCoder,
}: ProjectGuardianPageProps) {
  const { user, isVerified } = useAuth();
  const { canAccessFeature } = usePlatform();
  const [savedProjects, setSavedProjects] = useState<NexoraProject[]>([]);
  const [activeProject, setActiveProject] = useState<NexoraProject | null>(initialProject ?? null);
  const [projectTitle, setProjectTitle] = useState(initialProject?.title ?? 'Custom Code Audit');
  const [workingFiles, setWorkingFiles] = useState<ProjectFile[]>(initialFiles ?? []);
  const [pasteFileName, setPasteFileName] = useState('app.js');
  const [pasteContent, setPasteContent] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [loadingProject, setLoadingProject] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<GuardianAnalysisResult | null>(null);
  const [appliedFixIds, setAppliedFixIds] = useState<Set<string>>(new Set());
  const [severityFilter, setSeverityFilter] = useState<'all' | GuardianSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | GuardianCategory>('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [exportStatus, setExportStatus] = useState<ExportProgressState>({
    phase: 'idle',
    percent: 0,
    message: '',
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user || !isVerified) {
      setSavedProjects([]);
      return;
    }
    void listUserProjects(user.uid)
      .then(setSavedProjects)
      .catch(() => setSavedProjects([]));
  }, [user, isVerified]);

  const handleLoadSavedProject = async (proj: NexoraProject) => {
    setError('');
    setNotice('');
    setLoadingProject(true);
    try {
      const files = await listProjectFiles(proj.id);
      const effectiveFiles: ProjectFile[] =
        files.length > 0
          ? files
          : proj.previewHtml
            ? [
                {
                  id: `preview-${proj.id}`,
                  ownerId: proj.ownerId,
                  projectId: proj.id,
                  path: 'index.html',
                  language: 'html',
                  content: proj.previewHtml,
                },
              ]
            : [];
      setActiveProject(proj);
      setProjectTitle(proj.title);
      setWorkingFiles(effectiveFiles);
      setResult(null);
      setAppliedFixIds(new Set());
      setNotice(`Loaded ${effectiveFiles.length} file${effectiveFiles.length === 1 ? '' : 's'} from "${proj.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load project files.');
    } finally {
      setLoadingProject(false);
    }
  };

  const handleUploadFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    setError('');
    const loaded: ProjectFile[] = [];
    for (const file of Array.from(fileList).slice(0, 25)) {
      if (!ALLOWED_CODE_EXT.test(file.name)) continue;
      if (file.size > MAX_UPLOAD_BYTES) continue;
      const content = await file.text();
      const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      loaded.push({
        id: `up-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        ownerId: user?.uid ?? 'guest',
        projectId: 'local-upload',
        path: relative.replace(/^\/+/, ''),
        language: file.name.split('.').pop()?.toLowerCase() || 'text',
        content,
      });
    }
    event.target.value = '';

    if (loaded.length === 0) {
      setError('No supported text/code files under 120 KB were found.');
      return;
    }

    setActiveProject(null);
    setProjectTitle(loaded.length === 1 ? loaded[0].path : 'Uploaded Project');
    setWorkingFiles(loaded);
    setResult(null);
    setAppliedFixIds(new Set());
    setNotice(`Loaded ${loaded.length} file${loaded.length === 1 ? '' : 's'} ready for Guardian scan.`);
  };

  const handleAddPastedFile = () => {
    const name = pasteFileName.trim().replace(/^\/+/, '');
    if (!name || !pasteContent.trim()) {
      setError('Provide both a filename and code content to add.');
      return;
    }
    const newFile: ProjectFile = {
      id: `paste-${Date.now().toString(36)}`,
      ownerId: user?.uid ?? 'guest',
      projectId: activeProject?.id ?? 'local-paste',
      path: name,
      language: name.split('.').pop()?.toLowerCase() || 'javascript',
      content: pasteContent,
    };
    setWorkingFiles((prev) => [...prev.filter((f) => f.path !== name), newFile]);
    setPasteContent('');
    setShowPasteBox(false);
    setError('');
    setNotice(`Added ${name} to analysis queue.`);
  };

  const handleAnalyze = async () => {
    if (workingFiles.length === 0 || analyzing) return;
    setError('');
    setNotice('');
    setAnalyzing(true);
    setAppliedFixIds(new Set());
    try {
      const idToken = user ? await user.getIdToken().catch(() => undefined) : undefined;
      const analysis = await analyzeProjectGuardian(
        {
          projectTitle,
          files: workingFiles.map((f) => ({
            path: f.path,
            language: f.language,
            content: f.content,
          })),
        },
        idToken
      );
      setResult(analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze project right now.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleApplyFix = (finding: GuardianFinding) => {
    const fix = finding.suggestedFix;
    if (!fix || appliedFixIds.has(finding.id)) return;

    let matched = false;
    setWorkingFiles((prev) =>
      prev.map((file) => {
        if (file.path !== fix.filePath) return file;
        if (!file.content.includes(fix.originalSnippet)) return file;
        matched = true;
        return {
          ...file,
          content: file.content.replace(fix.originalSnippet, fix.replacementSnippet),
        };
      })
    );

    if (matched) {
      setAppliedFixIds((prev) => new Set(prev).add(finding.id));
      setNotice(`Applied suggested fix in ${fix.filePath}. Review and save or export when ready.`);
      setError('');
    } else {
      setError(`Could not locate exact snippet in ${fix.filePath} (it may have already been edited).`);
    }
  };

  const handleRevertFix = (finding: GuardianFinding) => {
    const fix = finding.suggestedFix;
    if (!fix || !appliedFixIds.has(finding.id)) return;

    setWorkingFiles((prev) =>
      prev.map((file) => {
        if (file.path !== fix.filePath) return file;
        if (!file.content.includes(fix.replacementSnippet)) return file;
        return {
          ...file,
          content: file.content.replace(fix.replacementSnippet, fix.originalSnippet),
        };
      })
    );

    setAppliedFixIds((prev) => {
      const next = new Set(prev);
      next.delete(finding.id);
      return next;
    });
    setNotice(`Reverted change in ${fix.filePath}.`);
  };

  const handleSaveToCloud = async () => {
    if (!activeProject || !user || !isVerified || activeProject.id === 'unsaved-local' || activeProject.id === 'local') {
      setError('Save is available when reviewing a saved cloud project with a verified account.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await Promise.all(
        workingFiles.map((file) =>
          saveProjectFile(activeProject.id, file.id, {
            path: file.path,
            language: file.language,
            content: file.content,
          })
        )
      );
      setNotice('Saved updated project files to Firestore.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save updated files.');
    } finally {
      setSaving(false);
    }
  };

  const filteredFindings = useMemo(() => {
    return (result?.findings ?? []).filter((item) => {
      if (severityFilter !== 'all' && item.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, result, severityFilter]);

  const canSaveCloud = Boolean(
    activeProject && user && isVerified && activeProject.id !== 'unsaved-local' && activeProject.id !== 'local'
  );

  return (
    <div className="max-w-[1220px] mx-auto px-5 sm:px-8 py-8 space-y-6 animate-nexora-in">
      {!canAccessFeature('project_guardian') && (
        <ProUpgradePrompt
          compact
          featureName="AI Project Guardian"
          description="Upgrade to NEXORA Pro to run deep static and AI reviews for bugs, accessibility, code quality, and security risks."
        />
      )}
      {/* Honest Disclaimer Banner */}
      <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[12.5px] text-[#1E3A8A] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
        <span>
          <strong>Review Scope:</strong> AI Project Guardian combines deterministic static checks and AI review to
          surface potential bugs, accessibility gaps, code quality issues, and security risks. It{' '}
          <strong>never guarantees</strong> that a project is completely secure or bug-free—always review
          suggested fixes before applying and test your project after changes.
        </span>
      </div>

      {/* Source Selection Panel */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-semibold text-[#0B1220]">
              Select a Project to Analyze
            </h2>
            <p className="text-[12.5px] text-[#64748B]">
              Choose a saved project, upload local files, or paste code directly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".html,.htm,.css,.scss,.js,.jsx,.ts,.tsx,.mjs,.cjs,.json,.md,.txt,.py,.sql,.yaml,.yml,.xml,.sh"
              onChange={(e) => void handleUploadFiles(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12.5px] font-medium text-[#0B1220] cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#2563EB]" />
              <span>Upload Files</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12.5px] font-medium text-[#0B1220] cursor-pointer"
            >
              <FileCode2 className="w-4 h-4 text-[#2563EB]" />
              <span>Paste Code</span>
            </button>

            <button
              type="button"
              onClick={() => void handleAnalyze()}
              disabled={analyzing || workingFiles.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-[13px] font-semibold cursor-pointer"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  <span>Run Guardian Scan</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Saved projects strip */}
        {savedProjects.length > 0 && (
          <div className="pt-2 border-t border-[#EEF2F8]">
            <div className="text-[11.5px] font-medium text-[#64748B] mb-2">
              Saved Projects:
            </div>
            <div className="flex flex-wrap gap-2">
              {savedProjects.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  disabled={loadingProject}
                  onClick={() => void handleLoadSavedProject(proj)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-medium cursor-pointer ${
                    activeProject?.id === proj.id
                      ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                      : 'bg-[#F6F8FC] border-[#E2E8F2] text-[#334155] hover:border-[#BFDBFE]'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{proj.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Inline Paste Code drawer */}
        {showPasteBox && (
          <div className="p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={pasteFileName}
                onChange={(e) => setPasteFileName(e.target.value)}
                placeholder="src/app.js"
                className="h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] font-mono text-[12.5px] text-[#0B1220] w-[220px]"
              />
              <button
                type="button"
                onClick={handleAddPastedFile}
                className="h-9 px-3.5 rounded-lg bg-[#2563EB] text-white text-[12.5px] font-medium cursor-pointer"
              >
                Add File
              </button>
            </div>
            <textarea
              rows={6}
              value={pasteContent}
              onChange={(e) => setPasteContent(e.target.value)}
              placeholder="Paste HTML, JavaScript, TypeScript, CSS, or config code here..."
              className="w-full p-3 rounded-lg bg-white border border-[#CBD5E1] font-mono text-[12.5px] text-[#0B1220]"
            />
          </div>
        )}

        {/* Loaded Files Chip Bar */}
        {workingFiles.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EEF2F8]">
            <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
              <span className="font-semibold text-[#0B1220] mr-1">{projectTitle}:</span>
              {workingFiles.slice(0, 8).map((f) => (
                <span
                  key={f.id}
                  className="px-2 py-0.5 rounded bg-[#F6F8FC] border border-[#E2E8F2] font-mono text-[11px] text-[#334155]"
                >
                  {f.path}
                </span>
              ))}
              {workingFiles.length > 8 && (
                <span className="text-[#64748B] text-[11px]">+{workingFiles.length - 8} more</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {appliedFixIds.size > 0 && (
                <span className="text-[11.5px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  {appliedFixIds.size} fix{appliedFixIds.size === 1 ? '' : 'es'} applied
                </span>
              )}
              {canSaveCloud && appliedFixIds.size > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveToCloud()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#2563EB] text-white text-[12px] font-medium cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              )}
              {onOpenInCoder && workingFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenInCoder(
                      activeProject ?? {
                        id: 'unsaved-local',
                        ownerId: user?.uid ?? 'guest',
                        title: projectTitle,
                        type: 'code',
                        summary: 'Opened from Project Guardian',
                        status: 'draft',
                      },
                      workingFiles
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium text-[#0B1220] cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Open in Coder</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  void exportProjectZip(
                    projectTitle,
                    workingFiles.map((f) => ({ path: f.path, content: f.content })),
                    setExportStatus
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium text-[#0B1220] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Export ZIP</span>
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[12.5px] text-[#1D4ED8] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {exportStatus.phase !== 'idle' && (
          <div
            className={`p-2.5 rounded-lg text-[12px] border ${
              exportStatus.phase === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-[#F6F8FC] border-[#E2E8F2] text-[#334155]'
            }`}
          >
            {exportStatus.message}
          </div>
        )}
      </div>

      {/* Results View */}
      {!result ? (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto mb-4">
            <Shield className="w-6 h-6" />
          </div>
          <h3 className="font-display text-[20px] font-semibold text-[#0B1220]">
            {workingFiles.length === 0 ? 'Load project files to begin' : 'Ready to run Guardian analysis'}
          </h3>
          <p className="mt-2 text-[14px] text-[#64748B] max-w-[460px] mx-auto">
            {workingFiles.length === 0
              ? 'Select one of your saved NEXORA projects, upload files from your computer, or paste a snippet to inspect for bugs, security risks, accessibility gaps, and quality improvements.'
              : `${workingFiles.length} file${workingFiles.length === 1 ? '' : 's'} queued. Click "Run Guardian Scan" to inspect your code and review suggested fixes before applying them.`}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary + Severity Counts */}
          <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-[19px] font-bold text-[#0B1220]">
                  Analysis Report: {result.projectTitle}
                </h3>
                <p className="text-[12.5px] text-[#64748B] mt-0.5">
                  {result.filesScanned} file{result.filesScanned === 1 ? '' : 's'} ·{' '}
                  {result.totalLines.toLocaleString()} lines
                  {result.aiAvailable && result.modelUsed ? ` · Static + AI (${result.modelUsed})` : ' · Static checks'}
                </p>
                <p className="mt-2.5 text-[14px] text-[#334155] leading-relaxed">{result.summary}</p>
              </div>

              <button
                type="button"
                onClick={() => void exportGuardianReportAsPdf(projectTitle, result, setExportStatus)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12.5px] font-medium text-[#0B1220] cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4 text-[#2563EB]" />
                <span>Download PDF Report</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(
                [
                  ['critical', 'Critical', 'text-red-700 bg-red-50 border-red-200'],
                  ['high', 'High', 'text-orange-700 bg-orange-50 border-orange-200'],
                  ['medium', 'Medium', 'text-amber-700 bg-amber-50 border-amber-200'],
                  ['low', 'Low', 'text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE]'],
                  ['info', 'Info', 'text-[#475569] bg-[#F6F8FC] border-[#E2E8F2]'],
                ] as const
              ).map(([key, label, cls]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSeverityFilter(severityFilter === key ? 'all' : key)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${cls} ${
                    severityFilter === key ? 'ring-2 ring-[#2563EB]' : ''
                  }`}
                >
                  <div className="font-display text-[22px] font-bold tabular-nums leading-none">
                    {result.countsBySeverity[key]}
                  </div>
                  <div className="text-[11.5px] font-medium mt-1">{label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Findings List */}
          <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F2] flex flex-wrap items-center justify-between gap-3">
              <h4 className="font-display text-[16px] font-semibold text-[#0B1220]">
                Findings ({filteredFindings.length})
              </h4>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as 'all' | GuardianSeverity)}
                  aria-label="Filter by severity"
                  className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[12px]"
                >
                  <option value="all">All severities</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                  <option value="info">Info</option>
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'all' | GuardianCategory)}
                  aria-label="Filter by category"
                  className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[12px]"
                >
                  <option value="all">All categories</option>
                  <option value="security">Security</option>
                  <option value="bug">Bugs</option>
                  <option value="accessibility">Accessibility</option>
                  <option value="quality">Code Quality</option>
                </select>
              </div>
            </div>

            {filteredFindings.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <AlertTriangle className="w-6 h-6 text-[#64748B] mx-auto" />
                <p className="text-[14px] text-[#334155]">
                  {result.findings.length === 0
                    ? 'No automated issues matched the current rules. Remember to still perform manual review and testing.'
                    : 'No findings match your current filters.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#EEF2F8]">
                {filteredFindings.map((finding) => {
                  const sev = severityBadge(finding.severity);
                  const Icon = categoryIcon(finding.category);
                  const applied = appliedFixIds.has(finding.id);
                  return (
                    <li key={finding.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${sev.cls}`}>
                            {sev.label}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11.5px] uppercase font-medium text-[#475569]">
                            <Icon className="w-3.5 h-3.5 text-[#2563EB]" />
                            {finding.category}
                          </span>
                          <span className="text-[10.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#F6F8FC] border border-[#E2E8F2] text-[#64748B]">
                            {finding.source === 'static' ? 'Static check' : 'AI review'}
                          </span>
                          <span className="font-mono text-[11.5px] text-[#64748B]">
                            {finding.filePath}
                            {finding.line ? `:${finding.line}` : ''}
                          </span>
                        </div>

                        {applied && (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700">
                            <Check className="w-3.5 h-3.5" />
                            Applied
                          </span>
                        )}
                      </div>

                      <div>
                        <h5 className="font-display text-[15px] font-semibold text-[#0B1220]">
                          {finding.title}
                        </h5>
                        <p className="mt-1 text-[13px] text-[#475569] leading-relaxed">
                          {finding.explanation}
                        </p>
                        <p className="mt-2 text-[13px] text-[#1D4ED8]">
                          <strong>Suggested action:</strong> {finding.suggestion}
                        </p>
                      </div>

                      {finding.suggestedFix && (
                        <div className="rounded-xl border border-[#CBD5E1] overflow-hidden bg-[#F8FAFC]">
                          <div className="px-3.5 py-2 bg-[#EEF2F8] border-b border-[#CBD5E1] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                            <span className="font-medium text-[#0B1220]">
                              Proposed Fix · <span className="font-mono">{finding.suggestedFix.filePath}</span>
                            </span>
                            {applied ? (
                              <button
                                type="button"
                                onClick={() => handleRevertFix(finding)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#334155] font-medium cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Revert</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleApplyFix(finding)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Apply Fix</span>
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#CBD5E1] font-mono text-[11.5px]">
                            <div className="p-3 bg-red-50/50">
                              <div className="text-[10.5px] font-sans font-semibold text-red-700 uppercase mb-1">
                                Before
                              </div>
                              <pre className="whitespace-pre-wrap break-all text-red-900">
                                {finding.suggestedFix.originalSnippet}
                              </pre>
                            </div>
                            <div className="p-3 bg-emerald-50/50">
                              <div className="text-[10.5px] font-sans font-semibold text-emerald-700 uppercase mb-1">
                                After
                              </div>
                              <pre className="whitespace-pre-wrap break-all text-emerald-900">
                                {finding.suggestedFix.replacementSnippet}
                              </pre>
                            </div>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
