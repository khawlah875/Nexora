import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bug,
  Check,
  ExternalLink,
  FilePlus,
  Globe,
  History,
  Loader2,
  MessageSquare,
  Save,
  Send,
  Shield,
  Trash2,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { SaveStatusBadge } from '../components/SaveStatusBadge';
import { VersionHistoryModal } from '../components/VersionHistoryModal';
import { useAuth } from '../context/AuthContext';
import {
  createProjectVersion,
  createProjectWithFiles,
  publishWebsiteProject,
  saveProjectFile,
  updateProjectPreview,
} from '../lib/firestoreService';
import { requestCodeDebug, sendAiChat } from '../lib/platformApi';
import type {
  NexoraProject,
  ProjectFile,
  ProjectVersionRecord,
  SaveStatus,
} from '../types/platform';

interface CodingWorkspacePageProps {
  initialProject?: NexoraProject | null;
  initialFiles?: ProjectFile[];
  onOpenPublishedSite: (slug: string) => void;
  onInspectInGuardian?: (project: NexoraProject, files: ProjectFile[]) => void;
}

const DEFAULT_FILES: ProjectFile[] = [
  {
    id: 'starter-html',
    ownerId: 'local',
    projectId: 'local',
    path: 'index.html',
    language: 'html',
    content: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NEXORA Starter App</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="shell">
    <h1>Built in NEXORA Coding Workspace</h1>
    <p>Edit HTML, CSS, or JavaScript on the left to update this live preview instantly.</p>
    <button id="counterBtn">Clicked 0 times</button>
  </main>
  <script src="app.js"></script>
</body>
</html>`,
  },
  {
    id: 'starter-css',
    ownerId: 'local',
    projectId: 'local',
    path: 'styles.css',
    language: 'css',
    content: `body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: #f6f8fc;
  color: #0b1220;
  display: grid;
  place-items: center;
  min-height: 100vh;
}
.shell {
  background: #ffffff;
  border: 1px solid #e2e8f2;
  border-radius: 16px;
  padding: 40px;
  max-width: 520px;
  text-align: center;
  box-shadow: 0 12px 32px -16px rgba(37, 99, 235, 0.2);
}
h1 { margin-top: 0; font-size: 1.75rem; }
p { color: #475569; line-height: 1.6; }
button {
  margin-top: 16px;
  padding: 12px 24px;
  border: none;
  border-radius: 8px;
  background: #2563eb;
  color: white;
  font-weight: 600;
  cursor: pointer;
}
button:hover { background: #1d4ed8; }`,
  },
  {
    id: 'starter-js',
    ownerId: 'local',
    projectId: 'local',
    path: 'app.js',
    language: 'javascript',
    content: `let count = 0;
const btn = document.getElementById('counterBtn');
if (btn) {
  btn.addEventListener('click', () => {
    count += 1;
    btn.textContent = \`Clicked \${count} \${count === 1 ? 'time' : 'times'}\`;
  });
}`,
  },
];

function inferLanguage(path: string): string {
  if (path.endsWith('.css')) return 'css';
  if (path.endsWith('.js')) return 'javascript';
  if (path.endsWith('.ts') || path.endsWith('.tsx')) return 'typescript';
  if (path.endsWith('.json')) return 'json';
  if (path.endsWith('.md')) return 'markdown';
  return 'html';
}

function buildLivePreviewDoc(files: ProjectFile[]): string {
  const htmlFile = files.find((f) => f.path.endsWith('.html')) ?? files[0];
  if (!htmlFile) return '<html><body><p>Add an index.html file to preview.</p></body></html>';

  let doc = htmlFile.content;
  const cssContent = files
    .filter((f) => f.path.endsWith('.css'))
    .map((f) => f.content)
    .join('\n');
  const jsContent = files
    .filter((f) => f.path.endsWith('.js'))
    .map((f) => f.content)
    .join('\n');

  if (cssContent) {
    doc = doc.replace(/<link[^>]*href=["']styles\.css["'][^>]*>/i, `<style>${cssContent}</style>`);
    if (!doc.includes(cssContent)) {
      doc = doc.replace('</head>', `<style>${cssContent}</style></head>`);
    }
  }
  if (jsContent) {
    doc = doc.replace(/<script[^>]*src=["']app\.js["'][^>]*><\/script>/i, `<script>${jsContent}<\/script>`);
    if (!doc.includes(jsContent)) {
      doc = doc.replace('</body>', `<script>${jsContent}<\/script></body>`);
    }
  }
  return doc;
}

export function CodingWorkspacePage({
  initialProject,
  initialFiles,
  onOpenPublishedSite,
  onInspectInGuardian,
}: CodingWorkspacePageProps) {
  const { user, isVerified } = useAuth();
  const [project, setProject] = useState<NexoraProject | null>(initialProject ?? null);
  const [projectTitle, setProjectTitle] = useState(initialProject?.title ?? 'NEXORA Web Workspace');
  const [files, setFiles] = useState<ProjectFile[]>(
    initialFiles && initialFiles.length > 0 ? initialFiles : DEFAULT_FILES
  );
  const [activeFileId, setActiveFileId] = useState(
    (initialFiles && initialFiles.length > 0 ? initialFiles : DEFAULT_FILES)[0].id
  );
  const [newFileName, setNewFileName] = useState('');
  const [rightTab, setRightTab] = useState<'preview' | 'debug' | 'chat'>('preview');
  const [debugErrorInput, setDebugErrorInput] = useState('');
  const [debugResult, setDebugResult] = useState<{
    diagnosis: string;
    issues: string[];
    fixedCode: string;
  } | null>(null);
  const [debugging, setDebugging] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [chatLoading, setChatLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    initialProject && initialProject.id !== 'unsaved-local' && initialProject.id !== 'local'
      ? 'saved'
      : 'unsaved'
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(initialProject?.updatedAt ?? null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [publishedSlug, setPublishedSlug] = useState<string | null>(initialProject?.publishedSlug ?? null);

  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];
  const previewHtml = useMemo(() => buildLivePreviewDoc(files), [files]);

  const currentSignature = useMemo(
    () =>
      JSON.stringify({
        title: projectTitle,
        files: files.map((f) => [f.id, f.path, f.content]),
      }),
    [projectTitle, files]
  );
  const lastSavedSignatureRef = useRef<string>(
    initialProject && initialProject.id !== 'unsaved-local' && initialProject.id !== 'local'
      ? JSON.stringify({
          title: initialProject.title ?? 'NEXORA Web Workspace',
          files: (initialFiles && initialFiles.length > 0 ? initialFiles : DEFAULT_FILES).map((f) => [
            f.id,
            f.path,
            f.content,
          ]),
        })
      : ''
  );

  const handleUpdateContent = (nextContent: string) => {
    setFiles((prev) =>
      prev.map((file) => (file.id === activeFile.id ? { ...file, content: nextContent } : file))
    );
  };

  const handleAddFile = () => {
    const cleaned = newFileName.trim().replace(/^\/+/, '');
    if (!cleaned || files.some((f) => f.path === cleaned)) return;
    const newFile: ProjectFile = {
      id: `file-${Date.now().toString(36)}`,
      ownerId: user?.uid ?? 'local',
      projectId: project?.id ?? 'local',
      path: cleaned,
      language: inferLanguage(cleaned),
      content: '',
    };
    setFiles((prev) => [...prev, newFile]);
    setActiveFileId(newFile.id);
    setNewFileName('');
  };

  const handleDeleteFile = (id: string) => {
    if (files.length <= 1) return;
    const next = files.filter((f) => f.id !== id);
    setFiles(next);
    if (activeFileId === id) setActiveFileId(next[0].id);
  };

  const persistExistingProject = useCallback(
    async (targetProject: NexoraProject, titleVal: string, filesVal: ProjectFile[], htmlVal: string) => {
      await Promise.all([
        updateProjectPreview(targetProject.id, { title: titleVal, previewHtml: htmlVal }),
        ...filesVal.map((file) =>
          saveProjectFile(targetProject.id, file.id, {
            path: file.path,
            language: file.language,
            content: file.content,
          })
        ),
      ]);
    },
    []
  );

  // Track dirty state whenever title or files change relative to last saved snapshot
  useEffect(() => {
    if (!project || project.id === 'unsaved-local' || project.id === 'local') {
      setSaveStatus('unsaved');
      return;
    }
    if (saving) return;
    if (currentSignature !== lastSavedSignatureRef.current) {
      setSaveStatus('unsaved');
    }
  }, [currentSignature, project, saving]);

  // Debounced autosave (2.5s) for existing saved cloud projects
  useEffect(() => {
    if (!user || !isVerified) return;
    if (!project || project.id === 'unsaved-local' || project.id === 'local') return;
    if (currentSignature === lastSavedSignatureRef.current) return;

    const timer = window.setTimeout(async () => {
      setSaveStatus('saving');
      try {
        await persistExistingProject(project, projectTitle, files, previewHtml);
        lastSavedSignatureRef.current = currentSignature;
        setLastSavedAt(new Date().toISOString());
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        setError(err instanceof Error ? err.message : 'Autosave failed.');
      }
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [currentSignature, files, isVerified, persistExistingProject, previewHtml, project, projectTitle, user]);

  const handleSave = async () => {
    if (!user || !isVerified) {
      setError('Sign in with a verified account to save workspace changes to Firestore.');
      return null;
    }
    setSaving(true);
    setSaveStatus('saving');
    setError('');
    setNotice('');
    try {
      if (!project || project.id === 'unsaved-local' || project.id === 'local') {
        const created = await createProjectWithFiles({
          title: projectTitle,
          type: 'code',
          summary: `${files.length} files in Coding Workspace`,
          previewHtml,
          files: files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
        });
        setProject(created.project);
        setFiles(created.files);
        setActiveFileId(created.files[0].id);
        lastSavedSignatureRef.current = JSON.stringify({
          title: projectTitle,
          files: created.files.map((f) => [f.id, f.path, f.content]),
        });
        setLastSavedAt(new Date().toISOString());
        setSaveStatus('saved');
        await createProjectVersion(created.project.id, {
          label: 'Initial Save',
          title: projectTitle,
          summary: `${created.files.length} files in Coding Workspace`,
          previewHtml,
          files: created.files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
        }).catch(() => {});
        setNotice('Saved new coding project to Firestore.');
        return created.project;
      } else {
        await persistExistingProject(project, projectTitle, files, previewHtml);
        lastSavedSignatureRef.current = currentSignature;
        setLastSavedAt(new Date().toISOString());
        setSaveStatus('saved');
        setNotice('All workspace files saved.');
        return project;
      }
    } catch (err) {
      setSaveStatus('error');
      setError(err instanceof Error ? err.message : 'Unable to save project.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreVersion = async (version: ProjectVersionRecord) => {
    const restoredFiles: ProjectFile[] =
      version.files.length > 0
        ? version.files.map((f, idx) => ({
            id: files[idx]?.id ?? `restored-${idx}-${Date.now().toString(36)}`,
            ownerId: user?.uid ?? 'local',
            projectId: project?.id ?? 'local',
            path: f.path,
            language: f.language,
            content: f.content,
          }))
        : files;
    setProjectTitle(version.title);
    setFiles(restoredFiles);
    setActiveFileId(restoredFiles[0].id);
    setSaveStatus('unsaved');
    setNotice(`Restored "${version.label}". Click Save or wait for autosave to persist.`);
  };

  const handlePublish = async () => {
    if (!user || !isVerified) {
      setError('Sign in with a verified account to publish this project.');
      return;
    }
    setPublishing(true);
    setError('');
    try {
      const saved = await handleSave();
      if (!saved) return;
      const slug = await publishWebsiteProject({
        projectId: saved.id,
        title: projectTitle,
        html: previewHtml,
        existingSlug: saved.publishedSlug,
      });
      setPublishedSlug(slug);
      setNotice(`Published live at #/site/${slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publishing failed.');
    } finally {
      setPublishing(false);
    }
  };

  const handleDebug = async () => {
    if (!activeFile) return;
    setDebugging(true);
    setError('');
    setDebugResult(null);
    try {
      const res = await requestCodeDebug({
        code: activeFile.content,
        language: activeFile.language,
        filePath: activeFile.path,
        errorMessage: debugErrorInput.trim() || undefined,
      });
      setDebugResult({
        diagnosis: res.diagnosis,
        issues: res.issues,
        fixedCode: res.fixedCode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Debugging failed.');
    } finally {
      setDebugging(false);
    }
  };

  const handleCodingChat = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const prompt = chatInput.trim();
    setChatInput('');
    setChatMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setChatLoading(true);
    setError('');
    try {
      const res = await sendAiChat({
        message: prompt,
        agentId: 'web',
        modelId: 'gemini-helium',
        history: chatMessages.slice(-6).map((m) => ({ role: m.role, content: m.text })),
        attachment: {
          name: activeFile.path,
          mimeType: 'text/plain',
          textContent: activeFile.content.slice(0, 20000),
        },
      });
      setChatMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI coding chat failed.');
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-white overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-[#E2E8F2] bg-[#F6F8FC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            value={projectTitle}
            onChange={(event) => setProjectTitle(event.target.value)}
            aria-label="Project title"
            className="h-8 px-2.5 rounded-md bg-white border border-[#CBD5E1] text-[13px] font-semibold text-[#0B1220] w-[200px] sm:w-[240px]"
          />
          <SaveStatusBadge status={saveStatus} lastSavedAt={lastSavedAt} errorMessage={error} compact />
          {notice && <span className="text-[12px] text-[#2563EB] truncate">{notice}</span>}
          {error && <span className="text-[12px] text-red-600 truncate">{error}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#0B1220] hover:bg-[#EEF2F8] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            title="View version history and restore previous snapshots"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#0B1220] hover:bg-[#EEF2F8] cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>History</span>
          </button>

          <ExportButtonGroup
            projectId={project && project.id !== 'unsaved-local' && project.id !== 'local' ? project.id : undefined}
            projectTitle={projectTitle}
            projectType="code"
            summary={`${files.length} files in Coding Workspace`}
            previewHtml={previewHtml}
            files={files.map((f) => ({ path: f.path, language: f.language, content: f.content }))}
            onStatusChange={(st) => {
              if (st.phase === 'error') setError(st.message);
              else if (st.phase === 'done') setNotice(st.message);
            }}
          />

          {onInspectInGuardian && (
            <button
              type="button"
              onClick={() =>
                onInspectInGuardian(
                  project ?? {
                    id: 'unsaved-local',
                    ownerId: user?.uid ?? 'guest',
                    title: projectTitle,
                    type: 'code',
                    summary: `${files.length} files from Coding Workspace`,
                    previewHtml,
                    status: 'draft',
                  },
                  files
                )
              }
              title="Analyze project with AI Project Guardian"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#0B1220] hover:bg-[#EFF6FF] cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Guardian</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handlePublish()}
            disabled={publishing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-semibold cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{publishing ? 'Publishing...' : 'Publish'}</span>
          </button>

          {publishedSlug && (
            <button
              type="button"
              onClick={() => onOpenPublishedSite(publishedSlug)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8] text-[12px] font-medium cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Live</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split IDE Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* File Explorer */}
        <aside className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-[#E2E8F2] bg-[#F6F8FC] flex flex-col max-h-[180px] lg:max-h-none">
          <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] border-b border-[#E2E8F2]">
            Files
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {files.map((file) => (
              <div
                key={file.id}
                className={`flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-[12.5px] font-mono ${
                  activeFile.id === file.id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#334155] hover:bg-[#EEF2F8]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveFileId(file.id)}
                  className="flex-1 text-left truncate cursor-pointer"
                >
                  {file.path}
                </button>
                {files.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteFile(file.id)}
                    aria-label={`Delete ${file.path}`}
                    className={`opacity-70 hover:opacity-100 cursor-pointer ${
                      activeFile.id === file.id ? 'text-white' : 'text-[#64748B]'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="p-2 border-t border-[#E2E8F2] flex items-center gap-1">
            <input
              type="text"
              value={newFileName}
              onChange={(event) => setNewFileName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleAddFile();
              }}
              placeholder="file.js"
              className="flex-1 min-w-0 h-8 px-2 rounded bg-white border border-[#CBD5E1] text-[12px] font-mono"
            />
            <button
              type="button"
              onClick={handleAddFile}
              aria-label="Create new file"
              className="h-8 w-8 rounded bg-[#0B1220] text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <FilePlus className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>

        {/* Code Editor */}
        <section className="lg:col-span-5 flex flex-col bg-[#0F172A] min-h-[260px] lg:min-h-0">
          <div className="px-4 py-2 bg-[#1E293B] border-b border-[#334155] flex items-center justify-between text-[12px] font-mono text-[#CBD5E1]">
            <span>{activeFile.path}</span>
            <span className="text-[#94A3B8]">{activeFile.language}</span>
          </div>
          <textarea
            value={activeFile.content}
            onChange={(event) => handleUpdateContent(event.target.value)}
            spellCheck={false}
            aria-label={`Edit ${activeFile.path}`}
            className="flex-1 w-full p-4 bg-[#0F172A] text-[#F1F5F9] font-mono text-[13px] leading-[1.6] resize-none focus:outline-none"
          />
        </section>

        {/* Right Panel: Live Preview / AI Debugger / AI Coding Chat */}
        <section className="lg:col-span-5 flex flex-col border-t lg:border-t-0 lg:border-l border-[#E2E8F2] bg-white min-h-[300px] lg:min-h-0">
          <div className="px-3 py-2 border-b border-[#E2E8F2] bg-[#F6F8FC] flex items-center gap-1">
            {[
              { id: 'preview' as const, label: 'Live Preview', icon: Globe },
              { id: 'debug' as const, label: 'AI Debug', icon: Bug },
              { id: 'chat' as const, label: 'AI Chat', icon: MessageSquare },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium cursor-pointer ${
                    rightTab === tab.id
                      ? 'bg-white text-[#2563EB] shadow-sm border border-[#BFDBFE]'
                      : 'text-[#475569] hover:text-[#0B1220]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {rightTab === 'preview' && (
            <iframe
              title="Live code preview"
              srcDoc={previewHtml}
              sandbox="allow-scripts"
              className="flex-1 w-full bg-white border-0"
            />
          )}

          {rightTab === 'debug' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <p className="text-[13px] text-[#475569]">
                Inspect <span className="font-mono text-[#0B1220]">{activeFile.path}</span> for bugs,
                edge cases, or runtime errors.
              </p>
              <textarea
                rows={3}
                value={debugErrorInput}
                onChange={(event) => setDebugErrorInput(event.target.value)}
                placeholder="Paste an optional error message or behavior issue..."
                className="w-full p-2.5 rounded-lg border border-[#CBD5E1] text-[13px]"
              />
              <button
                type="button"
                onClick={() => void handleDebug()}
                disabled={debugging}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-medium cursor-pointer disabled:opacity-60"
              >
                {debugging ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bug className="w-4 h-4" />}
                <span>{debugging ? 'Analyzing...' : 'Run AI Debugger'}</span>
              </button>

              {debugResult && (
                <div className="space-y-3 p-4 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2]">
                  <h4 className="font-display text-[15px] font-semibold text-[#0B1220]">
                    Diagnosis
                  </h4>
                  <p className="text-[13px] text-[#334155] leading-relaxed">
                    {debugResult.diagnosis}
                  </p>
                  <ul className="list-disc pl-5 text-[12.5px] text-[#475569] space-y-1">
                    {debugResult.issues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      handleUpdateContent(debugResult.fixedCode);
                      setNotice('Applied AI debug fix to editor.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1220] text-white text-[12.5px] font-medium cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Apply Fix to {activeFile.path}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {rightTab === 'chat' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {chatMessages.length === 0 ? (
                  <p className="text-[13px] text-[#64748B]">
                    Ask questions about <span className="font-mono text-[#0B1220]">{activeFile.path}</span>{' '}
                    or request refactors and new features.
                  </p>
                ) : (
                  chatMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-lg text-[13px] whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-[#2563EB] text-white ml-6'
                          : 'bg-[#F6F8FC] border border-[#E2E8F2] text-[#0B1220] mr-4'
                      }`}
                    >
                      {msg.text}
                    </div>
                  ))
                )}
              </div>
              <div className="p-3 border-t border-[#E2E8F2] flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void handleCodingChat();
                  }}
                  placeholder="Ask AI coding assistant..."
                  className="flex-1 h-9 px-3 rounded-lg border border-[#CBD5E1] text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => void handleCodingChat()}
                  disabled={chatLoading || !chatInput.trim()}
                  className="h-9 w-9 rounded-lg bg-[#2563EB] text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <VersionHistoryModal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        projectId={project && project.id !== 'unsaved-local' && project.id !== 'local' ? project.id : null}
        projectTitle={projectTitle}
        projectSummary={`${files.length} files in Coding Workspace`}
        previewHtml={previewHtml}
        files={files.map((f) => ({ path: f.path, language: f.language, content: f.content }))}
        canPersist={Boolean(user && isVerified)}
        onRestoreVersion={handleRestoreVersion}
      />
    </div>
  );
}
