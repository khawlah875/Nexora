import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  Plus,
  Presentation,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { useAuth } from '../context/AuthContext';
import { generatePresentationDeck, improvePresentationSlide } from '../lib/platformApi';
import {
  PRESENTATION_THEMES,
  exportPresentationAsPdf,
  exportPresentationAsPptx,
} from '../lib/presentationExport';
import { presentationStorage } from '../lib/studioStorage';
import type {
  PresentationDeck,
  PresentationLayoutStyle,
  PresentationSlide,
  PresentationThemeId,
  SlideLayoutKind,
} from '../types/platform';

const SLIDE_COUNTS = [5, 8, 10, 12];
const MAX_DOC_BYTES = 120 * 1024;

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function PresentationMakerPage() {
  const { user } = useAuth();
  const ownerId = user?.uid || 'guest';
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const [savedDecks, setSavedDecks] = useState<PresentationDeck[]>(() =>
    presentationStorage.list(ownerId)
  );
  const [deck, setDeck] = useState<PresentationDeck | null>(null);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  // Generation controls
  const [prompt, setPrompt] = useState('');
  const [sourceDocName, setSourceDocName] = useState('');
  const [sourceDocText, setSourceDocText] = useState('');
  const [theme, setTheme] = useState<PresentationThemeId>('electric-blue');
  const [layoutStyle, setLayoutStyle] = useState<PresentationLayoutStyle>('balanced');
  const [slideCount, setSlideCount] = useState(8);

  // AI slide improvement
  const [improveInstruction, setImproveInstruction] = useState('');

  const [loading, setLoading] = useState(false);
  const [improving, setImproving] = useState(false);
  const [exporting, setExporting] = useState<'pptx' | 'pdf' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const activeSlide = useMemo(
    () => (deck ? deck.slides[activeSlideIdx] ?? deck.slides[0] ?? null : null),
    [deck, activeSlideIdx]
  );

  const themePalette = deck
    ? PRESENTATION_THEMES[deck.theme] ?? PRESENTATION_THEMES['electric-blue']
    : PRESENTATION_THEMES[theme];

  const handleUploadDoc = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (file.size > MAX_DOC_BYTES) {
      setError('Uploaded document must be smaller than 120 KB.');
      return;
    }
    try {
      const text = await file.text();
      setSourceDocName(file.name);
      setSourceDocText(text);
      setNotice(`Loaded source document: ${file.name}`);
    } catch {
      setError('Could not read the selected document.');
    }
  };

  const handleGenerate = async () => {
    setError('');
    setNotice('');
    if (!prompt.trim() && !sourceDocText.trim()) {
      setError('Enter a presentation topic or upload a source document.');
      return;
    }
    setLoading(true);
    try {
      const generated = await generatePresentationDeck({
        prompt: prompt.trim() || `Create a presentation summarizing ${sourceDocName}`,
        sourceDocument: sourceDocText || undefined,
        theme,
        layoutStyle,
        slideCount,
      });
      const now = new Date().toISOString();
      const nextDeck: PresentationDeck = {
        ...generated,
        id: makeId('deck'),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      setDeck(nextDeck);
      setActiveSlideIdx(0);
      setSavedDecks(presentationStorage.save(nextDeck));
      setNotice(`Generated ${nextDeck.slides.length}-slide deck and saved locally.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Presentation generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDeck = () => {
    if (!deck) return;
    setSavedDecks(presentationStorage.save(deck));
    setNotice('Presentation saved.');
  };

  const handleDeleteSaved = (id: string) => {
    setSavedDecks(presentationStorage.remove(ownerId, id));
    if (deck?.id === id) {
      setDeck(null);
      setActiveSlideIdx(0);
    }
  };

  const updateSlide = (patch: Partial<PresentationSlide>) => {
    if (!deck || !activeSlide) return;
    setDeck({
      ...deck,
      slides: deck.slides.map((s, idx) => (idx === activeSlideIdx ? { ...s, ...patch } : s)),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddSlide = () => {
    if (!deck) return;
    const newSlide: PresentationSlide = {
      id: makeId('slide'),
      layout: 'bullets',
      title: 'New Slide Title',
      subtitle: 'Supporting context',
      bullets: ['Key point one', 'Key point two', 'Key point three'],
      speakerNotes: '',
    };
    const nextSlides = [...deck.slides, newSlide];
    setDeck({ ...deck, slides: nextSlides, updatedAt: new Date().toISOString() });
    setActiveSlideIdx(nextSlides.length - 1);
  };

  const handleDeleteSlide = (idx: number) => {
    if (!deck || deck.slides.length <= 1) return;
    const nextSlides = deck.slides.filter((_, i) => i !== idx);
    setDeck({ ...deck, slides: nextSlides, updatedAt: new Date().toISOString() });
    setActiveSlideIdx(Math.max(0, Math.min(activeSlideIdx, nextSlides.length - 1)));
  };

  const handleMoveSlide = (idx: number, dir: -1 | 1) => {
    if (!deck) return;
    const target = idx + dir;
    if (target < 0 || target >= deck.slides.length) return;
    const next = [...deck.slides];
    const temp = next[idx];
    next[idx] = next[target];
    next[target] = temp;
    setDeck({ ...deck, slides: next, updatedAt: new Date().toISOString() });
    setActiveSlideIdx(target);
  };

  const handleAiImprove = async (instruction: string) => {
    if (!deck || !activeSlide || !instruction.trim()) return;
    setError('');
    setNotice('');
    setImproving(true);
    try {
      const res = await improvePresentationSlide({
        deckTitle: deck.title,
        slide: activeSlide,
        instruction: instruction.trim(),
      });
      updateSlide(res.slide);
      setImproveInstruction('');
      setNotice(`Slide updated with ${res.modelUsed}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not improve slide.');
    } finally {
      setImproving(false);
    }
  };

  const handleExport = async (format: 'pptx' | 'pdf') => {
    if (!deck) return;
    setError('');
    setExporting(format);
    try {
      const filename =
        format === 'pptx'
          ? await exportPresentationAsPptx(deck)
          : await exportPresentationAsPdf(deck);
      setNotice(`Exported ${filename}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 animate-nexora-in">
      {/* Generation Bar */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Presentation className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[#0B1220]">
                AI Presentation Maker
              </h2>
              <p className="text-[12.5px] text-[#64748B]">
                Generate editable slide decks from prompts or documents and export PPTX / PDF
              </p>
            </div>
          </div>

          {deck && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveDeck}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Save</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExport('pptx')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-semibold disabled:opacity-60 cursor-pointer"
              >
                {exporting === 'pptx' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Export PPTX</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExport('pdf')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium disabled:opacity-60 cursor-pointer"
              >
                {exporting === 'pdf' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                )}
                <span>Export PDF</span>
              </button>
              <ExportButtonGroup
                compact
                projectTitle={deck.title}
                projectType="presentation"
                summary={deck.subtitle}
                deck={deck}
                files={[
                  {
                    path: 'presentation.json',
                    language: 'json',
                    content: JSON.stringify(deck, null, 2),
                  },
                ]}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your presentation topic, goal, and audience..."
            className="lg:col-span-5 rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-[13.5px] focus:outline-none focus:border-[#2563EB]"
          />
          <select
            value={theme}
            onChange={(e) => {
              const nextTheme = e.target.value as PresentationThemeId;
              setTheme(nextTheme);
              if (deck) setDeck({ ...deck, theme: nextTheme });
            }}
            className="lg:col-span-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
          >
            {(Object.keys(PRESENTATION_THEMES) as PresentationThemeId[]).map((tid) => (
              <option key={tid} value={tid}>
                {PRESENTATION_THEMES[tid].name}
              </option>
            ))}
          </select>
          <select
            value={layoutStyle}
            onChange={(e) => setLayoutStyle(e.target.value as PresentationLayoutStyle)}
            className="lg:col-span-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
          >
            <option value="balanced">Balanced</option>
            <option value="visual">Visual</option>
            <option value="data">Data-Focused</option>
          </select>
          <select
            value={slideCount}
            onChange={(e) => setSlideCount(Number(e.target.value))}
            className="lg:col-span-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-[13px]"
          >
            {SLIDE_COUNTS.map((n) => (
              <option key={n} value={n}>
                {n} slides
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate()}
            className="lg:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'Creating...' : 'Generate Deck'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <div className="flex items-center gap-2">
            <input
              ref={docInputRef}
              type="file"
              accept=".txt,.md,.csv,.json"
              onChange={(e) => void handleUploadDoc(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => docInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E2E8F2] bg-[#F6F8FC] hover:bg-[#EEF2F8] text-[#334155] font-medium cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>{sourceDocName ? `Source: ${sourceDocName}` : 'Attach Document (.txt/.md/.csv/.json)'}</span>
            </button>
            {sourceDocName && (
              <button
                type="button"
                onClick={() => {
                  setSourceDocName('');
                  setSourceDocText('');
                  if (docInputRef.current) docInputRef.current.value = '';
                }}
                className="text-[#64748B] hover:text-red-600 cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>

          {savedDecks.length > 0 && (
            <div className="flex items-center gap-2">
              <FolderOpen className="w-3.5 h-3.5 text-[#64748B]" />
              <select
                value={deck?.id || ''}
                onChange={(e) => {
                  const found = savedDecks.find((d) => d.id === e.target.value);
                  if (found) {
                    setDeck(found);
                    setTheme(found.theme);
                    setActiveSlideIdx(0);
                  }
                }}
                className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12px]"
              >
                <option value="">Open saved deck ({savedDecks.length})</option>
                {savedDecks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.slides.length} slides)
                  </option>
                ))}
              </select>
              {deck && (
                <button
                  type="button"
                  onClick={() => handleDeleteSaved(deck.id)}
                  title="Delete saved deck"
                  className="p-1 text-[#94A3B8] hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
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

      {/* Main Editor */}
      {!deck || !activeSlide ? (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-12 text-center space-y-2">
          <Presentation className="w-8 h-8 text-[#2563EB] mx-auto opacity-80" />
          <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
            Build your next presentation in minutes
          </h3>
          <p className="text-[13.5px] text-[#64748B] max-w-[480px] mx-auto">
            Enter a prompt or attach notes above, select your visual theme and slide count, and
            export editable PowerPoint (.pptx) or PDF decks.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Slide Rail */}
          <div className="lg:col-span-3 bg-white border border-[#E2E8F2] rounded-xl p-3 space-y-2 max-h-[680px] overflow-y-auto">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-[12px] font-semibold text-[#0B1220]">
                Slides ({deck.slides.length})
              </span>
              <button
                type="button"
                onClick={handleAddSlide}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#EFF6FF] text-[#2563EB] text-[11.5px] font-semibold hover:bg-[#DBEAFE] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>
            {deck.slides.map((s, idx) => (
              <div
                key={s.id}
                onClick={() => setActiveSlideIdx(idx)}
                className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  idx === activeSlideIdx
                    ? 'border-[#2563EB] bg-[#EFF6FF]'
                    : 'border-[#E2E8F2] bg-[#F6F8FC] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10.5px] text-[#64748B] mb-1">
                  <span className="font-mono">
                    {idx + 1}. {s.layout}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveSlide(idx, -1);
                      }}
                      className="p-0.5 hover:text-[#0B1220] cursor-pointer"
                      aria-label="Move slide up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveSlide(idx, 1);
                      }}
                      className="p-0.5 hover:text-[#0B1220] cursor-pointer"
                      aria-label="Move slide down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSlide(idx);
                      }}
                      className="p-0.5 hover:text-red-600 cursor-pointer"
                      aria-label="Delete slide"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="text-[12.5px] font-semibold text-[#0B1220] truncate">
                  {s.title}
                </div>
              </div>
            ))}
          </div>

          {/* Slide Canvas + Inspector */}
          <div className="lg:col-span-9 space-y-4">
            {/* Live 16:9 Slide Preview */}
            <div
              className="rounded-xl border overflow-hidden shadow-sm aspect-[16/9] p-6 sm:p-10 flex flex-col justify-between"
              style={{
                backgroundColor: `#${themePalette.bg}`,
                borderColor: `#${themePalette.border}`,
                color: `#${themePalette.text}`,
              }}
            >
              <div
                className="w-full h-1.5 -mx-6 -mt-6 sm:-mx-10 sm:-mt-10 mb-4"
                style={{ backgroundColor: `#${themePalette.primary}`, width: 'calc(100% + 5rem)' }}
              />

              <div className="flex-1 flex flex-col justify-center space-y-4 min-h-0 overflow-hidden">
                <div>
                  <h3
                    className={`font-display font-bold leading-tight ${
                      activeSlide.layout === 'title' ? 'text-2xl sm:text-4xl' : 'text-xl sm:text-2xl'
                    }`}
                  >
                    {activeSlide.title}
                  </h3>
                  {activeSlide.subtitle && (
                    <p
                      className="mt-1.5 text-[13px] sm:text-[15px]"
                      style={{ color: `#${themePalette.muted}` }}
                    >
                      {activeSlide.subtitle}
                    </p>
                  )}
                </div>

                {activeSlide.layout === 'metrics' && activeSlide.metrics && activeSlide.metrics.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {activeSlide.metrics.slice(0, 4).map((m, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg border text-center"
                        style={{
                          backgroundColor: `#${themePalette.surface}`,
                          borderColor: `#${themePalette.border}`,
                        }}
                      >
                        <div
                          className="font-display text-lg sm:text-2xl font-bold"
                          style={{ color: `#${themePalette.accent}` }}
                        >
                          {m.value}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: `#${themePalette.muted}` }}>
                          {m.label}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeSlide.layout === 'process' &&
                  activeSlide.diagramSteps &&
                  activeSlide.diagramSteps.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {activeSlide.diagramSteps.slice(0, 5).map((step, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg border text-center text-[12px] font-semibold"
                          style={{
                            backgroundColor: `#${themePalette.surface}`,
                            borderColor: `#${themePalette.primary}`,
                          }}
                        >
                          {i + 1}. {step}
                        </div>
                      ))}
                    </div>
                  )}

                {activeSlide.bullets.length > 0 && (
                  <ul
                    className={`text-[13px] sm:text-[14.5px] space-y-1.5 ${
                      activeSlide.layout === 'two_column' ? 'grid grid-cols-1 sm:grid-cols-2 gap-x-6' : ''
                    }`}
                  >
                    {activeSlide.bullets.slice(0, 6).map((b, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span style={{ color: `#${themePalette.accent}` }}>•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div
                className="pt-3 flex items-center justify-between text-[11px]"
                style={{ color: `#${themePalette.muted}` }}
              >
                <span>{deck.title}</span>
                <span className="font-mono">
                  {activeSlideIdx + 1} / {deck.slides.length}
                </span>
              </div>
            </div>

            {/* Slide Editor + AI Improve */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-8 bg-white border border-[#E2E8F2] rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    value={activeSlide.title}
                    onChange={(e) => updateSlide({ title: e.target.value })}
                    placeholder="Slide title"
                    className="sm:col-span-2 rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-[13px] font-semibold"
                  />
                  <select
                    value={activeSlide.layout}
                    onChange={(e) => updateSlide({ layout: e.target.value as SlideLayoutKind })}
                    className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12.5px]"
                  >
                    <option value="title">Title</option>
                    <option value="bullets">Bullets</option>
                    <option value="two_column">Two Column</option>
                    <option value="metrics">Metrics</option>
                    <option value="process">Process Diagram</option>
                    <option value="closing">Closing</option>
                  </select>
                </div>

                <input
                  value={activeSlide.subtitle || ''}
                  onChange={(e) => updateSlide({ subtitle: e.target.value })}
                  placeholder="Subtitle (optional)"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-[12.5px]"
                />

                <div>
                  <label className="block text-[11.5px] font-semibold text-[#64748B] mb-1">
                    Bullet Points (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={activeSlide.bullets.join('\n')}
                    onChange={(e) =>
                      updateSlide({
                        bullets: e.target.value.split('\n').filter((line) => line.length > 0),
                      })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12.5px]"
                  />
                </div>

                {activeSlide.layout === 'process' && (
                  <div>
                    <label className="block text-[11.5px] font-semibold text-[#64748B] mb-1">
                      Diagram Steps (one per line)
                    </label>
                    <textarea
                      rows={2}
                      value={(activeSlide.diagramSteps || []).join('\n')}
                      onChange={(e) =>
                        updateSlide({
                          diagramSteps: e.target.value.split('\n').filter((line) => line.trim()),
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-[12.5px]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11.5px] font-semibold text-[#64748B] mb-1">
                    Speaker Notes
                  </label>
                  <textarea
                    rows={2}
                    value={activeSlide.speakerNotes || ''}
                    onChange={(e) => updateSlide({ speakerNotes: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-[12px]"
                  />
                </div>
              </div>

              {/* AI Slide Assistant */}
              <div className="md:col-span-4 bg-[#F6F8FC] border border-[#E2E8F2] rounded-xl p-4 space-y-3">
                <div className="text-[13px] font-semibold text-[#0B1220] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#2563EB]" />
                  <span>AI Slide Editor</span>
                </div>
                <div className="space-y-1.5">
                  {[
                    'Sharpen the copy to sound more executive and concise',
                    'Shorten bullet points for cleaner readability',
                    'Add detailed speaker notes for presenting',
                    'Turn this into a clear 4-step process slide',
                  ].map((quick) => (
                    <button
                      key={quick}
                      type="button"
                      disabled={improving}
                      onClick={() => void handleAiImprove(quick)}
                      className="w-full text-left px-3 py-2 rounded-lg border border-[#E2E8F2] bg-white hover:border-[#2563EB] text-[12px] text-[#334155] disabled:opacity-50 cursor-pointer"
                    >
                      {quick}
                    </button>
                  ))}
                </div>
                <div className="pt-2 border-t border-[#E2E8F2] space-y-2">
                  <textarea
                    rows={2}
                    value={improveInstruction}
                    onChange={(e) => setImproveInstruction(e.target.value)}
                    placeholder="Custom edit instruction..."
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12px]"
                  />
                  <button
                    type="button"
                    disabled={improving || !improveInstruction.trim()}
                    onClick={() => void handleAiImprove(improveInstruction)}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12.5px] font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {improving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{improving ? 'Updating...' : 'Apply AI Edit'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
