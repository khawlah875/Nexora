import { useState, type FormEvent } from 'react';
import {
  Code2,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  Loader2,
  Presentation,
  Save,
  Sparkles,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { useAuth } from '../context/AuthContext';
import { createProjectWithFiles, publishWebsiteProject } from '../lib/firestoreService';
import { generateStudioArtifact, type ArtifactApiResult } from '../lib/platformApi';
import type { NexoraProject, ProjectFile, ProjectType } from '../types/platform';

interface StudioPageProps {
  initialType?: ProjectType;
  onOpenInCoder: (project: NexoraProject, files: ProjectFile[]) => void;
  onOpenPublishedSite: (slug: string) => void;
}

const CREATION_TYPES: Array<{ id: ProjectType; label: string; icon: typeof Globe; placeholder: string }> = [
  {
    id: 'web',
    label: 'Website / Web App',
    icon: Globe,
    placeholder: 'Create a responsive landing page for a clean energy startup with hero, features, pricing, and contact section.',
  },
  {
    id: 'design',
    label: 'Design System',
    icon: Layers,
    placeholder: 'Generate a minimalist white and electric blue SaaS design system with typography, spacing, and button specs.',
  },
  {
    id: 'document',
    label: 'Document / Spec',
    icon: FileText,
    placeholder: 'Write a detailed Product Requirements Document for a team task automation workspace.',
  },
  {
    id: 'presentation',
    label: 'Presentation Deck',
    icon: Presentation,
    placeholder: 'Create an 8-slide executive pitch deck for an AI-assisted logistics optimization platform.',
  },
  {
    id: 'code',
    label: 'Code Project',
    icon: Code2,
    placeholder: 'Build an interactive Pomodoro focus timer and session log using clean HTML, CSS, and JavaScript.',
  },
];

export function StudioPage({ initialType, onOpenInCoder, onOpenPublishedSite }: StudioPageProps) {
  const { user, isVerified } = useAuth();
  const [type, setType] = useState<ProjectType>(initialType ?? 'web');
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [artifact, setArtifact] = useState<ArtifactApiResult | null>(null);
  const [savedProject, setSavedProject] = useState<{ project: NexoraProject; files: ProjectFile[] } | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [viewTab, setViewTab] = useState<'preview' | 'files'>('preview');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);

  const currentTypeMeta = CREATION_TYPES.find((item) => item.id === type) ?? CREATION_TYPES[0];

  const handleGenerate = async (event: FormEvent) => {
    event.preventDefault();
    if (!prompt.trim()) return;
    setError('');
    setNotice('');
    setGenerating(true);
    setPublishedSlug(null);
    setSavedProject(null);

    try {
      const result = await generateStudioArtifact({
        prompt: prompt.trim(),
        type,
        title: title.trim() || undefined,
      });
      setArtifact(result);
      setSelectedFileIndex(0);
      setViewTab('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed. Retry shortly.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveProject = async () => {
    if (!artifact) return;
    if (!user || !isVerified) {
      setError('Sign in with a verified account to save projects to Firestore.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await createProjectWithFiles({
        title: artifact.title || title || 'Untitled Project',
        type,
        summary: artifact.summary,
        previewHtml: artifact.previewHtml,
        files: artifact.files,
      });
      setSavedProject(created);
      setNotice('Project saved to your dashboard.');
      return created;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save project.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!artifact) return;
    if (!user || !isVerified) {
      setError('Sign in with a verified account to publish websites.');
      return;
    }
    setPublishing(true);
    setError('');
    try {
      let target = savedProject;
      if (!target) {
        const created = await createProjectWithFiles({
          title: artifact.title || title || 'Untitled Site',
          type,
          summary: artifact.summary,
          previewHtml: artifact.previewHtml,
          files: artifact.files,
        });
        setSavedProject(created);
        target = created;
      }
      const slug = await publishWebsiteProject({
        projectId: target.project.id,
        title: target.project.title,
        html: artifact.previewHtml,
        existingSlug: target.project.publishedSlug,
      });
      setPublishedSlug(slug);
      setNotice(`Published live at #/site/${slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publishing failed.');
    } finally {
      setPublishing(false);
    }
  };

  const handleOpenCoder = async () => {
    if (!artifact) return;
    let target = savedProject;
    if (!target && user && isVerified) {
      target = (await handleSaveProject()) ?? null;
    }
    if (target) {
      onOpenInCoder(target.project, target.files);
    } else {
      const tempProject: NexoraProject = {
        id: 'unsaved-local',
        ownerId: 'guest',
        title: artifact.title,
        type,
        summary: artifact.summary,
        previewHtml: artifact.previewHtml,
        status: 'draft',
      };
      const tempFiles: ProjectFile[] = artifact.files.map((file, idx) => ({
        id: `local-${idx}`,
        ownerId: 'guest',
        projectId: 'unsaved-local',
        path: file.path,
        language: file.language,
        content: file.content,
      }));
      onOpenInCoder(tempProject, tempFiles);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 animate-nexora-in">
      {/* Left Generation Controls */}
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-4 space-y-5 bg-[#F6F8FC] border border-[#E2E8F2] rounded-xl p-5 h-fit"
      >
        <div>
          <label className="block text-[13px] font-semibold text-[#0B1220] mb-2">
            What are you creating?
          </label>
          <div className="grid grid-cols-1 gap-1.5">
            {CREATION_TYPES.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setType(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-medium text-left transition-colors cursor-pointer ${
                    type === item.id
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white border border-[#E2E8F2] text-[#334155] hover:border-[#BFDBFE]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#334155] mb-1.5">
            Project title (optional)
          </label>
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g., NovaPay Landing Page"
            className="w-full h-10 px-3 rounded-lg bg-white border border-[#CBD5E1] text-[14px] text-[#0B1220] focus:border-[#2563EB]"
          />
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#334155] mb-1.5">
            Prompt
          </label>
          <textarea
            rows={5}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={currentTypeMeta.placeholder}
            className="w-full p-3 rounded-lg bg-white border border-[#CBD5E1] text-[13.5px] leading-relaxed text-[#0B1220] focus:border-[#2563EB] resize-y"
          />
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-red-700">
            {error}
          </div>
        )}

        {notice && (
          <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[12.5px] text-[#1D4ED8]">
            {notice}
          </div>
        )}

        <button
          type="submit"
          disabled={generating || !prompt.trim()}
          className="w-full h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Generating...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Generate with AI</span>
            </>
          )}
        </button>
      </form>

      {/* Right Preview / Files Viewport */}
      <div className="lg:col-span-8 flex flex-col bg-white border border-[#E2E8F2] rounded-xl overflow-hidden min-h-[600px]">
        <div className="px-4 py-3 border-b border-[#E2E8F2] bg-[#F6F8FC] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-white border border-[#E2E8F2]">
            <button
              type="button"
              onClick={() => setViewTab('preview')}
              className={`px-3 py-1 rounded-md text-[12.5px] font-medium cursor-pointer ${
                viewTab === 'preview' ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
              }`}
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => setViewTab('files')}
              className={`px-3 py-1 rounded-md text-[12.5px] font-medium cursor-pointer ${
                viewTab === 'files' ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
              }`}
            >
              Source Files ({artifact?.files.length ?? 0})
            </button>
          </div>

          {artifact && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleOpenCoder()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#0B1220] hover:bg-[#EEF2F8] cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Open in Coder</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSaveProject()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium text-[#0B1220] hover:bg-[#EEF2F8] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save'}</span>
              </button>

              <ExportButtonGroup
                projectTitle={artifact.title}
                projectType={type}
                summary={artifact.summary}
                previewHtml={artifact.previewHtml}
                files={artifact.files}
                onStatusChange={(st) => {
                  if (st.phase === 'error') setError(st.message);
                  else if (st.phase === 'done') setNotice(st.message);
                }}
              />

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
                  <span>View Live</span>
                </button>
              )}
            </div>
          )}
        </div>

        {!artifact ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="font-display text-[20px] font-semibold text-[#0B1220]">
              Ready to generate
            </h3>
            <p className="mt-2 text-[14px] text-[#64748B] max-w-[420px]">
              Choose a creation type on the left, enter a prompt, and NEXORA will build a real,
              editable, exportable project you can preview and publish directly.
            </p>
          </div>
        ) : viewTab === 'preview' ? (
          <div className="flex-1 flex flex-col">
            <div className="px-4 py-2.5 bg-white border-b border-[#EEF2F8] flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
              <span className="font-medium text-[#0B1220]">{artifact.title}</span>
              <span className="text-[#64748B] font-mono">
                {artifact.modelUsed}
                {artifact.fallbackUsed ? ' (fallback)' : ''}
              </span>
            </div>
            <iframe
              title={artifact.title}
              srcDoc={artifact.previewHtml}
              sandbox="allow-scripts"
              className="w-full flex-1 min-h-[520px] bg-white border-0"
            />
          </div>
        ) : (
          <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-[520px]">
            <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#E2E8F2] bg-[#F6F8FC] p-3 space-y-1">
              {artifact.files.map((file, idx) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedFileIndex(idx)}
                  className={`w-full text-left px-3 py-2 rounded-md font-mono text-[12px] cursor-pointer truncate ${
                    selectedFileIndex === idx
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#334155] hover:bg-[#EEF2F8]'
                  }`}
                >
                  {file.path}
                </button>
              ))}
            </div>
            <pre className="md:col-span-8 p-4 bg-[#0F172A] text-[#E2E8F0] font-mono text-[12.5px] leading-relaxed overflow-auto">
              <code>{artifact.files[selectedFileIndex]?.content ?? ''}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
