import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Download,
  FolderArchive,
  FolderOpen,
  Gamepad2,
  Image as ImageIcon,
  Loader2,
  Play,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { ProUpgradePrompt } from '../components/ProUpgradePrompt';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import { sanitizeSvgMarkup } from '../lib/brandExport';
import { exportProjectZip } from '../lib/exportService';
import { generatePlayableGame } from '../lib/platformApi';
import { gameStorage } from '../lib/studioStorage';
import type { GameConfigSpec, GameProjectRecord } from '../types/platform';

const GENRES: Array<{ value: GameProjectRecord['genre']; label: string }> = [
  { value: 'arcade', label: 'Arcade' },
  { value: 'shooter', label: 'Space Shooter' },
  { value: 'catcher', label: 'Catcher' },
  { value: 'runner', label: 'Endless Runner' },
  { value: 'puzzle', label: 'Puzzle' },
  { value: 'platformer', label: 'Platformer' },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Safely injects live game configuration JSON into the sandboxed HTML document
 * while escaping `<` so it can never prematurely terminate a `<script>` tag.
 */
function injectGameConfig(rawHtml: string, config: GameConfigSpec): string {
  const safeJson = JSON.stringify(config).replace(/</g, '\\u003c');
  const patch = `<script>window.__NEXORA_GAME_CONFIG__ = ${safeJson};</script>\n`;
  if (/<script\b/i.test(rawHtml)) {
    return rawHtml.replace(/<script\b/i, `${patch}<script`);
  }
  if (/<\/head>/i.test(rawHtml)) {
    return rawHtml.replace(/<\/head>/i, `${patch}</head>`);
  }
  return `${patch}${rawHtml}`;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function GameStudioPage() {
  const { user } = useAuth();
  const { canAccessFeature } = usePlatform();
  const ownerId = user?.uid || 'guest';

  const [savedGames, setSavedGames] = useState<GameProjectRecord[]>(() =>
    gameStorage.list(ownerId)
  );
  const [game, setGame] = useState<GameProjectRecord | null>(null);
  const [activeTab, setActiveTab] = useState<'play' | 'customize' | 'assets' | 'code'>('play');
  const [reloadNonce, setReloadNonce] = useState(0);

  // Generator inputs
  const [prompt, setPrompt] = useState('');
  const [genre, setGenre] = useState<GameProjectRecord['genre']>('arcade');
  const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard'>('normal');
  const [primaryColor, setPrimaryColor] = useState('#2563EB');

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const configuredHtml = useMemo(() => {
    if (!game) return '';
    return injectGameConfig(game.gameHtml, game.config);
  }, [game]);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('Describe the game idea, objective, and theme first.');
      return;
    }
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const idToken = user ? await user.getIdToken().catch(() => undefined) : undefined;
      const res = await generatePlayableGame(
        {
          prompt: prompt.trim(),
          genre,
          difficulty,
          primaryColor,
        },
        idToken
      );
      const now = new Date().toISOString();
      const next: GameProjectRecord = {
        ...res,
        id: makeId('game'),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      setGame(next);
      setActiveTab('play');
      setReloadNonce((n) => n + 1);
      setSavedGames(gameStorage.save(next));
      setNotice(`Generated playable ${next.genre} game "${next.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Game generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const updateConfig = (patch: Partial<GameConfigSpec>) => {
    if (!game) return;
    setGame({ ...game, config: { ...game.config, ...patch }, updatedAt: new Date().toISOString() });
  };

  const handleSave = () => {
    if (!game) return;
    setSavedGames(gameStorage.save(game));
    setNotice('Game saved locally.');
  };

  const handleExportZip = async () => {
    if (!game) return;
    setExporting(true);
    setError('');
    try {
      await exportProjectZip(game.title || 'nexora-game', [
        { path: 'index.html', content: configuredHtml },
        { path: 'game-config.json', content: JSON.stringify(game.config, null, 2) },
        ...game.assets.map((asset, i) => ({
          path: `assets/${i + 1}-${asset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`,
          content: sanitizeSvgMarkup(asset.svgMarkup),
        })),
        {
          path: 'README.md',
          content: `# ${game.title}\n\n${game.description}\n\n## Controls\n${game.controls}\n\nOpen \`index.html\` in any modern browser to play.`,
        },
      ]);
      setNotice('Exported game ZIP package.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ZIP export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 animate-nexora-in">
      {!canAccessFeature('game_studio') && (
        <ProUpgradePrompt
          compact
          featureName="AI Game Studio Generator"
          description="Upgrade to NEXORA Pro to generate custom playable games with AI. Built-in games (Relay Drift, Sunward Spire, Emerald Trick) remain free."
        />
      )}
      {/* Generator Bar */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Gamepad2 className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[#0B1220]">
                NEXORA AI Game Studio
              </h2>
              <p className="text-[12.5px] text-[#64748B]">
                Build, customize, playtest, and export playable 2D HTML5 games
              </p>
            </div>
          </div>

          {game && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    `${game.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'game'}.html`,
                    configuredHtml,
                    'text/html'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Single HTML</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportZip()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-semibold disabled:opacity-60 cursor-pointer"
              >
                <FolderArchive className="w-3.5 h-3.5" />
                <span>{exporting ? 'Packing...' : 'Export ZIP'}</span>
              </button>
              <ExportButtonGroup
                compact
                projectTitle={game.title}
                projectType="game"
                summary={game.description}
                previewHtml={configuredHtml}
                files={[
                  { path: 'index.html', language: 'html', content: configuredHtml },
                  {
                    path: 'game-config.json',
                    language: 'json',
                    content: JSON.stringify(game.config, null, 2),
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
            placeholder="e.g. Meteor dodge arcade game where a blue starship collects energy orbs..."
            className="lg:col-span-5 rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-[13.5px] focus:outline-none focus:border-[#2563EB]"
          />
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value as GameProjectRecord['genre'])}
            className="lg:col-span-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
          >
            {GENRES.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'easy' | 'normal' | 'hard')}
            className="lg:col-span-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
          >
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
            <option value="hard">Hard</option>
          </select>
          <div className="lg:col-span-1 flex items-center gap-2 rounded-lg border border-[#CBD5E1] px-2.5 bg-white">
            <input
              type="color"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              aria-label="Primary game color"
              className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
            />
            <span className="text-[11px] font-mono text-[#64748B] hidden xl:inline">Color</span>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate()}
            className="lg:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'Building...' : 'Build Game'}</span>
          </button>
        </div>

        {savedGames.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <FolderOpen className="w-3.5 h-3.5 text-[#64748B]" />
            <select
              value={game?.id || ''}
              onChange={(e) => {
                const found = savedGames.find((g) => g.id === e.target.value);
                if (found) {
                  setGame(found);
                  setReloadNonce((n) => n + 1);
                }
              }}
              className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12px]"
            >
              <option value="">Open saved game ({savedGames.length})</option>
              {savedGames.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.genre})
                </option>
              ))}
            </select>
            {game && (
              <button
                type="button"
                onClick={() => {
                  setSavedGames(gameStorage.remove(ownerId, game.id));
                  setGame(null);
                }}
                className="p-1 text-[#94A3B8] hover:text-red-600 cursor-pointer"
                title="Delete saved game"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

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

      {/* Empty State */}
      {!game && !loading && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-12 text-center space-y-2">
          <Gamepad2 className="w-8 h-8 text-[#2563EB] mx-auto opacity-80" />
          <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
            Ready to build a playable game
          </h3>
          <p className="text-[13.5px] text-[#64748B] max-w-[500px] mx-auto">
            Describe a concept above to generate a live 2D HTML5 canvas game with keyboard & touch
            controls, live configuration sliders, SVG sprites, and full source export.
          </p>
        </div>
      )}

      {loading && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-12 text-center space-y-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#2563EB] mx-auto" />
          <div className="font-display text-[16px] font-semibold text-[#0B1220]">
            Coding game loop, collision physics & SVG sprites...
          </div>
        </div>
      )}

      {game && !loading && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
          {/* Tabs Header */}
          <div className="px-4 py-3 border-b border-[#E2E8F2] bg-[#F6F8FC] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">{game.title}</h3>
              <p className="text-[12px] text-[#64748B]">{game.controls}</p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex p-0.5 rounded-lg bg-white border border-[#E2E8F2]">
                {([
                  { id: 'play', label: 'Play Preview', icon: Play },
                  { id: 'customize', label: 'Customize', icon: Sliders },
                  { id: 'assets', label: 'Assets', icon: ImageIcon },
                  { id: 'code', label: 'Code', icon: Code2 },
                ] as const).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium cursor-pointer ${
                        activeTab === t.id ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t.label}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                title="Restart preview"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[12px] font-medium hover:bg-[#EFF6FF] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Restart</span>
              </button>
            </div>
          </div>

          {activeTab === 'play' && (
            <div className="bg-[#0B1220] p-3">
              <iframe
                key={`${game.id}-${reloadNonce}`}
                title={`${game.title} playable preview`}
                sandbox="allow-scripts"
                srcDoc={configuredHtml}
                className="w-full h-[560px] rounded-lg border border-slate-700 bg-[#0B1220]"
              />
            </div>
          )}

          {activeTab === 'customize' && (
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    Player Name
                  </label>
                  <input
                    value={game.config.playerName}
                    onChange={(e) => updateConfig({ playerName: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    Level Title
                  </label>
                  <input
                    value={game.config.levelTitle}
                    onChange={(e) => updateConfig({ levelTitle: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                      Speed ({game.config.speed})
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={0.5}
                      value={game.config.speed}
                      onChange={(e) => updateConfig({ speed: Number(e.target.value) })}
                      className="w-full accent-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                      Lives ({game.config.lives})
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={9}
                      value={game.config.lives}
                      onChange={(e) => updateConfig({ lives: Number(e.target.value) })}
                      className="w-full accent-[#2563EB]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { key: 'playerColor', label: 'Player Color' },
                      { key: 'enemyColor', label: 'Enemy Color' },
                      { key: 'accentColor', label: 'Accent Color' },
                      { key: 'bgColor', label: 'Background' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] text-[12.5px]"
                    >
                      <span className="text-[#334155]">{item.label}</span>
                      <input
                        type="color"
                        value={game.config[item.key]}
                        onChange={(e) => updateConfig({ [item.key]: e.target.value })}
                        className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                      />
                    </label>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-[13px] text-[#334155]">
                  <input
                    type="checkbox"
                    checked={game.config.soundEnabled}
                    onChange={(e) => updateConfig({ soundEnabled: e.target.checked })}
                  />
                  <span>Enable Web Audio sound effects</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setReloadNonce((n) => n + 1);
                    setActiveTab('play');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Apply & Playtest</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'assets' && (
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {game.assets.length === 0 ? (
                <p className="text-[13px] text-[#64748B] col-span-full text-center py-8">
                  No separate SVG sprites included for this game.
                </p>
              ) : (
                game.assets.map((asset) => {
                  const safeSvg = sanitizeSvgMarkup(asset.svgMarkup);
                  const imgSrc = `data:image/svg+xml;utf8,${encodeURIComponent(safeSvg)}`;
                  return (
                    <div
                      key={asset.id}
                      className="border border-[#E2E8F2] rounded-xl p-4 bg-[#F6F8FC] flex flex-col items-center gap-3"
                    >
                      <div className="w-24 h-24 rounded-lg bg-white border border-[#E2E8F2] flex items-center justify-center p-2">
                        <img src={imgSrc} alt={asset.name} className="w-full h-full object-contain" />
                      </div>
                      <div className="text-center">
                        <div className="text-[13px] font-semibold text-[#0B1220]">{asset.name}</div>
                        <div className="text-[11px] uppercase font-mono text-[#64748B]">{asset.kind}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          downloadFile(
                            `${asset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'sprite'}.svg`,
                            safeSvg,
                            'image/svg+xml'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#CBD5E1] bg-white text-[11.5px] font-medium cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>SVG</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'code' && (
            <textarea
              value={game.gameHtml}
              onChange={(e) => setGame({ ...game, gameHtml: e.target.value })}
              spellCheck={false}
              className="w-full min-h-[540px] p-4 bg-[#0B1220] text-[#E2E8F0] font-mono text-[12px] leading-relaxed focus:outline-none"
            />
          )}
        </div>
      )}
    </div>
  );
}
