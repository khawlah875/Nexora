import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Globe,
  GripVertical,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { useAuth } from '../context/AuthContext';
import { compileBlocksToHtml } from '../lib/builderCompiler';
import { createProjectWithFiles, publishWebsiteProject } from '../lib/firestoreService';
import { generateStudioArtifact } from '../lib/platformApi';
import type { BuilderBlock } from '../types/platform';

interface VisualBuilderPageProps {
  onOpenPublishedSite: (slug: string) => void;
}

const INITIAL_BLOCKS: BuilderBlock[] = [
  {
    id: 'blk-hero',
    type: 'hero',
    heading: 'Design faster with intelligent building blocks.',
    subheading: 'Launch modern responsive websites directly from a visual canvas or AI prompt.',
    ctaLabel: 'Get Started Free',
    accentStyle: 'light',
    items: [],
  },
  {
    id: 'blk-stats',
    type: 'stats',
    heading: 'Metrics',
    subheading: '',
    ctaLabel: '',
    accentStyle: 'blue',
    items: ['10x | Faster launches', '100% | Exportable source code', 'Zero | Vendor lock-in'],
  },
  {
    id: 'blk-features',
    type: 'features',
    heading: 'Built for modern teams',
    subheading: 'Everything you need to prototype, iterate, and publish globally.',
    ctaLabel: '',
    accentStyle: 'light',
    items: ['Responsive grid layouts', 'Clean electric-blue themes', 'One-click ZIP export', 'Direct web publishing'],
  },
  {
    id: 'blk-cta',
    type: 'cta',
    heading: 'Ready to ship your next site?',
    subheading: 'Publish straight from NEXORA or download your clean HTML source bundle.',
    ctaLabel: 'Launch Now',
    accentStyle: 'ink',
    items: [],
  },
];

const BLOCK_TEMPLATES: Record<BuilderBlock['type'], Omit<BuilderBlock, 'id'>> = {
  hero: {
    type: 'hero',
    heading: 'Your headline goes here',
    subheading: 'Summarize your core value proposition in one crisp sentence.',
    ctaLabel: 'Start Now',
    accentStyle: 'light',
    items: [],
  },
  features: {
    type: 'features',
    heading: 'Core capabilities',
    subheading: 'Highlight the three or four strongest reasons customers choose you.',
    ctaLabel: '',
    accentStyle: 'light',
    items: ['Fast onboarding', 'Secure architecture', 'Real-time previews'],
  },
  split: {
    type: 'split',
    heading: 'Structured for clarity',
    subheading: 'Pair a clear narrative on the left with concrete proof points on the right.',
    ctaLabel: 'Learn More',
    accentStyle: 'light',
    items: ['Automated workflows', 'Cross-device responsiveness', 'Direct cloud export'],
  },
  stats: {
    type: 'stats',
    heading: 'Key figures',
    subheading: '',
    ctaLabel: '',
    accentStyle: 'blue',
    items: ['45k+ | Active users', '99.9% | Uptime target', '24/7 | Global delivery'],
  },
  cta: {
    type: 'cta',
    heading: 'Turn your concept into a live site.',
    subheading: 'Start free and export your code anytime.',
    ctaLabel: 'Get Started',
    accentStyle: 'blue',
    items: [],
  },
  footer: {
    type: 'footer',
    heading: 'NEXORA Site',
    subheading: 'Built with the Visual Builder.',
    ctaLabel: '',
    accentStyle: 'light',
    items: [],
  },
};

export function VisualBuilderPage({ onOpenPublishedSite }: VisualBuilderPageProps) {
  const { user, isVerified } = useAuth();
  const [siteTitle, setSiteTitle] = useState('NEXORA Visual Site');
  const [mode, setMode] = useState<'drag' | 'ai'>('drag');
  const [blocks, setBlocks] = useState<BuilderBlock[]>(INITIAL_BLOCKS);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_BLOCKS[0].id);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiHtml, setAiHtml] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);

  const selectedBlock = blocks.find((b) => b.id === selectedId) ?? blocks[0];
  const compiledHtml = useMemo(() => compileBlocksToHtml(siteTitle, blocks), [siteTitle, blocks]);
  const activeHtml = mode === 'ai' && aiHtml ? aiHtml : compiledHtml;

  const moveBlock = (from: number, to: number) => {
    if (to < 0 || to >= blocks.length || from === to) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
  };

  const addBlock = (type: BuilderBlock['type']) => {
    const created: BuilderBlock = {
      id: `blk-${Date.now().toString(36)}`,
      ...BLOCK_TEMPLATES[type],
    };
    setBlocks((prev) => [...prev, created]);
    setSelectedId(created.id);
    setMode('drag');
  };

  const updateSelected = (patch: Partial<BuilderBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === selectedId ? { ...b, ...patch } : b)));
  };

  const deleteBlock = (id: string) => {
    if (blocks.length <= 1) return;
    const next = blocks.filter((b) => b.id !== id);
    setBlocks(next);
    if (selectedId === id) setSelectedId(next[0].id);
  };

  const handleGeneratePromptSite = async () => {
    if (!aiPrompt.trim()) return;
    setGenerating(true);
    setError('');
    setNotice('');
    try {
      const res = await generateStudioArtifact({
        prompt: aiPrompt.trim(),
        type: 'web',
        title: siteTitle,
      });
      setAiHtml(res.previewHtml);
      setSiteTitle(res.title || siteTitle);
      setNotice('AI website generated. Edit with Visual Blocks or publish directly.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!user || !isVerified) {
      setError('Sign in with a verified account to save visual builder sites.');
      return null;
    }
    setSaving(true);
    setError('');
    try {
      const created = await createProjectWithFiles({
        title: siteTitle,
        type: 'web',
        summary: mode === 'ai' ? 'AI-generated visual site' : `${blocks.length} visual blocks`,
        previewHtml: activeHtml,
        files: [{ path: 'index.html', language: 'html', content: activeHtml }],
      });
      setNotice('Saved site to your dashboard.');
      return created.project;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!user || !isVerified) {
      setError('Sign in with a verified account to publish websites.');
      return;
    }
    setPublishing(true);
    setError('');
    try {
      const saved = await handleSave();
      if (!saved) return;
      const slug = await publishWebsiteProject({
        projectId: saved.id,
        title: siteTitle,
        html: activeHtml,
      });
      setPublishedSlug(slug);
      setNotice(`Published live at #/site/${slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publishing failed.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-white overflow-hidden">
      {/* Top Toolbar */}
      <div className="px-4 py-2.5 border-b border-[#E2E8F2] bg-[#F6F8FC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={siteTitle}
            onChange={(event) => setSiteTitle(event.target.value)}
            className="h-8 px-2.5 rounded-md bg-white border border-[#CBD5E1] text-[13px] font-semibold text-[#0B1220] w-[180px]"
          />
          <div className="inline-flex p-0.5 rounded-lg bg-white border border-[#CBD5E1]">
            <button
              type="button"
              onClick={() => setMode('drag')}
              className={`px-3 py-1 rounded-md text-[12px] font-medium cursor-pointer ${
                mode === 'drag' ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
              }`}
            >
              Drag & Drop
            </button>
            <button
              type="button"
              onClick={() => setMode('ai')}
              className={`px-3 py-1 rounded-md text-[12px] font-medium cursor-pointer ${
                mode === 'ai' ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
              }`}
            >
              AI Prompt
            </button>
          </div>
          {notice && <span className="text-[12px] text-[#2563EB]">{notice}</span>}
          {error && <span className="text-[12px] text-red-600">{error}</span>}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
          <ExportButtonGroup
            compact
            projectTitle={siteTitle}
            projectType="web"
            previewHtml={activeHtml}
            files={[{ path: 'index.html', language: 'html', content: activeHtml }]}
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
              <span>View</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split Builder */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E2E8F2] bg-[#F6F8FC] overflow-y-auto p-4 space-y-5">
          {mode === 'ai' ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
                  AI Prompt Builder
                </h3>
                <p className="mt-1 text-[12.5px] text-[#64748B]">
                  Describe the entire page layout, tone, and sections. NEXORA builds a complete
                  previewable site.
                </p>
              </div>
              <textarea
                rows={5}
                value={aiPrompt}
                onChange={(event) => setAiPrompt(event.target.value)}
                placeholder="Build a sleek white and electric blue product page for a cloud API monitoring tool with pricing and FAQ..."
                className="w-full p-3 rounded-lg bg-white border border-[#CBD5E1] text-[13.5px]"
              />
              <button
                type="button"
                onClick={() => void handleGeneratePromptSite()}
                disabled={generating || !aiPrompt.trim()}
                className="w-full h-10 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{generating ? 'Building...' : 'Generate Site'}</span>
              </button>
            </div>
          ) : (
            <>
              <div>
                <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                  Add Section
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(['hero', 'features', 'split', 'stats', 'cta', 'footer'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => addBlock(t)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white border border-[#CBD5E1] hover:border-[#2563EB] text-[12px] font-medium text-[#334155] capitalize cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{t}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                  Page Blocks (Drag to Reorder)
                </h3>
                <div className="space-y-2">
                  {blocks.map((block, idx) => (
                    <div
                      key={block.id}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null) moveBlock(dragIndex, idx);
                        setDragIndex(null);
                      }}
                      onClick={() => setSelectedId(block.id)}
                      className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        selectedBlock.id === block.id
                          ? 'bg-white border-[#2563EB] shadow-sm'
                          : 'bg-white border-[#E2E8F2] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="w-4 h-4 text-[#94A3B8] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono uppercase text-[#2563EB]">
                            {block.type}
                          </div>
                          <div className="text-[13px] font-medium text-[#0B1220] truncate">
                            {block.heading}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveBlock(idx, idx - 1);
                          }}
                          aria-label="Move up"
                          className="p-1 text-[#64748B] hover:text-[#0B1220] cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveBlock(idx, idx + 1);
                          }}
                          aria-label="Move down"
                          className="p-1 text-[#64748B] hover:text-[#0B1220] cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteBlock(block.id);
                          }}
                          aria-label="Delete block"
                          className="p-1 text-[#94A3B8] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedBlock && (
                <div className="p-4 rounded-xl bg-white border border-[#E2E8F2] space-y-3">
                  <h3 className="text-[13px] font-semibold text-[#0B1220] capitalize">
                    Edit {selectedBlock.type} Block
                  </h3>
                  <div>
                    <label className="block text-[12px] text-[#64748B] mb-1">Heading</label>
                    <input
                      type="text"
                      value={selectedBlock.heading}
                      onChange={(e) => updateSelected({ heading: e.target.value })}
                      className="w-full h-9 px-2.5 rounded border border-[#CBD5E1] text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#64748B] mb-1">Subheading</label>
                    <textarea
                      rows={2}
                      value={selectedBlock.subheading}
                      onChange={(e) => updateSelected({ subheading: e.target.value })}
                      className="w-full p-2 rounded border border-[#CBD5E1] text-[13px]"
                    />
                  </div>
                  {(selectedBlock.type === 'hero' ||
                    selectedBlock.type === 'split' ||
                    selectedBlock.type === 'cta') && (
                    <div>
                      <label className="block text-[12px] text-[#64748B] mb-1">Button label</label>
                      <input
                        type="text"
                        value={selectedBlock.ctaLabel}
                        onChange={(e) => updateSelected({ ctaLabel: e.target.value })}
                        className="w-full h-9 px-2.5 rounded border border-[#CBD5E1] text-[13px]"
                      />
                    </div>
                  )}
                  {(selectedBlock.type === 'features' ||
                    selectedBlock.type === 'stats' ||
                    selectedBlock.type === 'split') && (
                    <div>
                      <label className="block text-[12px] text-[#64748B] mb-1">
                        Items (one per line)
                      </label>
                      <textarea
                        rows={3}
                        value={selectedBlock.items.join('\n')}
                        onChange={(e) =>
                          updateSelected({
                            items: e.target.value.split('\n').filter((line) => line.trim().length > 0),
                          })
                        }
                        className="w-full p-2 rounded border border-[#CBD5E1] text-[12.5px] font-mono"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-[12px] text-[#64748B] mb-1">Surface theme</label>
                    <div className="flex gap-1.5">
                      {(['light', 'blue', 'ink'] as const).map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() => updateSelected({ accentStyle: style })}
                          className={`flex-1 py-1.5 rounded text-[12px] capitalize border cursor-pointer ${
                            selectedBlock.accentStyle === style
                              ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] font-medium'
                              : 'border-[#E2E8F2] text-[#475569]'
                          }`}
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </aside>

        {/* Live Canvas */}
        <section className="lg:col-span-8 bg-[#EEF2F8] p-4 overflow-hidden flex flex-col">
          <div className="flex-1 bg-white rounded-xl border border-[#CBD5E1] shadow-sm overflow-hidden">
            <iframe
              title="Visual builder live preview"
              srcDoc={activeHtml}
              sandbox="allow-scripts"
              className="w-full h-full border-0 min-h-[420px]"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
