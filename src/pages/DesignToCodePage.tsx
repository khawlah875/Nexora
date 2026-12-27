import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Eye,
  FileCode2,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { ProUpgradePrompt } from '../components/ProUpgradePrompt';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { convertDesignToCode } from '../lib/platformApi';
import type {
  DesignCodeTarget,
  DesignToCodeResult,
  NexoraProject,
  ProjectFile,
} from '../types/platform';

interface DesignToCodePageProps {
  onOpenInCoder: (project: NexoraProject, files: ProjectFile[]) => void;
}

const IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const TEXT_EXTENSIONS = new Set(['.svg', '.html', '.htm', '.css', '.json', '.txt']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_BYTES = 180 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read the selected design file.'));
    reader.readAsText(file);
  });
}

function getFileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

function composeHtmlPreview(
  basePreview: string,
  files: Array<{ path: string; language: string; content: string }>,
  target: DesignCodeTarget
): string {
  if (target === 'html') {
    const htmlFile = files.find((f) => f.path.toLowerCase().endsWith('.html'));
    const cssFile = files.find((f) => f.path.toLowerCase().endsWith('.css'));
    const jsFile = files.find((f) => f.path.toLowerCase().endsWith('.js'));
    if (htmlFile) {
      let merged = htmlFile.content;
      if (cssFile && cssFile.content.trim()) {
        const styleTag = `<style>\n${cssFile.content}\n</style>`;
        if (/<\/head>/i.test(merged)) {
          merged = merged.replace(/<\/head>/i, `${styleTag}\n</head>`);
        } else {
          merged = `${styleTag}\n${merged}`;
        }
      }
      if (jsFile && jsFile.content.trim()) {
        const scriptTag = `<script>\n${jsFile.content.replace(/<\/script/gi, '<\\/script')}\n</script>`;
        if (/<\/body>/i.test(merged)) {
          merged = merged.replace(/<\/body>/i, `${scriptTag}\n</body>`);
        } else {
          merged = `${merged}\n${scriptTag}`;
        }
      }
      return merged;
    }
  }
  return basePreview;
}

export function DesignToCodePage({ onOpenInCoder }: DesignToCodePageProps) {
  const { user } = useAuth();
  const { canAccessFeature } = usePlatform();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [target, setTarget] = useState<DesignCodeTarget>('html');
  const [prompt, setPrompt] = useState('');
  const [uploadedName, setUploadedName] = useState('');
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<string | undefined>(undefined);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | undefined>(undefined);
  const [designTextContent, setDesignTextContent] = useState<string | undefined>(undefined);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [result, setResult] = useState<DesignToCodeResult | null>(null);
  const [editableFiles, setEditableFiles] = useState<
    Array<{ path: string; language: string; content: string }>
  >([]);
  const [activeFilePath, setActiveFilePath] = useState('');
  const [viewMode, setViewMode] = useState<'split' | 'preview' | 'code'>('split');
  const [copiedPath, setCopiedPath] = useState('');

  const activeFile = useMemo(
    () => editableFiles.find((f) => f.path === activeFilePath) ?? editableFiles[0] ?? null,
    [editableFiles, activeFilePath]
  );

  const livePreviewHtml = useMemo(() => {
    if (!result) return '';
    return composeHtmlPreview(result.previewHtml, editableFiles, result.target);
  }, [result, editableFiles]);

  const clearUpload = () => {
    setUploadedName('');
    setImageBase64(undefined);
    setImageMimeType(undefined);
    setImagePreviewUrl(undefined);
    setDesignTextContent(undefined);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');

    try {
      if (IMAGE_MIME_TYPES.has(file.type)) {
        if (file.size > MAX_IMAGE_BYTES) {
          throw new Error('Please choose an image smaller than 4 MB.');
        }
        const b64 = await readFileAsBase64(file);
        setUploadedName(file.name);
        setImageBase64(b64);
        setImageMimeType(file.type);
        setImagePreviewUrl(`data:${file.type};base64,${b64}`);
        setDesignTextContent(undefined);
        setNotice(`Attached design image: ${file.name}`);
        return;
      }

      const ext = getFileExtension(file.name);
      if (TEXT_EXTENSIONS.has(ext) || file.type.startsWith('text/')) {
        if (file.size > MAX_TEXT_BYTES) {
          throw new Error('Please choose a design source file smaller than 180 KB.');
        }
        const text = await readFileAsText(file);
        setUploadedName(file.name);
        setDesignTextContent(text);
        setImageBase64(undefined);
        setImageMimeType(undefined);
        setImagePreviewUrl(undefined);
        setNotice(`Attached design markup: ${file.name}`);
        return;
      }

      throw new Error('Supported formats: PNG, JPG, WebP, GIF, SVG, HTML, CSS, or JSON.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read that file.');
    }
  };

  const runConversion = async () => {
    setError('');
    setNotice('');
    if (!imageBase64 && !designTextContent && !prompt.trim()) {
      setError('Upload a design image/file or describe the layout you want to build.');
      return;
    }

    setLoading(true);
    try {
      const idToken = user ? await user.getIdToken().catch(() => undefined) : undefined;
      const response = await convertDesignToCode(
        {
          prompt: prompt.trim(),
          target,
          imageBase64,
          imageMimeType,
          designTextContent,
          fileName: uploadedName || undefined,
        },
        idToken
      );
      setResult(response);
      setEditableFiles(response.files);
      setActiveFilePath(response.files[0]?.path ?? '');
      setNotice(
        `Generated ${response.files.length} ${response.target === 'react' ? 'React + Tailwind' : 'HTML/CSS/JS'} file${response.files.length === 1 ? '' : 's'} using ${response.modelUsed}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Design conversion failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateFileContent = (content: string) => {
    if (!activeFile) return;
    setEditableFiles((prev) =>
      prev.map((f) => (f.path === activeFile.path ? { ...f, content } : f))
    );
  };

  const handleCopyCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => setCopiedPath(''), 1800);
    } catch {
      setError('Clipboard permission denied.');
    }
  };

  const handleOpenInCoder = () => {
    if (!result) return;
    const projectId = `design-${Date.now()}`;
    const project: NexoraProject = {
      id: projectId,
      ownerId: 'local',
      title: result.title || 'Design-to-Code Build',
      type: result.target === 'react' ? 'code' : 'web',
      summary: result.analysis.layoutSummary,
      previewHtml: livePreviewHtml,
      status: 'draft',
    };
    const projectFiles: ProjectFile[] = editableFiles.map((f, idx) => ({
      id: `${projectId}-f-${idx}`,
      ownerId: 'local',
      projectId,
      path: f.path,
      language: f.language,
      content: f.content,
    }));
    onOpenInCoder(project, projectFiles);
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-nexora-in">
      {!canAccessFeature('design_to_code') && (
        <ProUpgradePrompt
          compact
          featureName="Design-to-Code AI"
          description="Upgrade to NEXORA Pro to convert screenshots, SVGs, and layout specs into responsive HTML/CSS/JS or React code."
        />
      )}
      {/* Top Action & Input Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <Wand2 className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="font-display text-[17px] font-semibold text-[#0B1220]">
                  Convert Design to Code
                </h2>
                <p className="text-[12.5px] text-[#64748B]">
                  Upload screenshots, SVGs, or layout specs to generate responsive code
                </p>
              </div>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
              {(['html', 'react'] as DesignCodeTarget[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTarget(mode)}
                  className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                    target === mode
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0B1220]'
                  }`}
                >
                  {mode === 'html' ? 'HTML / CSS / JS' : 'React + Tailwind'}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder="Optional instructions: e.g. Match a clean SaaS pricing layout, use sticky navigation, make the hero cards stack cleanly on mobile..."
            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[13.5px] text-[#0B1220] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,.svg,.html,.htm,.css,.json,.txt"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[13px] font-medium text-[#0B1220] cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#2563EB]" />
                <span>{uploadedName ? 'Replace File' : 'Upload Design'}</span>
              </button>

              {uploadedName && (
                <button
                  type="button"
                  onClick={clearUpload}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] text-[12px] text-[#475569] hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="max-w-[160px] truncate">{uploadedName}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void runConversion()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : result ? (
                <RefreshCw className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{loading ? 'Analyzing...' : result ? 'Regenerate Code' : 'Generate Code'}</span>
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {notice && !error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-[12.5px] text-[#1D4ED8]">
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}
        </div>

        {/* Upload Preview Box */}
        <div className="lg:col-span-5 bg-[#F6F8FC] border border-[#E2E8F2] rounded-xl p-4 flex flex-col justify-center min-h-[200px]">
          {imagePreviewUrl ? (
            <div className="space-y-2">
              <div className="text-[11.5px] font-medium text-[#475569] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Reference Design Preview</span>
              </div>
              <img
                src={imagePreviewUrl}
                alt="Uploaded design reference"
                className="w-full max-h-[200px] object-contain rounded-lg border border-[#E2E8F2] bg-white"
              />
            </div>
          ) : designTextContent ? (
            <div className="space-y-2">
              <div className="text-[11.5px] font-medium text-[#475569] flex items-center gap-1.5">
                <FileCode2 className="w-3.5 h-3.5 text-[#2563EB]" />
                <span className="truncate">{uploadedName}</span>
              </div>
              <pre className="max-h-[190px] overflow-auto rounded-lg border border-[#E2E8F2] bg-white p-3 text-[11.5px] font-mono text-[#334155] whitespace-pre-wrap break-all">
                {designTextContent.slice(0, 1200)}
                {designTextContent.length > 1200 ? '\n...' : ''}
              </pre>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-full min-h-[180px] border border-dashed border-[#CBD5E1] rounded-lg bg-white hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 transition-colors flex flex-col items-center justify-center gap-2 p-6 text-center cursor-pointer"
            >
              <Upload className="w-6 h-6 text-[#2563EB]" />
              <div className="text-[13.5px] font-medium text-[#0B1220]">
                Drop or select a design file
              </div>
              <p className="text-[12px] text-[#64748B] max-w-[260px]">
                Supports PNG, JPG, WebP, GIF (max 4 MB) or SVG, HTML, CSS, JSON markup.
              </p>
            </button>
          )}
        </div>
      </div>

      {/* Results Area */}
      {!result && !loading && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-10 text-center space-y-2">
          <Wand2 className="w-8 h-8 text-[#2563EB] mx-auto opacity-80" />
          <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
            Ready to translate your design
          </h3>
          <p className="text-[13.5px] text-[#64748B] max-w-[520px] mx-auto">
            Upload a UI screenshot or wireframe, choose HTML/CSS/JS or React + Tailwind, and get
            layout analysis, editable source files, and an interactive live preview.
          </p>
        </div>
      )}

      {loading && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-12 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#2563EB] mx-auto" />
          <div className="font-display text-[16px] font-semibold text-[#0B1220]">
            Analyzing layout, colors, spacing & typography...
          </div>
          <p className="text-[13px] text-[#64748B]">
            Generating clean, responsive {target === 'react' ? 'React + Tailwind' : 'HTML / CSS / JS'} code.
          </p>
        </div>
      )}

      {result && !loading && (
        <>
          {/* Design Analysis Breakdown */}
          <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
                  {result.title}
                </h3>
                <p className="text-[13px] text-[#475569] mt-0.5">{result.analysis.layoutSummary}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenInCoder}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium text-[#0B1220] cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Open in Coder</span>
                </button>
                <ExportButtonGroup
                  projectTitle={result.title}
                  projectType={result.target === 'react' ? 'code' : 'web'}
                  summary={result.analysis.layoutSummary}
                  previewHtml={livePreviewHtml}
                  files={editableFiles}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#EEF2F8]">
              {/* Palette */}
              <div className="space-y-2">
                <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Color Palette
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.analysis.colorPalette.map((swatch, idx) => (
                    <div
                      key={`${swatch.hex}-${idx}`}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#E2E8F2] bg-[#F6F8FC]"
                    >
                      <span
                        className="w-4 h-4 rounded border border-black/10 shrink-0"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <div className="text-[11.5px] leading-tight">
                        <div className="font-medium text-[#0B1220]">{swatch.name}</div>
                        <div className="font-mono text-[#64748B]">{swatch.hex}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Typography */}
              <div className="space-y-2">
                <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Typography & Spacing
                </div>
                <ul className="space-y-1 text-[12.5px] text-[#334155]">
                  {result.analysis.typography.slice(0, 4).map((t, i) => (
                    <li key={i}>
                      <span className="font-medium text-[#0B1220]">{t.role}:</span> {t.font} ·{' '}
                      {t.size} ({t.weight})
                    </li>
                  ))}
                  {result.analysis.spacingNotes.slice(0, 2).map((note, i) => (
                    <li key={`sp-${i}`} className="text-[#64748B]">
                      • {note}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Components */}
              <div className="space-y-2">
                <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Components Detected
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.analysis.componentsDetected.map((comp, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[12px] text-[#1D4ED8] font-medium"
                    >
                      {comp}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Code + Live Preview Workspace */}
          <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F2] bg-[#F6F8FC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {editableFiles.map((file) => (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setActiveFilePath(file.path)}
                    className={`px-3 py-1.5 rounded-md text-[12px] font-mono transition-colors cursor-pointer ${
                      activeFile?.path === file.path
                        ? 'bg-[#0B1220] text-white'
                        : 'bg-white border border-[#E2E8F2] text-[#334155] hover:border-[#2563EB]'
                    }`}
                  >
                    {file.path}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#334155] hover:text-[#0B1220] cursor-pointer"
                >
                  {copiedPath === activeFile?.path ? (
                    <Check className="w-3.5 h-3.5 text-[#2563EB]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedPath === activeFile?.path ? 'Copied' : 'Copy'}</span>
                </button>
                <div className="inline-flex p-0.5 rounded-md bg-white border border-[#E2E8F2]">
                  {(['split', 'code', 'preview'] as const).map((vm) => (
                    <button
                      key={vm}
                      type="button"
                      onClick={() => setViewMode(vm)}
                      className={`px-2.5 py-1 rounded text-[11.5px] font-medium capitalize cursor-pointer ${
                        viewMode === vm ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
                      }`}
                    >
                      {vm}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={`grid grid-cols-1 ${
                viewMode === 'split' ? 'lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F2]' : ''
              }`}
            >
              {viewMode !== 'preview' && activeFile && (
                <div className="flex flex-col min-h-[460px]">
                  <textarea
                    value={activeFile.content}
                    onChange={(e) => handleUpdateFileContent(e.target.value)}
                    spellCheck={false}
                    className="flex-1 w-full min-h-[460px] p-4 bg-[#0B1220] text-[#E2E8F0] font-mono text-[12.5px] leading-relaxed focus:outline-none resize-y"
                  />
                </div>
              )}

              {viewMode !== 'code' && (
                <div className="flex flex-col min-h-[460px] bg-white">
                  <div className="px-3.5 py-2 border-b border-[#EEF2F8] flex items-center justify-between text-[11.5px] text-[#64748B]">
                    <span className="inline-flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Sandboxed Live Preview</span>
                    </span>
                    <span className="font-mono">{result.target === 'react' ? 'React Mockup' : 'Interactive HTML'}</span>
                  </div>
                  <iframe
                    title="Design-to-Code live preview"
                    sandbox="allow-scripts"
                    srcDoc={livePreviewHtml}
                    className="flex-1 w-full min-h-[420px] bg-white border-0"
                  />
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
