import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  SunwardSpireEngine,
  type SpireDifficulty,
  type SpireHudSnapshot,
} from '../game/sunwardSpireEngine';

interface SunwardSpirePageProps {
  onExit: () => void;
}

const INITIAL_HUD: SpireHudSnapshot = {
  phase: 'TITLE_MENU',
  score: 0,
  bestScore: 0,
  distanceM: 0,
  bestDistanceM: 0,
  zone: 1,
  zoneName: 'Dawn Causeway',
  speedKmh: 0,
  combo: 1,
  shield: 3,
  maxShield: 3,
  boostReady: true,
  boostRatio: 1,
  ringsCollected: 0,
  nearMisses: 0,
  muted: false,
  difficulty: 'cruise',
};

const DIFFICULTY_OPTIONS: Array<{ id: SpireDifficulty; label: string; detail: string }> = [
  { id: 'cruise', label: 'Cruise', detail: '3 shields' },
  { id: 'swift', label: 'Swift', detail: 'Faster glide' },
  { id: 'apex', label: 'Apex', detail: '2 shields' },
];

export function SunwardSpirePage({ onExit }: SunwardSpirePageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SunwardSpireEngine | null>(null);
  const [hud, setHud] = useState<SpireHudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const engine = new SunwardSpireEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const boostPct = Math.min(100, Math.round(hud.boostRatio * 100));

  const handleStart = () => {
    engineRef.current?.startGame(hud.difficulty);
  };

  const handleSelectDifficulty = (diff: SpireDifficulty) => {
    engineRef.current?.setDifficulty(diff);
  };

  const handleTogglePause = () => {
    engineRef.current?.setPaused(hud.phase === 'PLAYING');
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const handleReturnTitle = () => {
    engineRef.current?.returnToTitle();
  };

  const handleSteer = (dir: -1 | 0 | 1) => {
    engineRef.current?.setTouchSteer(dir);
  };

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-[#DCEAF7] text-[#0F172A] select-none">
      {/* Isolated 3D WebGL mount container outside React HUD overlays */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* TITLE_MENU Overlay — leaves right side completely clear for the animated 3D glider */}
      {hud.phase === 'TITLE_MENU' && (
        <div
          className="absolute inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 lg:p-12"
          style={{
            background:
              'linear-gradient(90deg, rgba(248,244,236,0.93) 0%, rgba(248,244,236,0.78) 32%, rgba(248,244,236,0.22) 54%, rgba(248,244,236,0) 70%)',
          }}
        >
          {/* Minimal top bar */}
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#FBF8F3] border border-[#D8CEBE] text-[13px] font-medium text-[#1E293B] hover:bg-white hover:border-[#B47B38]/60 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back to NEXORA</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#FBF8F3] border border-[#D8CEBE] text-[#1E293B] hover:bg-white transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Left-aligned bespoke title lockup & controls */}
          <div className="max-w-[460px] space-y-6 my-auto py-6">
            <div className="space-y-3">
              {/* Bespoke inline SVG Title Lockup */}
              <svg
                viewBox="0 0 420 124"
                className="w-full max-w-[390px] h-auto"
                role="img"
                aria-label="SUNWARD SPIRE"
              >
                <defs>
                  <linearGradient id="spireSun" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#B47B38" />
                  </linearGradient>
                  <linearGradient id="spireWing" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#1D4ED8" />
                    <stop offset="100%" stopColor="#3B82F6" />
                  </linearGradient>
                </defs>
                {/* Sun arc & spire emblem */}
                <path
                  d="M22 44 A24 24 0 0 1 70 44"
                  fill="none"
                  stroke="url(#spireSun)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle cx="46" cy="36" r="7" fill="url(#spireSun)" />
                <path d="M46 10 L54 44 L46 39 L38 44 Z" fill="#0F172A" />
                <path d="M12 44 L36 38 L46 44 Z" fill="url(#spireWing)" />
                <path d="M80 44 L56 38 L46 44 Z" fill="url(#spireWing)" />
                <line x1="12" y1="49" x2="132" y2="49" stroke="#B47B38" strokeWidth="1.5" />

                <text
                  x="88"
                  y="39"
                  fill="#2563EB"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  fontSize="13"
                  fontWeight="700"
                  letterSpacing="4.2"
                >
                  3D CANYON GLIDER
                </text>
                <text
                  x="8"
                  y="89"
                  fill="#0F172A"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  fontSize="44"
                  fontWeight="800"
                  letterSpacing="2"
                >
                  SUNWARD
                </text>
                <text
                  x="10"
                  y="118"
                  fill="#A4713A"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  fontSize="26"
                  fontWeight="700"
                  letterSpacing="9"
                >
                  SPIRE
                </text>
              </svg>

              <p className="text-[14.5px] leading-relaxed text-[#334155] font-medium max-w-[380px]">
                Glide across a sunlit canyon causeway, leap barriers, and thread amber solar rings.
              </p>
            </div>

            {/* Difficulty selector */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                Flight Tier
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const active = hud.difficulty === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectDifficulty(opt.id)}
                      className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F172A] border-[#0F172A] text-white'
                          : 'bg-[#FBF8F3] border-[#D8CEBE] text-[#1E293B] hover:bg-white hover:border-[#94A3B8]'
                      }`}
                    >
                      <div className="text-[13px] font-semibold leading-tight">{opt.label}</div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          active ? 'text-[#CBD5E1]' : 'text-[#64748B]'
                        }`}
                      >
                        {opt.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary CTA & Best record */}
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold shadow-md transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Launch Flight</span>
              </button>

              {(hud.bestScore > 0 || hud.bestDistanceM > 0) && (
                <div className="flex items-center gap-4 px-3.5 py-2 rounded-lg bg-[#FBF8F3] border border-[#D8CEBE] tabular-nums">
                  <Trophy className="w-4 h-4 text-[#B47B38] shrink-0" />
                  <div className="leading-tight">
                    <div className="text-[10.5px] uppercase tracking-wider text-[#64748B] font-semibold">
                      Best
                    </div>
                    <div className="text-[13px] font-bold text-[#0F172A]">
                      {hud.bestScore} pts · {hud.bestDistanceM}m
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Single flat control-hint line */}
          <div className="text-[12px] font-medium text-[#475569] tracking-wide">
            A/D or Arrows Steer · Space Jump · Shift Boost · P / Esc Pause
          </div>
        </div>
      )}

      {/* PLAYING Perimeter HUD (>=85% center unobstructed, pointer-events-none wrapper, no backdrop-filter) */}
      {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
          {/* Top perimeter bar */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-left numeric telemetry */}
            <div className="bg-[#FBF8F3]/92 border border-[#D8CEBE] rounded-lg px-3.5 py-2.5 shadow-sm tabular-nums space-y-1">
              <div className="flex items-baseline gap-2.5">
                <span className="text-[22px] sm:text-[26px] font-extrabold leading-none text-[#0F172A]">
                  {hud.score}
                </span>
                {hud.combo > 1 && (
                  <span className="text-[12px] font-bold px-1.5 py-0.5 rounded bg-[#B47B38] text-white leading-none">
                    ×{hud.combo}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] font-semibold text-[#475569]">
                <span>{hud.distanceM}m</span>
                <span>
                  Zone {hud.zone} · {hud.zoneName}
                </span>
                <span>{hud.speedKmh} km/h</span>
              </div>
            </div>

            {/* Top-right shields, boost gauge & actions */}
            <div className="flex items-start gap-2">
              <div className="bg-[#FBF8F3]/92 border border-[#D8CEBE] rounded-lg px-3 py-2 shadow-sm space-y-1.5 min-w-[126px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#475569]">
                    <Shield className="w-3 h-3 text-[#2563EB]" />
                    Hull
                  </span>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: hud.maxShield }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-4 h-2 rounded-xs transition-colors ${
                          idx < hud.shield ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-[#475569]">
                    <span className="inline-flex items-center gap-1">
                      <Zap className="w-3 h-3 text-[#B47B38]" />
                      Boost
                    </span>
                    <span className="tabular-nums text-[#0F172A]">{boostPct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-75 ${
                        hud.boostReady ? 'bg-[#B47B38]' : 'bg-[#94A3B8]'
                      }`}
                      style={{ width: `${boostPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#FBF8F3]/92 border border-[#D8CEBE] text-[#0F172A] hover:bg-white shadow-sm cursor-pointer"
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  aria-label={hud.phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#FBF8F3]/92 border border-[#D8CEBE] text-[#0F172A] hover:bg-white shadow-sm cursor-pointer"
                >
                  {hud.phase === 'PAUSED' ? (
                    <Play className="w-4 h-4 fill-current" />
                  ) : (
                    <Pause className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Touch Controls (sm:hidden) */}
          {hud.phase === 'PLAYING' && (
            <div className="sm:hidden pointer-events-auto flex items-end justify-between gap-3 pb-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Steer left"
                  onPointerDown={() => handleSteer(-1)}
                  onPointerUp={() => handleSteer(0)}
                  onPointerLeave={() => handleSteer(0)}
                  onPointerCancel={() => handleSteer(0)}
                  className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[#FBF8F3]/90 border border-[#D8CEBE] text-[#0F172A] active:bg-[#2563EB] active:text-white shadow-md touch-none"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  aria-label="Steer right"
                  onPointerDown={() => handleSteer(1)}
                  onPointerUp={() => handleSteer(0)}
                  onPointerLeave={() => handleSteer(0)}
                  onPointerCancel={() => handleSteer(0)}
                  className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[#FBF8F3]/90 border border-[#D8CEBE] text-[#0F172A] active:bg-[#2563EB] active:text-white shadow-md touch-none"
                >
                  <ArrowRight className="w-6 h-6" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Boost"
                  onPointerDown={() => engineRef.current?.triggerBoost()}
                  disabled={!hud.boostReady}
                  className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[#B47B38] disabled:bg-[#94A3B8]/80 text-white shadow-md touch-none"
                >
                  <Zap className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  aria-label="Jump"
                  onPointerDown={() => engineRef.current?.triggerJump()}
                  className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[#2563EB] text-white shadow-md touch-none"
                >
                  <ArrowUp className="w-6 h-6" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAUSED Modal (solid warm-ivory card, zero backdrop-filter) */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0F172A]/45">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Game Paused"
            className="w-full max-w-[360px] rounded-xl bg-[#FBF8F3] border border-[#D8CEBE] p-6 shadow-2xl space-y-5"
          >
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B47B38]">
                Sunward Spire
              </div>
              <h2 className="text-[22px] font-extrabold text-[#0F172A]">Flight Paused</h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="rounded-lg bg-white border border-[#E2D9CB] p-3">
                <div className="text-[10.5px] uppercase tracking-wider text-[#64748B] font-semibold">
                  Score
                </div>
                <div className="text-[18px] font-bold text-[#0F172A]">{hud.score}</div>
              </div>
              <div className="rounded-lg bg-white border border-[#E2D9CB] p-3">
                <div className="text-[10.5px] uppercase tracking-wider text-[#64748B] font-semibold">
                  Distance
                </div>
                <div className="text-[18px] font-bold text-[#0F172A]">{hud.distanceM}m</div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleTogglePause}
                className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume Flight</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-white border border-[#D8CEBE] hover:border-[#94A3B8] text-[13px] font-semibold text-[#1E293B] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={handleReturnTitle}
                  className="inline-flex items-center justify-center h-10 rounded-lg bg-white border border-[#D8CEBE] hover:border-[#94A3B8] text-[13px] font-semibold text-[#1E293B] cursor-pointer"
                >
                  Title Menu
                </button>
              </div>
              <button
                type="button"
                onClick={onExit}
                className="w-full h-9 rounded-lg text-[12.5px] font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                Back to NEXORA
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME_OVER Modal (solid warm-ivory card, zero backdrop-filter) */}
      {hud.phase === 'GAME_OVER' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0F172A]/50">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Flight Complete"
            className="w-full max-w-[400px] rounded-xl bg-[#FBF8F3] border border-[#D8CEBE] p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B47B38]">
                  Zone {hud.zone} · {hud.zoneName}
                </div>
                <h2 className="text-[24px] font-extrabold text-[#0F172A]">Glider Down</h2>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E2D9CB] tabular-nums">
                <Trophy className="w-3.5 h-3.5 text-[#B47B38]" />
                <span className="text-[12px] font-bold text-[#0F172A]">{hud.bestScore}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="rounded-lg bg-white border border-[#E2D9CB] p-3">
                <div className="text-[10.5px] uppercase tracking-wider text-[#64748B] font-semibold">
                  Final Score
                </div>
                <div className="text-[22px] font-extrabold text-[#0F172A]">{hud.score}</div>
              </div>
              <div className="rounded-lg bg-white border border-[#E2D9CB] p-3">
                <div className="text-[10.5px] uppercase tracking-wider text-[#64748B] font-semibold">
                  Distance
                </div>
                <div className="text-[22px] font-extrabold text-[#0F172A]">{hud.distanceM}m</div>
              </div>
              <div className="rounded-lg bg-white border border-[#E2D9CB] p-3">
                <div className="text-[10.5px] uppercase tracking-wider text-[#64748B] font-semibold">
                  Solar Rings
                </div>
                <div className="text-[18px] font-bold text-[#0F172A]">{hud.ringsCollected}</div>
              </div>
              <div className="rounded-lg bg-white border border-[#E2D9CB] p-3">
                <div className="text-[10.5px] uppercase tracking-wider text-[#64748B] font-semibold">
                  Near Misses
                </div>
                <div className="text-[18px] font-bold text-[#0F172A]">{hud.nearMisses}</div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleStart}
                className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleReturnTitle}
                  className="inline-flex items-center justify-center h-10 rounded-lg bg-white border border-[#D8CEBE] hover:border-[#94A3B8] text-[13px] font-semibold text-[#1E293B] cursor-pointer"
                >
                  Title Menu
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="inline-flex items-center justify-center h-10 rounded-lg bg-white border border-[#D8CEBE] hover:border-[#94A3B8] text-[13px] font-semibold text-[#1E293B] cursor-pointer"
                >
                  Back to NEXORA
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
