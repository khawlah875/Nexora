import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Eye,
  FileCode2,
  FileText,
  FolderArchive,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Monitor,
  Palette,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { ProUpgradePrompt } from '../components/ProUpgradePrompt';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { createProjectWithFiles } from '../lib/firestoreService';
import { reverseEngineerFrontend } from '../lib/platformApi';
import { executeUniversalExport } from '../lib/universalExport';
import type {
  NexoraProject,
  ProjectFile,
  ReverseEngineerResult,
  ReverseEngineerTarget,
} from '../types/platform';

interface ReverseEngineerPageProps {
  onOpenInCoder: (project: NexoraProject, files: ProjectFile[]) => void;
  onOpenDownloads?: () => void;
}

const IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const FONT_OPTIONS = [
  'Plus Jakarta Sans, system-ui, sans-serif',
  'Inter, system-ui, sans-serif',
  'DM Sans, system-ui, sans-serif',
  'Georgia, serif',
  'JetBrains Mono, monospace',
];

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Could not read the uploaded screenshot.'));
    reader.readAsDataURL(file);
  });
}

function buildDocumentationMarkdown(result: ReverseEngineerResult): string {
  if (result.documentationMarkdown && result.documentationMarkdown.trim().length > 40) {
    return result.documentationMarkdown.trim();
  }
  const sections = result.analysis.pageStructure
    .map(
      (s) =>
        `### ${s.name}\n- **Purpose:** ${s.purpose}\n- **Layout:** ${s.layoutPattern}\n- **Elements:** ${s.keyElements.join(', ')}`
    )
    .join('\n\n');
  const colors = result.analysis.colorPalette
    .map((c) => `- **${c.name}** (\`${c.hex}\`) — ${c.role}`)
    .join('\n');
  const typo = result.analysis.typography
    .map((t) => `- **${t.role}:** ${t.font}, ${t.size}, weight ${t.weight}`)
    .join('\n');

  return `# ${result.title}

## Overview
${result.analysis.layoutSummary}

- **Source Type:** ${result.sourceType === 'url' ? 'Website Structural Blueprint' : 'Uploaded UI Screenshot'}
- **Source Reference:** ${result.sourceReference}
- **Target Stack:** ${result.target === 'react' ? 'React + TypeScript' : 'HTML5 + CSS3 + JavaScript'}

## Page Structure
${sections || 'No sections recorded.'}

## Color Palette
${colors || 'No colors recorded.'}

## Typography
${typo || 'No typography recorded.'}

## Components Detected
${result.analysis.componentsDetected.map((c) => `- ${c}`).join('\n')}

## Interactive Features
${result.analysis.interactiveFeatures.map((f) => `- ${f}`).join('\n')}

## Copyright & Ownership Notice
${result.copyrightNote}
`;
}

function buildTokenOverrideCss(opts: {
  enabled: boolean;
  accent: string;
  bg: string;
  radiusPx: number;
  font: string;
}): string {
  if (!opts.enabled) return '';
  return `
:root {
  --brand-accent: ${opts.accent};
  --brand-bg: ${opts.bg};
  --brand-radius: ${opts.radiusPx}px;
  --brand-font: ${opts.font};
}
body {
  font-family: ${opts.font};
}
`;
}

function composeLivePreviewHtml(
  basePreview: string,
  files: Array<{ path: string; language: string; content: string }>,
  target: ReverseEngineerTarget,
  overrideCss: string
): string {
  let html = basePreview;
  if (target === 'html') {
    const htmlFile = files.find((f) => f.path.toLowerCase().endsWith('.html'));
    const cssFile = files.find((f) => f.path.toLowerCase().endsWith('.css'));
    const jsFile = files.find((f) => f.path.toLowerCase().endsWith('.js'));
    if (htmlFile && htmlFile.content.trim()) {
      html = htmlFile.content;
      if (cssFile && cssFile.content.trim()) {
        const styleTag = `<style>\n${cssFile.content}\n</style>`;
        html = /<\/head>/i.test(html)
          ? html.replace(/<\/head>/i, `${styleTag}\n</head>`)
          : `${styleTag}\n${html}`;
      }
      if (jsFile && jsFile.content.trim()) {
        const safeJs = jsFile.content.replace(/<\/script/gi, '<\\/script');
        const scriptTag = `<script>\n${safeJs}\n</script>`;
        html = /<\/body>/i.test(html)
          ? html.replace(/<\/body>/i, `${scriptTag}\n</body>`)
          : `${html}\n${scriptTag}`;
      }
    }
  }
  if (overrideCss.trim()) {
    const extraStyle = `<style id="nexora-custom-tokens">\n${overrideCss}\n</style>`;
    html = /<\/head>/i.test(html)
      ? html.replace(/<\/head>/i, `${extraStyle}\n</head>`)
      : `${extraStyle}\n${html}`;
  }
  return html;
}

export function ReverseEngineerPage({ onOpenInCoder, onOpenDownloads }: ReverseEngineerPageProps) {
  const { user, isVerified } = useAuth();
  const { canAccessFeature } = usePlatform();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Source input state
  const [sourceMode, setSourceMode] = useState<'url' | 'screenshot'>('url');
  const [urlInput, setUrlInput] = useState('');
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);

  const [uploadedName, setUploadedName] = useState('');
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<string | undefined>(undefined);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | undefined>(undefined);

  const [target, setTarget] = useState<ReverseEngineerTarget>('html');
  const [brandName, setBrandName] = useState('');
  const [accentColor, setAccentColor] = useState('#2563EB');
  const [notes, setNotes] = useState('');

  // Generation & UI state
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<'zip' | 'pdf' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [result, setResult] = useState<ReverseEngineerResult | null>(null);
  const [editableFiles, setEditableFiles] = useState<
    Array<{ path: string; language: string; content: string }>
  >([]);
  const [activeFilePath, setActiveFilePath] = useState('');
  const [viewMode, setViewMode] = useState<'split' | 'preview' | 'code'>('split');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [analysisTab, setAnalysisTab] = useState<'structure' | 'tokens' | 'components'>('structure');
  const [copiedKey, setCopiedKey] = useState('');

  // Live customization tokens
  const [tokensEnabled, setTokensEnabled] = useState(false);
  const [customBg, setCustomBg] = useState('#FFFFFF');
  const [customRadius, setCustomRadius] = useState(12);
  const [customFont, setCustomFont] = useState(FONT_OPTIONS[0]);

  const activeFile = useMemo(
    () => editableFiles.find((f) => f.path === activeFilePath) ?? editableFiles[0] ?? null,
    [editableFiles, activeFilePath]
  );

  const overrideCss = useMemo(
    () =>
      buildTokenOverrideCss({
        enabled: tokensEnabled,
        accent: accentColor,
        bg: customBg,
        radiusPx: customRadius,
        font: customFont,
      }),
    [accentColor, customBg, customFont, customRadius, tokensEnabled]
  );

  const livePreviewHtml = useMemo(() => {
    if (!result) return '';
    return composeLivePreviewHtml(result.previewHtml, editableFiles, result.target, overrideCss);
  }, [editableFiles, overrideCss, result]);

  const filesWithDocs = useMemo(() => {
    if (!result) return [];
    const docMd = buildDocumentationMarkdown(result);
    const hasDoc = editableFiles.some((f) => f.path.toLowerCase() === 'documentation.md');
    const out = hasDoc
      ? editableFiles
      : [...editableFiles, { path: 'DOCUMENTATION.md', language: 'markdown', content: docMd }];
    if (overrideCss.trim()) {
      return [
        ...out.filter((f) => f.path !== 'nexora-custom-tokens.css'),
        {
          path: 'nexora-custom-tokens.css',
          language: 'css',
          content: overrideCss.trim(),
        },
      ];
    }
    return out;
  }, [editableFiles, overrideCss, result]);

  const handleScreenshotUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!IMAGE_MIME_TYPES.has(file.type)) {
      setError('Upload a PNG, JPG, WEBP, or GIF screenshot.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Screenshot must be smaller than 4 MB.');
      return;
    }

    setError('');
    try {
      const b64 = await readFileAsBase64(file);
      setUploadedName(file.name);
      setImageBase64(b64);
      setImageMimeType(file.type);
      setImagePreviewUrl(`data:${file.type};base64,${b64}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read screenshot.');
    }
  };

  const handleGenerate = async () => {
    setError('');
    setNotice('');

    if (sourceMode === 'url') {
      const trimmed = urlInput.trim();
      if (!/^https?:\/\//i.test(trimmed)) {
        setError('Enter a valid http:// or https:// website URL.');
        return;
      }
      if (!ownershipConfirmed) {
        setError(
          'Please confirm you own this website or have permission to analyze its structure and layout.'
        );
        return;
      }
    } else if (!imageBase64 || !imageMimeType) {
      setError('Upload a website screenshot (PNG, JPG, WEBP, or GIF) first.');
      return;
    }

    setLoading(true);
    try {
      const idToken = user ? await user.getIdToken().catch(() => undefined) : undefined;
      const generated = await reverseEngineerFrontend(
        {
          sourceMode,
          url: sourceMode === 'url' ? urlInput.trim() : undefined,
          ownershipConfirmed: sourceMode === 'url' ? ownershipConfirmed : undefined,
          imageBase64: sourceMode === 'screenshot' ? imageBase64 : undefined,
          imageMimeType: sourceMode === 'screenshot' ? imageMimeType : undefined,
          fileName: sourceMode === 'screenshot' ? uploadedName : undefined,
          target,
          brandName: brandName.trim() || undefined,
          accentColor,
          notes: notes.trim() || undefined,
        },
        idToken
      );

      setResult(generated);
      setEditableFiles(generated.files);
      setActiveFilePath(generated.files[0]?.path ?? '');
      setTokensEnabled(false);

      const firstAccent = generated.analysis.colorPalette?.[0]?.hex;
      if (firstAccent && /^#[0-9a-fA-F]{6}$/.test(firstAccent) && !brandName.trim()) {
        setAccentColor(firstAccent.toUpperCase());
      }

      setNotice(
        `Generated clean-room ${generated.target === 'react' ? 'React + TypeScript' : 'HTML/CSS/JS'} frontend (${generated.files.length} files) using ${generated.modelUsed}.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze and generate the frontend right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyText = (key: string, value: string) => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? '' : curr)), 1600);
    });
  };

  const handleUpdateFileContent = (content: string) => {
    if (!activeFile) return;
    setEditableFiles((prev) =>
      prev.map((f) => (f.path === activeFile.path ? { ...f, content } : f))
    );
  };

  const handleSaveProject = async () => {
    if (!result) return;
    setError('');
    setNotice('');

    if (!user || !isVerified) {
      setError('Sign in with a verified email account to save this project to your workspace.');
      return;
    }

    setSaving(true);
    try {
      const saved = await createProjectWithFiles({
        title: result.title,
        type: 'web',
        summary: `Clean-room ${result.target.toUpperCase()} frontend inspired by ${result.sourceReference}. ${result.analysis.layoutSummary}`.slice(
          0,
          390
        ),
        previewHtml: livePreviewHtml,
        files: filesWithDocs.slice(0, 12),
      });
      setNotice(`Saved "${saved.project.title}" to your NEXORA workspace (${saved.files.length} files).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenInCodingWorkspace = () => {
    if (!result) return;
    const now = new Date().toISOString();
    const project: NexoraProject = {
      id: 'unsaved-local',
      ownerId: user?.uid ?? 'guest',
      title: result.title,
      type: 'web',
      summary: result.analysis.layoutSummary.slice(0, 360),
      previewHtml: livePreviewHtml,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
    const projectFiles: ProjectFile[] = filesWithDocs.map((f, idx) => ({
      id: `re-file-${idx}`,
      ownerId: user?.uid ?? 'guest',
      projectId: 'unsaved-local',
      path: f.path,
      language: f.language,
      content: f.content,
      updatedAt: now,
    }));
    onOpenInCoder(project, projectFiles);
  };

  const handleQuickExport = async (format: 'zip' | 'pdf') => {
    if (!result) return;
    setExporting(format);
    setError('');
    try {
      const docMd = buildDocumentationMarkdown(result);
      const outcome = await executeUniversalExport(format, {
        projectTitle: result.title,
        projectType: format === 'pdf' ? 'document' : 'web',
        summary: `${result.analysis.layoutSummary}\n\nCopyright Notice: ${result.copyrightNote}`,
        previewHtml: livePreviewHtml,
        files:
          format === 'pdf'
            ? [
                { path: 'DOCUMENTATION.md', language: 'markdown', content: docMd },
                ...editableFiles,
              ]
            : filesWithDocs,
      });
      setNotice(`Exported ${outcome.artifact.filename} (${format.toUpperCase()}) successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  const viewportWidthClass =
    viewport === 'mobile'
      ? 'max-w-[390px] mx-auto'
      : viewport === 'tablet'
        ? 'max-w-[768px] mx-auto'
        : 'w-full';

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {!canAccessFeature('reverse_engineer') && (
        <ProUpgradePrompt
          compact
          featureName="AI Reverse Engineer"
          description="Upgrade to NEXORA Pro to analyze owned URLs or screenshots and generate editable clean-room frontends with ZIP export and PDF docs."
        />
      )}
      {/* Top Intake Card */}
      <section className="rounded-xl border border-[#E2E8F2] bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#2563EB]">
              <Layers className="w-4 h-4" />
              <span>Clean-Room Architecture</span>
            </div>
            <h2 className="font-display text-[22px] font-bold text-[#0B1220]">
              Analyze layout, structure &amp; tokens — generate original code
            </h2>
            <p className="text-[13.5px] text-[#64748B] max-w-[720px]">
              Enter a website URL you own or upload a UI screenshot. NEXORA extracts structural
              patterns, colors, and component hierarchy to produce an editable, functional frontend
              with live preview, ZIP export, and PDF documentation—never copying proprietary text or
              assets.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
            <button
              type="button"
              onClick={() => setSourceMode('url')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[13px] font-medium cursor-pointer transition-colors ${
                sourceMode === 'url'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#475569] hover:text-[#0B1220]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Website URL</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('screenshot')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[13px] font-medium cursor-pointer transition-colors ${
                sourceMode === 'screenshot'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#475569] hover:text-[#0B1220]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Upload Screenshot</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Source Input */}
          <div className="lg:col-span-7 space-y-4">
            {sourceMode === 'url' ? (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="re-url"
                    className="block text-[12.5px] font-medium text-[#334155] mb-1.5"
                  >
                    Website URL
                  </label>
                  <input
                    id="re-url"
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full h-10 px-3.5 rounded-lg border border-[#CBD5E1] bg-white text-[14px] text-[#0B1220] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ownershipConfirmed}
                    onChange={(e) => setOwnershipConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#2563EB] rounded cursor-pointer"
                  />
                  <span className="text-[12.5px] leading-relaxed text-[#1E3A8A]">
                    <strong>Ownership &amp; Copyright Confirmation:</strong> I confirm I own this
                    website or have permission to inspect its structure for an original redesign.
                    Only non-copyright layout metadata, colors, and component counts are extracted.
                  </span>
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => void handleScreenshotUpload(e)}
                  className="hidden"
                />
                {imagePreviewUrl ? (
                  <div className="rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-3 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <img
                      src={imagePreviewUrl}
                      alt="Uploaded UI screenshot preview"
                      className="w-full sm:w-44 h-28 object-cover object-top rounded-lg border border-[#E2E8F2] bg-white"
                    />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="text-[13.5px] font-semibold text-[#0B1220] truncate">
                        {uploadedName}
                      </div>
                      <p className="text-[12px] text-[#64748B]">
                        Ready for layout, component, color, and typography analysis.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Replace</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUploadedName('');
                            setImageBase64(undefined);
                            setImageMimeType(undefined);
                            setImagePreviewUrl(undefined);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-red-200 bg-white text-[12px] font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full rounded-xl border-2 border-dashed border-[#CBD5E1] hover:border-[#2563EB] bg-[#F6F8FC] hover:bg-[#EFF6FF]/60 p-8 text-center transition-colors cursor-pointer"
                  >
                    <Upload className="w-7 h-7 text-[#2563EB] mx-auto mb-2.5" />
                    <div className="text-[14px] font-semibold text-[#0B1220]">
                      Upload a website or app screenshot
                    </div>
                    <div className="text-[12px] text-[#64748B] mt-1">
                      PNG, JPG, WEBP, or GIF · Max 4 MB
                    </div>
                  </button>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="re-notes"
                className="block text-[12.5px] font-medium text-[#334155] mb-1.5"
              >
                Customization &amp; Redesign Notes (optional)
              </label>
              <textarea
                id="re-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Adapt this layout for a fintech SaaS product with pricing toggle, FAQ accordion, and cleaner spacing..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[13.5px] text-[#0B1220] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 resize-y"
              />
            </div>
          </div>

          {/* Right Target & Brand Overrides */}
          <div className="lg:col-span-5 space-y-4 rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="re-brand"
                  className="block text-[12px] font-medium text-[#334155] mb-1"
                >
                  Original Brand Name
                </label>
                <input
                  id="re-brand"
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Nova Studio"
                  className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-[13px] text-[#0B1220] focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label
                  htmlFor="re-accent"
                  className="block text-[12px] font-medium text-[#334155] mb-1"
                >
                  Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="re-accent"
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value.toUpperCase())}
                    className="h-9 w-11 rounded border border-[#CBD5E1] bg-white cursor-pointer p-0.5"
                  />
                  <input
                    type="text"
                    value={accentColor}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (/^#[0-9a-fA-F]{0,6}$/.test(val)) setAccentColor(val.toUpperCase());
                    }}
                    className="flex-1 h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white font-mono text-[12.5px] text-[#0B1220]"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="text-[12px] font-medium text-[#334155] mb-1.5">Output Stack</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTarget('html')}
                  className={`py-2 px-3 rounded-lg border text-[12.5px] font-medium cursor-pointer transition-colors ${
                    target === 'html'
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#93C5FD]'
                  }`}
                >
                  HTML / CSS / JS
                </button>
                <button
                  type="button"
                  onClick={() => setTarget('react')}
                  className={`py-2 px-3 rounded-lg border text-[12.5px] font-medium cursor-pointer transition-colors ${
                    target === 'react'
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#93C5FD]'
                  }`}
                >
                  React + TypeScript
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGenerate()}
              className="w-full h-10 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing &amp; Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{result ? 'Re-Analyze & Regenerate' : 'Analyze & Generate Frontend'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-[13px] text-[#1E3A8A] flex items-center gap-2">
            <Check className="w-4 h-4 text-[#2563EB] shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </section>

      {/* Output Workspace */}
      {result && (
        <>
          {/* Action & Copyright Strip */}
          <section className="rounded-xl border border-[#E2E8F2] bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-[19px] font-bold text-[#0B1220] truncate">
                  {result.title}
                </h3>
                <p className="text-[12.5px] text-[#64748B] truncate">
                  Source: {result.sourceReference} · {editableFiles.length} source files · Model:{' '}
                  <span className="font-mono">{result.modelUsed}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveProject()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-[12.5px] font-semibold cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Save</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenInCodingWorkspace}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#0B1220] text-[12.5px] font-medium cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Open in Coder</span>
                </button>

                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => void handleQuickExport('zip')}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#0B1220] text-[12.5px] font-medium cursor-pointer disabled:opacity-60"
                >
                  {exporting === 'zip' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                  ) : (
                    <FolderArchive className="w-3.5 h-3.5 text-[#2563EB]" />
                  )}
                  <span>ZIP</span>
                </button>

                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => void handleQuickExport('pdf')}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#0B1220] text-[12.5px] font-medium cursor-pointer disabled:opacity-60"
                >
                  {exporting === 'pdf' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                  )}
                  <span>PDF Docs</span>
                </button>

                <ExportButtonGroup
                  projectTitle={result.title}
                  projectType="web"
                  summary={result.analysis.layoutSummary}
                  previewHtml={livePreviewHtml}
                  files={filesWithDocs}
                  compact
                  onOpenDownloads={onOpenDownloads}
                />
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-[#475569]">
              <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
              <span>{result.copyrightNote}</span>
            </div>

            {/* Live Token Customizer */}
            <div className="pt-2 border-t border-[#E2E8F2] flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0B1220]">
                <Palette className="w-4 h-4 text-[#2563EB]" />
                <span>Live Customization:</span>
              </div>

              <label className="inline-flex items-center gap-1.5 text-[12px] text-[#475569] cursor-pointer">
                <input
                  type="checkbox"
                  checked={tokensEnabled}
                  onChange={(e) => setTokensEnabled(e.target.checked)}
                  className="accent-[#2563EB]"
                />
                <span>Override tokens</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-[12px] text-[#475569]">
                <span>Accent</span>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => {
                    setTokensEnabled(true);
                    setAccentColor(e.target.value.toUpperCase());
                  }}
                  className="w-7 h-7 rounded border border-[#CBD5E1] cursor-pointer p-0.5"
                />
              </label>

              <label className="inline-flex items-center gap-1.5 text-[12px] text-[#475569]">
                <span>Surface</span>
                <input
                  type="color"
                  value={customBg}
                  onChange={(e) => {
                    setTokensEnabled(true);
                    setCustomBg(e.target.value.toUpperCase());
                  }}
                  className="w-7 h-7 rounded border border-[#CBD5E1] cursor-pointer p-0.5"
                />
              </label>

              <label className="inline-flex items-center gap-1.5 text-[12px] text-[#475569]">
                <span>Radius</span>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={customRadius}
                  onChange={(e) => {
                    setTokensEnabled(true);
                    setCustomRadius(Number(e.target.value));
                  }}
                  className="w-20 accent-[#2563EB]"
                />
                <span className="font-mono text-[11px] tabular-nums">{customRadius}px</span>
              </label>

              <select
                value={customFont}
                onChange={(e) => {
                  setTokensEnabled(true);
                  setCustomFont(e.target.value);
                }}
                aria-label="Override font family"
                className="h-8 px-2.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] text-[#334155]"
              >
                {FONT_OPTIONS.map((font) => (
                  <option key={font} value={font}>
                    {font.split(',')[0]}
                  </option>
                ))}
              </select>

              {tokensEnabled && (
                <button
                  type="button"
                  onClick={() => setTokensEnabled(false)}
                  className="inline-flex items-center gap-1 text-[12px] text-[#2563EB] hover:text-[#1D4ED8] font-medium cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </section>

          {/* Interactive Split Preview & Code Editor */}
          <section className="rounded-xl border border-[#E2E8F2] bg-white overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#E2E8F2] bg-[#F6F8FC] flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white border border-[#E2E8F2]">
                {(['split', 'preview', 'code'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium capitalize cursor-pointer ${
                      viewMode === mode
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#475569] hover:text-[#0B1220]'
                    }`}
                  >
                    {mode === 'preview' ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : mode === 'code' ? (
                      <Code2 className="w-3.5 h-3.5" />
                    ) : (
                      <Layers className="w-3.5 h-3.5" />
                    )}
                    <span>{mode}</span>
                  </button>
                ))}
              </div>

              {viewMode !== 'code' && (
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white border border-[#E2E8F2]">
                  {(
                    [
                      { id: 'desktop', icon: Monitor, label: 'Desktop' },
                      { id: 'tablet', icon: Tablet, label: 'Tablet' },
                      { id: 'mobile', icon: Smartphone, label: 'Mobile' },
                    ] as const
                  ).map((vp) => {
                    const Icon = vp.icon;
                    return (
                      <button
                        key={vp.id}
                        type="button"
                        aria-label={`${vp.label} preview`}
                        onClick={() => setViewport(vp.id)}
                        className={`p-1.5 rounded-md cursor-pointer ${
                          viewport === vp.id
                            ? 'bg-[#EFF6FF] text-[#2563EB]'
                            : 'text-[#64748B] hover:text-[#0B1220]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              className={`grid ${
                viewMode === 'split' ? 'grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-[#E2E8F2]' : 'grid-cols-1'
              }`}
            >
              {/* Live Sandboxed Preview */}
              {viewMode !== 'code' && (
                <div className="bg-[#EEF2F8] p-3 sm:p-4 min-h-[540px] flex flex-col">
                  <div
                    className={`${viewportWidthClass} flex-1 rounded-lg border border-[#CBD5E1] bg-white overflow-hidden shadow-xs`}
                  >
                    <iframe
                      title="Reverse-engineered live frontend preview"
                      srcDoc={livePreviewHtml}
                      sandbox="allow-scripts allow-forms"
                      className="w-full h-[540px] border-0 bg-white"
                    />
                  </div>
                </div>
              )}

              {/* Multi-file Source Code Editor */}
              {viewMode !== 'preview' && (
                <div className="flex flex-col min-h-[540px] bg-[#0B1220] text-slate-100">
                  <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between gap-2 overflow-x-auto">
                    <div className="flex items-center gap-1 min-w-0">
                      {editableFiles.map((file) => (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => setActiveFilePath(file.path)}
                          className={`px-2.5 py-1 rounded text-[12px] font-mono whitespace-nowrap cursor-pointer ${
                            activeFile?.path === file.path
                              ? 'bg-[#2563EB] text-white'
                              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                          }`}
                        >
                          {file.path}
                        </button>
                      ))}
                    </div>

                    {activeFile && (
                      <button
                        type="button"
                        onClick={() => handleCopyText(`file-${activeFile.path}`, activeFile.content)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 text-[11.5px] text-slate-300 hover:text-white hover:bg-slate-800 shrink-0 cursor-pointer"
                      >
                        {copiedKey === `file-${activeFile.path}` ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <textarea
                    value={activeFile?.content ?? ''}
                    onChange={(e) => handleUpdateFileContent(e.target.value)}
                    spellCheck={false}
                    aria-label="Editable source code"
                    className="flex-1 w-full p-4 bg-[#0B1220] text-slate-100 font-mono text-[12.5px] leading-relaxed focus:outline-none resize-none min-h-[480px]"
                  />

                  <div className="px-4 py-1.5 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                    <span>
                      {result.target === 'html'
                        ? 'Edits update the live preview automatically'
                        : 'Edit React source files directly before exporting'}
                    </span>
                    <span className="font-mono tabular-nums">
                      {(activeFile?.content ?? '').split('\n').length} lines
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Structural Blueprint & Design Tokens */}
          <section className="rounded-xl border border-[#E2E8F2] bg-white overflow-hidden">
            <div className="px-5 border-b border-[#E2E8F2] flex flex-wrap items-center gap-6">
              {(
                [
                  { id: 'structure', label: 'Layout & Structure' },
                  { id: 'tokens', label: 'Colors & Typography' },
                  { id: 'components', label: 'Components & Interactivity' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAnalysisTab(tab.id)}
                  className={`py-3.5 text-[13.5px] font-medium border-b-2 transition-colors cursor-pointer ${
                    analysisTab === tab.id
                      ? 'border-[#2563EB] text-[#2563EB]'
                      : 'border-transparent text-[#64748B] hover:text-[#0B1220]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-5 sm:p-6">
              {analysisTab === 'structure' && (
                <div className="space-y-5">
                  <p className="text-[14px] text-[#334155] leading-relaxed max-w-[820px]">
                    {result.analysis.layoutSummary}
                  </p>

                  {result.measuredSnapshot && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] p-3">
                        <div className="text-[11px] uppercase tracking-wider text-[#64748B]">
                          Measured Status
                        </div>
                        <div className="font-mono text-[16px] font-semibold text-[#0B1220] tabular-nums mt-0.5">
                          HTTP {result.measuredSnapshot.statusCode} · {result.measuredSnapshot.loadTimeMs}ms
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] p-3">
                        <div className="text-[11px] uppercase tracking-wider text-[#64748B]">
                          Layout System
                        </div>
                        <div className="text-[14px] font-semibold text-[#0B1220] mt-0.5">
                          {[
                            result.measuredSnapshot.usesGrid ? 'CSS Grid' : '',
                            result.measuredSnapshot.usesFlexbox ? 'Flexbox' : '',
                          ]
                            .filter(Boolean)
                            .join(' + ') || 'Standard Flow'}
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] p-3">
                        <div className="text-[11px] uppercase tracking-wider text-[#64748B]">
                          Interactive Tags
                        </div>
                        <div className="font-mono text-[14px] font-semibold text-[#0B1220] tabular-nums mt-0.5">
                          {result.measuredSnapshot.componentCounts.buttons} btn ·{' '}
                          {result.measuredSnapshot.componentCounts.forms} form
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] p-3">
                        <div className="text-[11px] uppercase tracking-wider text-[#64748B]">
                          Landmarks
                        </div>
                        <div className="text-[12.5px] font-medium text-[#0B1220] mt-0.5 truncate">
                          {result.measuredSnapshot.landmarks.join(', ') || 'None detected'}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {result.analysis.pageStructure.map((section, idx) => (
                      <div
                        key={`${section.name}-${idx}`}
                        className="rounded-lg border border-[#E2E8F2] p-4 space-y-2 bg-[#F6F8FC]/60"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-[14px] font-semibold text-[#0B1220]">
                            {idx + 1}. {section.name}
                          </h4>
                          <span className="text-[11px] font-mono text-[#2563EB]">
                            {section.layoutPattern}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#475569]">{section.purpose}</p>
                        <div className="text-[11.5px] text-[#64748B]">
                          Elements: {section.keyElements.join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analysisTab === 'tokens' && (
                <div className="space-y-6">
                  <div>
                    <h4 className="text-[13px] font-semibold text-[#0B1220] mb-3">Color Palette</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {result.analysis.colorPalette.map((swatch, idx) => (
                        <button
                          key={`${swatch.hex}-${idx}`}
                          type="button"
                          onClick={() => handleCopyText(`hex-${idx}`, swatch.hex)}
                          className="text-left rounded-lg border border-[#E2E8F2] overflow-hidden bg-white hover:border-[#93C5FD] transition-colors cursor-pointer"
                        >
                          <div
                            className="h-12 w-full border-b border-[#E2E8F2]"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <div className="p-2.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-[12px] font-semibold text-[#0B1220]">
                                {swatch.hex}
                              </span>
                              <span className="text-[10.5px] text-[#2563EB]">
                                {copiedKey === `hex-${idx}` ? 'Copied' : 'Copy'}
                              </span>
                            </div>
                            <div className="text-[11.5px] font-medium text-[#334155] truncate mt-0.5">
                              {swatch.name}
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate">{swatch.role}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-[13px] font-semibold text-[#0B1220] mb-3">
                      Typography Scale
                    </h4>
                    <div className="overflow-x-auto rounded-lg border border-[#E2E8F2]">
                      <table className="w-full text-left text-[13px]">
                        <thead className="bg-[#F6F8FC] text-[#475569] text-[11.5px] uppercase tracking-wider">
                          <tr>
                            <th className="px-4 py-2.5">Role</th>
                            <th className="px-4 py-2.5">Font</th>
                            <th className="px-4 py-2.5">Size</th>
                            <th className="px-4 py-2.5">Weight</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F2]">
                          {result.analysis.typography.map((row, idx) => (
                            <tr key={`${row.role}-${idx}`}>
                              <td className="px-4 py-2.5 font-medium text-[#0B1220]">{row.role}</td>
                              <td className="px-4 py-2.5 text-[#334155]">{row.font}</td>
                              <td className="px-4 py-2.5 font-mono text-[#475569]">{row.size}</td>
                              <td className="px-4 py-2.5 font-mono text-[#475569]">{row.weight}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {analysisTab === 'components' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="rounded-lg border border-[#E2E8F2] p-4 space-y-2">
                    <h4 className="text-[13.5px] font-semibold text-[#0B1220]">
                      Detected Components
                    </h4>
                    <ul className="space-y-1.5 text-[13px] text-[#475569] list-disc pl-4">
                      {result.analysis.componentsDetected.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-[#E2E8F2] p-4 space-y-2">
                    <h4 className="text-[13.5px] font-semibold text-[#0B1220]">Spacing &amp; Grid</h4>
                    <ul className="space-y-1.5 text-[13px] text-[#475569] list-disc pl-4">
                      {result.analysis.spacingAndGrid.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-[#E2E8F2] p-4 space-y-2">
                    <h4 className="text-[13.5px] font-semibold text-[#0B1220]">
                      Interactive Features Built
                    </h4>
                    <ul className="space-y-1.5 text-[13px] text-[#475569] list-disc pl-4">
                      {result.analysis.interactiveFeatures.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
