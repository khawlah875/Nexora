import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import backdropUrl from '../assets/images/relay_drift_backdrop_1798280950296.jpg';
import {
  RelayDriftEngine,
  type RelayDifficulty,
  type RelayHudSnapshot,
} from '../game/relayDriftEngine';

interface RelayDriftPageProps {
  onExit: () => void;
}

const INITIAL_HUD: RelayHudSnapshot = {
  phase: 'TITLE_MENU',
  score: 0,
  bestScore: 0,
  sector: 1,
  beaconsInSector: 0,
  beaconsPerSector: 8,
  totalBeacons: 0,
  combo: 0,
  shield: 3,
  maxShield: 3,
  dashReady: true,
  dashCooldownRatio: 1,
  nearMisses: 0,
  muted: false,
  difficulty: 'standard',
  elapsedSeconds: 0,
};

const DIFFICULTY_OPTIONS: Array<{ id: RelayDifficulty; label: string; detail: string }> = [
  { id: 'standard', label: 'Standard', detail: '3 shields' },
  { id: 'brisk', label: 'Brisk', detail: 'Faster drones' },
  { id: 'overdrive', label: 'Overdrive', detail: '2 shields' },
];

export function RelayDriftPage({ onExit }: RelayDriftPageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RelayDriftEngine | null>(null);
  const [hud, setHud] = useState<RelayHudSnapshot>(INITIAL_HUD);
  const [backdropFailed, setBackdropFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const engine = new RelayDriftEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const beaconProgress = Math.min(
    100,
    Math.round((hud.beaconsInSector / Math.max(1, hud.beaconsPerSector)) * 100)
  );
  const dashProgress = Math.min(100, Math.round(hud.dashCooldownRatio * 100));

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleStart = () => {
    engineRef.current?.startGame(hud.difficulty);
  };

  const handleSelectDifficulty = (diff: RelayDifficulty) => {
    engineRef.current?.setDifficulty(diff);
  };

  const handleTogglePause = () => {
    engineRef.current?.setPaused(hud.phase === 'PLAYING');
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const handleTitleMenu = () => {
    engineRef.current?.returnToTitle();
  };

  const handleTouchDash = () => {
    engineRef.current?.triggerDashFromTouch();
  };

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-[#0B1220] text-white select-none">
      {/* Isolated full-viewport game canvas container */}
      <div className="absolute inset-0">
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>

      {/* TITLE_MENU Overlay with feathered key-art backdrop */}
      {hud.phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-20 overflow-hidden bg-[#0B1220]">
          {!backdropFailed && (
            <img
              src={backdropUrl}
              alt="Isometric deep-navy robotics arena with warm amber relay beacons and electric blue guide rails"
              referrerPolicy="no-referrer"
              onError={() => setBackdropFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-90"
            />
          )}
          {/* Feathered scrim seamlessly blending the left negative space with the arena artwork */}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#0B1220_0%,#0B1220_42%,rgba(11,18,32,0.55)_56%,rgba(11,18,32,0.18)_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,18,32,0.45)_0%,rgba(11,18,32,0)_24%,rgba(11,18,32,0)_74%,rgba(11,18,32,0.72)_100%)]" />

          <div className="relative z-10 h-full w-full flex flex-col justify-between p-6 sm:p-10 lg:p-14">
            {/* Minimal top strip */}
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-700/80 bg-[#0F172A]/85 text-[13px] font-medium text-slate-200 hover:bg-[#1E293B] hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to NEXORA</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={hud.muted ? 'Unmute sound effects' : 'Mute sound effects'}
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-700/80 bg-[#0F172A]/85 text-slate-200 hover:bg-[#1E293B] hover:text-white transition-colors cursor-pointer"
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            {/* Calm left-aligned hero lockup & controls */}
            <div className="max-w-[520px] space-y-6 my-auto py-8">
              <div className="space-y-4">
                <svg
                  viewBox="0 0 430 96"
                  className="w-full max-w-[400px] h-auto"
                  role="img"
                  aria-label="Relay Drift"
                >
                  <g transform="translate(8, 12)">
                    <polygon
                      points="34,2 66,34 34,66 2,34"
                      fill="#0F172A"
                      stroke="#2563EB"
                      strokeWidth="3.5"
                    />
                    <polygon points="34,16 52,34 34,52 16,34" fill="#F59E0B" />
                    <polygon points="34,24 44,34 34,44 24,34" fill="#FEF3C7" />
                    <line x1="66" y1="34" x2="80" y2="34" stroke="#60A5FA" strokeWidth="3" />
                  </g>
                  <text
                    x="104"
                    y="49"
                    fill="#FFFFFF"
                    fontSize="44"
                    fontWeight="800"
                    letterSpacing="-1.2"
                    fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
                  >
                    RELAY
                  </text>
                  <text
                    x="104"
                    y="84"
                    fill="#60A5FA"
                    fontSize="30"
                    fontWeight="700"
                    letterSpacing="7.5"
                    fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
                  >
                    DRIFT
                  </text>
                </svg>

                <p className="text-[15px] leading-relaxed text-slate-300 max-w-[430px]">
                  Chain amber relay beacons while threading through seeker drones, lancer beams, and
                  pulse mines to clear each sector.
                </p>
              </div>

              {/* Difficulty selector */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Difficulty
                </div>
                <div className="grid grid-cols-3 gap-2 max-w-[400px]">
                  {DIFFICULTY_OPTIONS.map((opt) => {
                    const active = hud.difficulty === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectDifficulty(opt.id)}
                        className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                            : 'bg-[#0F172A]/90 border-slate-700/80 text-slate-300 hover:border-slate-500 hover:text-white'
                        }`}
                      >
                        <div className="text-[13px] font-semibold leading-tight">{opt.label}</div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            active ? 'text-blue-100' : 'text-slate-400'
                          }`}
                        >
                          {opt.detail}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary actions & best score */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex items-center gap-2.5 px-7 py-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Game</span>
                </button>

                {hud.bestScore > 0 && (
                  <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700/80 bg-[#0F172A]/85 text-[13px] text-slate-200">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span className="text-slate-400">Best</span>
                    <span className="font-mono font-semibold tabular-nums text-white">
                      {hud.bestScore.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Single flat control-hint line */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-slate-400 tracking-wide">
              <span>WASD / Arrows Move · Space / Shift Dash · P / Esc Pause</span>
              <span className="text-slate-500">Press Enter to launch</span>
            </div>
          </div>
        </div>
      )}

      {/* Active PLAYING Perimeter HUD (pointer-events-none, zero backdrop-filter over canvas) */}
      {hud.phase === 'PLAYING' && (
        <div className="absolute inset-0 z-10 pointer-events-none p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            {/* Top-left Score / Combo / Sector */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-[32px] sm:text-[36px] font-bold leading-none tabular-nums text-white">
                  {hud.score.toLocaleString()}
                </span>
                {hud.combo > 1 && (
                  <span className="font-mono text-[14px] font-semibold tabular-nums text-amber-300">
                    ×{hud.combo}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5 text-[12px] text-slate-300">
                <span className="font-semibold tracking-wider uppercase text-blue-300 tabular-nums">
                  Sector {hud.sector}
                </span>
                <span className="text-slate-500">·</span>
                <span className="tabular-nums text-slate-300">
                  {hud.beaconsInSector}/{hud.beaconsPerSector} beacons
                </span>
              </div>
              <div className="w-[168px] h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-150"
                  style={{ width: `${beaconProgress}%` }}
                />
              </div>
            </div>

            {/* Top-right Shield / Dash / Controls */}
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-blue-400 mr-0.5" />
                  {Array.from({ length: hud.maxShield }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-6 h-2 rounded-xs transition-colors ${
                        idx < hud.shield ? 'bg-[#3B82F6]' : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Zap
                    className={`w-3.5 h-3.5 ${hud.dashReady ? 'text-sky-300' : 'text-slate-500'}`}
                  />
                  <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-75 ${
                        hud.dashReady ? 'bg-sky-400' : 'bg-slate-500'
                      }`}
                      style={{ width: `${dashProgress}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-700 bg-[#0F172A]/90 text-slate-200 hover:bg-[#1E293B] hover:text-white cursor-pointer"
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  aria-label="Pause game"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-700 bg-[#0F172A]/90 text-slate-200 hover:bg-[#1E293B] hover:text-white cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Mobile touch Dash button */}
          <div className="flex justify-end sm:hidden">
            <button
              type="button"
              onClick={handleTouchDash}
              className={`pointer-events-auto inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border text-[13px] font-semibold cursor-pointer ${
                hud.dashReady
                  ? 'bg-[#2563EB] border-[#60A5FA] text-white'
                  : 'bg-[#0F172A]/90 border-slate-700 text-slate-400'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>Dash</span>
            </button>
          </div>
        </div>
      )}

      {/* PAUSED Modal */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0B1220]/75">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Game paused"
            className="w-full max-w-[360px] rounded-xl border border-slate-700 bg-[#0F172A] p-6 space-y-5"
          >
            <div className="space-y-1">
              <h2 className="font-display text-[22px] font-bold text-white">Paused</h2>
              <p className="text-[13px] text-slate-400 tabular-nums">
                Sector {hud.sector} · Score {hud.score.toLocaleString()} · {formatTime(hud.elapsedSeconds)}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.setPaused(false)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-slate-700 bg-[#1E293B] hover:bg-slate-700 text-slate-100 text-[14px] font-medium cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart</span>
              </button>
              <button
                type="button"
                onClick={handleTitleMenu}
                className="w-full py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-[13px] font-medium cursor-pointer"
              >
                Title Menu
              </button>
              <button
                type="button"
                onClick={onExit}
                className="w-full py-2 rounded-lg text-slate-400 hover:text-white text-[13px] cursor-pointer"
              >
                Back to NEXORA
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME_OVER Modal */}
      {hud.phase === 'GAME_OVER' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0B1220]/80">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Game over"
            className="w-full max-w-[420px] rounded-xl border border-slate-700 bg-[#0F172A] p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400">
                  Run Complete
                </div>
                <h2 className="font-display text-[26px] font-bold text-white mt-0.5 tabular-nums">
                  {hud.score.toLocaleString()} pts
                </h2>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-400">Best Score</div>
                <div className="font-mono text-[15px] font-semibold text-amber-300 tabular-nums">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-slate-800 bg-[#0B1220] p-3">
                <div className="text-[11px] text-slate-400">Sector</div>
                <div className="font-mono text-[18px] font-semibold text-white tabular-nums mt-0.5">
                  {hud.sector}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0B1220] p-3">
                <div className="text-[11px] text-slate-400">Beacons</div>
                <div className="font-mono text-[18px] font-semibold text-amber-300 tabular-nums mt-0.5">
                  {hud.totalBeacons}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0B1220] p-3">
                <div className="text-[11px] text-slate-400">Near Misses</div>
                <div className="font-mono text-[18px] font-semibold text-sky-300 tabular-nums mt-0.5">
                  {hud.nearMisses}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleStart}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleTitleMenu}
                  className="py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-[13px] font-medium cursor-pointer"
                >
                  Title Menu
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-[13px] font-medium cursor-pointer"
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
