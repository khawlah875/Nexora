export type RelayDifficulty = 'standard' | 'brisk' | 'overdrive';
export type RelayGamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface RelayHudSnapshot {
  phase: RelayGamePhase;
  score: number;
  bestScore: number;
  sector: number;
  beaconsInSector: number;
  beaconsPerSector: number;
  totalBeacons: number;
  combo: number;
  shield: number;
  maxShield: number;
  dashReady: boolean;
  dashCooldownRatio: number; // 1 = ready, 0 = just dashed
  nearMisses: number;
  muted: boolean;
  difficulty: RelayDifficulty;
  elapsedSeconds: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Seeker {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  lockTimer: number;
  nearMissScored: boolean;
  flash: number;
}

interface Lancer {
  orientation: 'h' | 'v';
  pos: number; // y if horizontal, x if vertical
  state: 'windup' | 'fire' | 'fade';
  timer: number;
  windupDuration: number;
  thickness: number;
  nearMissScored: boolean;
}

interface PulseMine {
  x: number;
  y: number;
  radius: number;
  blastRadius: number;
  state: 'arming' | 'blast' | 'fade';
  timer: number;
  armDuration: number;
  nearMissScored: boolean;
}

interface Afterimage {
  x: number;
  y: number;
  angle: number;
  life: number;
}

interface Beacon {
  x: number;
  y: number;
  radius: number;
  pulse: number;
  spawnScale: number;
}

interface DifficultyConfig {
  speedMult: number;
  spawnMult: number;
  maxShield: number;
  label: string;
}

const DIFFICULTIES: Record<RelayDifficulty, DifficultyConfig> = {
  standard: { speedMult: 1.0, spawnMult: 1.0, maxShield: 3, label: 'Standard' },
  brisk: { speedMult: 1.24, spawnMult: 1.26, maxShield: 3, label: 'Brisk' },
  overdrive: { speedMult: 1.48, spawnMult: 1.55, maxShield: 2, label: 'Overdrive' },
};

const BEST_SCORE_STORAGE_KEY = 'nexora_relay_drift_best_v1';

class SoundSynth {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  beaconPickup(combo: number) {
    const base = 460 + Math.min(combo, 12) * 42;
    this.tone(base, base * 1.32, 0.14, 'triangle', 0.11);
    this.tone(base * 1.5, base * 1.75, 0.12, 'sine', 0.07, 0.045);
  }

  dash() {
    this.tone(360, 125, 0.16, 'sawtooth', 0.055);
    this.tone(540, 220, 0.1, 'triangle', 0.05);
  }

  nearMiss() {
    this.tone(760, 1080, 0.09, 'sine', 0.05);
  }

  windupTick() {
    this.tone(240, 290, 0.06, 'square', 0.025);
  }

  beamFire() {
    this.tone(210, 88, 0.24, 'sawtooth', 0.075);
  }

  mineBlast() {
    this.tone(150, 44, 0.28, 'triangle', 0.12);
  }

  damage() {
    this.tone(180, 52, 0.3, 'sawtooth', 0.12);
    this.tone(110, 40, 0.26, 'square', 0.06, 0.02);
  }

  sectorUp() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => this.tone(n, n, 0.22, 'triangle', 0.085, i * 0.065));
  }

  gameOver() {
    const notes = [330, 277.18, 220];
    notes.forEach((n, i) => this.tone(n, n * 0.92, 0.26, 'triangle', 0.09, i * 0.12));
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export class RelayDriftEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: RelayHudSnapshot) => void;
  private sound = new SoundSynth();

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private rafId: number | null = null;
  private lastTs = 0;
  private hudTimer = 0;

  private phase: RelayGamePhase = 'TITLE_MENU';
  private difficulty: RelayDifficulty = 'standard';

  private score = 0;
  private bestScore = 0;
  private sector = 1;
  private beaconsInSector = 0;
  private readonly beaconsPerSector = 8;
  private totalBeacons = 0;
  private combo = 0;
  private comboTimer = 0;
  private shield = 3;
  private maxShield = 3;
  private nearMisses = 0;
  private elapsedSeconds = 0;

  // Player state
  private px = 640;
  private py = 360;
  private pvx = 0;
  private pvy = 0;
  private pAngle = 0;
  private pRadius = 16;
  private squashX = 1;
  private squashY = 1;
  private invulnTimer = 0;
  private hitFlash = 0;

  // Dash mechanics with input buffering
  private dashTimer = 0;
  private dashCooldown = 0;
  private readonly dashDuration = 0.16;
  private readonly dashMaxCooldown = 1.05;
  private dashBufferTimer = 0;
  private dashDirX = 1;
  private dashDirY = 0;

  // Feel & juice
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private sectorFlashAlpha = 0;
  private empRingRadius = 0;
  private empRingAlpha = 0;

  // Entities
  private beacon: Beacon = { x: 840, y: 360, radius: 14, pulse: 0, spawnScale: 1 };
  private seekers: Seeker[] = [];
  private lancers: Lancer[] = [];
  private mines: PulseMine[] = [];
  private afterimages: Afterimage[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  // Spawn timers
  private seekerSpawnTimer = 2.0;
  private lancerSpawnTimer = 4.2;
  private mineSpawnTimer = 6.0;

  // Input state
  private heldKeys = new Set<string>();
  private attractAngle = 0;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: RelayHudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D game canvas.');
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    // Pre-allocate particle pool
    for (let i = 0; i < 160; i += 1) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.4,
        size: 3,
        color: '#2563EB',
      });
    }
    for (let i = 0; i < 24; i += 1) {
      this.floatingTexts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -40,
        text: '',
        color: '#FFFFFF',
        life: 0,
        maxLife: 0.7,
      });
    }

    try {
      const saved = Number(localStorage.getItem(BEST_SCORE_STORAGE_KEY) || 0);
      if (Number.isFinite(saved) && saved > 0) this.bestScore = saved;
    } catch {
      // Ignore storage errors
    }

    this.resize();
    this.px = this.width * 0.5;
    this.py = this.height * 0.5;
    this.spawnBeacon();
    this.bindEvents();
    this.emitHud();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.sound.dispose();
  }

  private handleResize = () => this.resize();

  private resize() {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.width = Math.max(320, w);
    this.height = Math.max(240, h);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private handleBlur = () => {
    this.heldKeys.clear();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) &&
      (this.phase === 'PLAYING' || this.phase === 'TITLE_MENU')
    ) {
      e.preventDefault();
    }

    if (this.phase === 'TITLE_MENU') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame(this.difficulty);
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'PLAYING') {
        this.setPaused(true);
      } else if (this.phase === 'PAUSED') {
        this.setPaused(false);
      }
      return;
    }

    if (this.phase === 'GAME_OVER' && (code === 'Enter' || code === 'Space')) {
      this.startGame(this.difficulty);
      return;
    }

    if (this.phase === 'PLAYING') {
      const wasHeld = this.heldKeys.has(code);
      this.heldKeys.add(code);
      if (!wasHeld && (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight')) {
        // 120ms input buffer for responsive dash execution
        this.dashBufferTimer = 0.12;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  setDifficulty(diff: RelayDifficulty) {
    this.difficulty = diff;
    this.emitHud();
  }

  toggleMute() {
    this.sound.muted = !this.sound.muted;
    this.emitHud();
  }

  setPaused(paused: boolean) {
    if (paused && this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.heldKeys.clear();
      this.emitHud();
    } else if (!paused && this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTs = performance.now();
      this.emitHud();
    }
  }

  returnToTitle() {
    this.phase = 'TITLE_MENU';
    this.heldKeys.clear();
    this.seekers = [];
    this.lancers = [];
    this.mines = [];
    this.afterimages = [];
    this.emitHud();
  }

  startGame(diff?: RelayDifficulty) {
    if (diff) this.difficulty = diff;
    const cfg = DIFFICULTIES[this.difficulty];

    this.phase = 'PLAYING';
    this.score = 0;
    this.sector = 1;
    this.beaconsInSector = 0;
    this.totalBeacons = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxShield = cfg.maxShield;
    this.shield = cfg.maxShield;
    this.nearMisses = 0;
    this.elapsedSeconds = 0;

    this.px = this.width * 0.5;
    this.py = this.height * 0.5;
    this.pvx = 0;
    this.pvy = 0;
    this.pAngle = -Math.PI / 2;
    this.invulnTimer = 1.0;
    this.hitFlash = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashBufferTimer = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.empRingAlpha = 0;
    this.sectorFlashAlpha = 0;

    this.seekers = [];
    this.lancers = [];
    this.mines = [];
    this.afterimages = [];
    this.particles.forEach((p) => {
      p.active = false;
    });
    this.floatingTexts.forEach((f) => {
      f.active = false;
    });

    this.seekerSpawnTimer = 1.4;
    this.lancerSpawnTimer = 4.6;
    this.mineSpawnTimer = 6.5;

    this.spawnBeacon();
    // Spawn 1 opening seeker at safe distance so action begins quickly
    this.spawnSeeker();
    this.heldKeys.clear();
    this.emitHud();
  }

  triggerDashFromTouch() {
    if (this.phase === 'PLAYING') {
      this.dashBufferTimer = 0.12;
    }
  }

  private emitHud() {
    const cooldownRatio =
      this.dashCooldown <= 0 ? 1 : Math.max(0, 1 - this.dashCooldown / this.dashMaxCooldown);
    this.onHudUpdate({
      phase: this.phase,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      sector: this.sector,
      beaconsInSector: this.beaconsInSector,
      beaconsPerSector: this.beaconsPerSector,
      totalBeacons: this.totalBeacons,
      combo: this.combo,
      shield: this.shield,
      maxShield: this.maxShield,
      dashReady: this.dashCooldown <= 0,
      dashCooldownRatio: cooldownRatio,
      nearMisses: this.nearMisses,
      muted: this.sound.muted,
      difficulty: this.difficulty,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
    });
  }

  private spawnParticles(x: number, y: number, count: number, color: string, speedMin = 60, speedMax = 240) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i += 1) {
      const p = this.particles[i];
      if (!p.active) {
        const angle = Math.random() * Math.PI * 2;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.life = 0.25 + Math.random() * 0.35;
        p.maxLife = p.life;
        p.size = 2 + Math.random() * 3.5;
        p.color = color;
        spawned += 1;
      }
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    for (let i = 0; i < this.floatingTexts.length; i += 1) {
      const f = this.floatingTexts[i];
      if (!f.active) {
        f.active = true;
        f.x = x;
        f.y = y;
        f.vy = -52;
        f.text = text;
        f.color = color;
        f.life = 0.75;
        f.maxLife = 0.75;
        return;
      }
    }
  }

  private spawnBeacon() {
    const padX = Math.min(110, this.width * 0.14);
    const padY = Math.min(100, this.height * 0.15);
    let bestX = this.width * 0.5;
    let bestY = this.height * 0.5;
    for (let attempt = 0; attempt < 18; attempt += 1) {
      const cx = padX + Math.random() * Math.max(80, this.width - padX * 2);
      const cy = padY + Math.random() * Math.max(80, this.height - padY * 2);
      if (Math.hypot(cx - this.px, cy - this.py) > 150) {
        bestX = cx;
        bestY = cy;
        break;
      }
    }
    this.beacon = { x: bestX, y: bestY, radius: 14, pulse: 0, spawnScale: 0.2 };
  }

  private spawnSeeker() {
    const cfg = DIFFICULTIES[this.difficulty];
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = Math.random() * this.width;
      y = -24;
    } else if (edge === 1) {
      x = this.width + 24;
      y = Math.random() * this.height;
    } else if (edge === 2) {
      x = Math.random() * this.width;
      y = this.height + 24;
    } else {
      x = -24;
      y = Math.random() * this.height;
    }
    const baseSpeed = 128 + Math.min(this.sector - 1, 8) * 18;
    this.seekers.push({
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 13,
      speed: baseSpeed * cfg.speedMult * (0.9 + Math.random() * 0.22),
      lockTimer: 0,
      nearMissScored: false,
      flash: 0,
    });
  }

  private spawnLancer() {
    const horizontal = Math.random() < 0.5;
    const pos = horizontal
      ? Math.max(70, Math.min(this.height - 70, this.py + (Math.random() - 0.5) * 140))
      : Math.max(70, Math.min(this.width - 70, this.px + (Math.random() - 0.5) * 140));
    const windup = Math.max(0.55, 0.85 - (this.sector - 1) * 0.04);
    this.lancers.push({
      orientation: horizontal ? 'h' : 'v',
      pos,
      state: 'windup',
      timer: windup,
      windupDuration: windup,
      thickness: 26,
      nearMissScored: false,
    });
    this.sound.windupTick();
  }

  private spawnMine() {
    const pad = 90;
    const x = pad + Math.random() * Math.max(100, this.width - pad * 2);
    const y = pad + Math.random() * Math.max(100, this.height - pad * 2);
    const armDuration = Math.max(0.75, 1.05 - (this.sector - 1) * 0.04);
    this.mines.push({
      x,
      y,
      radius: 12,
      blastRadius: 96,
      state: 'arming',
      timer: armDuration,
      armDuration,
      nearMissScored: false,
    });
    this.sound.windupTick();
  }

  private saveBestScore() {
    if (this.score > this.bestScore) {
      this.bestScore = Math.round(this.score);
      try {
        localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(this.bestScore));
      } catch {
        // Ignore
      }
    }
  }

  private takeDamage(sourceX: number, sourceY: number) {
    if (this.invulnTimer > 0 || this.dashTimer > 0) return;

    this.shield -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.invulnTimer = 1.25;
    this.hitFlash = 0.25;
    this.hitstopTimer = 0.055;
    this.shakeIntensity = 12;

    const dx = this.px - sourceX;
    const dy = this.py - sourceY;
    const dist = Math.hypot(dx, dy) || 1;
    this.pvx = (dx / dist) * 320;
    this.pvy = (dy / dist) * 320;

    this.spawnParticles(this.px, this.py, 22, '#F59E0B', 90, 290);
    this.spawnFloatingText(this.px, this.py - 22, 'SHIELD HIT', '#FCA5A5');
    this.sound.damage();

    if (this.shield <= 0) {
      this.saveBestScore();
      this.phase = 'GAME_OVER';
      this.sound.gameOver();
    }
    this.emitHud();
  }

  private loop = (ts: number) => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase === 'TITLE_MENU') {
      this.updateAttract(dt);
    } else if (this.phase === 'PLAYING') {
      this.updateGame(dt);
    }

    this.render();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08 && this.phase === 'PLAYING') {
      this.hudTimer = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateAttract(dt: number) {
    this.attractAngle += dt * 0.55;
    const targetX = this.width * 0.72 + Math.cos(this.attractAngle) * Math.min(180, this.width * 0.14);
    const targetY = this.height * 0.5 + Math.sin(this.attractAngle * 1.4) * Math.min(130, this.height * 0.18);
    const dx = targetX - this.px;
    const dy = targetY - this.py;
    this.px += dx * dt * 2.5;
    this.py += dy * dt * 2.5;
    this.pAngle = Math.atan2(dy, dx);
    this.beacon.pulse += dt * 3;
    this.beacon.x = this.width * 0.72 + Math.cos(this.attractAngle + 1.1) * Math.min(120, this.width * 0.1);
    this.beacon.y = this.height * 0.5 + Math.sin(this.attractAngle * 0.9) * Math.min(90, this.height * 0.12);
    this.updateParticles(dt);
  }

  private updateGame(dt: number) {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
      return;
    }

    this.elapsedSeconds += dt;
    const cfg = DIFFICULTIES[this.difficulty];

    // Smooth recovery of juice metrics
    this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 30);
    this.sectorFlashAlpha = Math.max(0, this.sectorFlashAlpha - dt * 1.6);

    if (this.empRingAlpha > 0) {
      this.empRingRadius += dt * 980;
      this.empRingAlpha = Math.max(0, this.empRingAlpha - dt * 1.9);
    }

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Input direction
    let ix = 0;
    let iy = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) ix -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) ix += 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) iy -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) iy += 1;
    const inputLen = Math.hypot(ix, iy);
    if (inputLen > 0) {
      ix /= inputLen;
      iy /= inputLen;
    }

    // Dash buffer execution
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);
    if (this.dashBufferTimer > 0 && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashBufferTimer = 0;
      this.dashTimer = this.dashDuration;
      this.dashCooldown = this.dashMaxCooldown;
      this.dashDirX = inputLen > 0 ? ix : Math.cos(this.pAngle);
      this.dashDirY = inputLen > 0 ? iy : Math.sin(this.pAngle);
      this.squashX = 1.42;
      this.squashY = 0.68;
      this.spawnParticles(this.px, this.py, 10, '#60A5FA', 40, 180);
      this.sound.dash();
    }

    // Player velocity & position
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = 760;
      this.pvx = this.dashDirX * dashSpeed;
      this.pvy = this.dashDirY * dashSpeed;
      this.afterimages.push({ x: this.px, y: this.py, angle: this.pAngle, life: 0.22 });
    } else {
      const moveSpeed = 325;
      const accel = inputLen > 0 ? 14 : 10;
      this.pvx += (ix * moveSpeed - this.pvx) * Math.min(1, dt * accel);
      this.pvy += (iy * moveSpeed - this.pvy) * Math.min(1, dt * accel);
    }

    this.px += this.pvx * dt;
    this.py += this.pvy * dt;

    // Soft arena wall clamping
    const margin = this.pRadius + 16;
    if (this.px < margin) {
      this.px = margin;
      this.pvx = Math.max(0, this.pvx);
    } else if (this.px > this.width - margin) {
      this.px = this.width - margin;
      this.pvx = Math.min(0, this.pvx);
    }
    if (this.py < margin) {
      this.py = margin;
      this.pvy = Math.max(0, this.pvy);
    } else if (this.py > this.height - margin) {
      this.py = this.height - margin;
      this.pvy = Math.min(0, this.pvy);
    }

    if (Math.hypot(this.pvx, this.pvy) > 16) {
      this.pAngle = Math.atan2(this.pvy, this.pvx);
    }

    // Beacon pulse & pickup
    this.beacon.pulse += dt * 4.5;
    this.beacon.spawnScale += (1 - this.beacon.spawnScale) * Math.min(1, dt * 10);
    if (Math.hypot(this.px - this.beacon.x, this.py - this.beacon.y) < this.pRadius + this.beacon.radius + 8) {
      this.combo += 1;
      this.comboTimer = 4.5;
      this.totalBeacons += 1;
      this.beaconsInSector += 1;
      const pts = 100 + (this.combo - 1) * 25;
      this.score += pts;
      this.saveBestScore();
      this.squashX = 1.24;
      this.squashY = 0.8;
      this.spawnParticles(this.beacon.x, this.beacon.y, 18, '#F59E0B', 70, 260);
      this.spawnFloatingText(
        this.beacon.x,
        this.beacon.y - 16,
        this.combo > 1 ? `+${pts} ×${this.combo}` : `+${pts}`,
        '#FCD34D'
      );
      this.sound.beaconPickup(this.combo);

      if (this.beaconsInSector >= this.beaconsPerSector) {
        // Advance Sector & trigger clearing EMP burst!
        this.sector += 1;
        this.beaconsInSector = 0;
        this.score += 300;
        this.empRingRadius = 20;
        this.empRingAlpha = 0.9;
        this.sectorFlashAlpha = 0.25;
        this.shakeIntensity = 9;
        this.hitstopTimer = 0.04;
        if (this.shield < this.maxShield) this.shield += 1;
        this.seekers.forEach((s) => this.spawnParticles(s.x, s.y, 10, '#60A5FA', 80, 220));
        this.seekers = [];
        this.mines = [];
        this.spawnFloatingText(this.width * 0.5, this.height * 0.34, `SECTOR ${this.sector}`, '#93C5FD');
        this.sound.sectorUp();
      }
      this.spawnBeacon();
      this.emitHud();
    }

    // Spawners with smooth difficulty ramp
    this.seekerSpawnTimer -= dt * cfg.spawnMult;
    const maxSeekers = Math.min(9, 3 + Math.floor(this.sector * 1.1));
    if (this.seekerSpawnTimer <= 0 && this.seekers.length < maxSeekers) {
      this.spawnSeeker();
      this.seekerSpawnTimer = Math.max(1.25, 3.0 - this.sector * 0.22);
    }

    this.lancerSpawnTimer -= dt * cfg.spawnMult;
    if (this.lancerSpawnTimer <= 0 && this.sector >= 1) {
      this.spawnLancer();
      this.lancerSpawnTimer = Math.max(2.1, 5.2 - this.sector * 0.34);
    }

    this.mineSpawnTimer -= dt * cfg.spawnMult;
    if (this.mineSpawnTimer <= 0 && (this.sector >= 2 || this.difficulty !== 'standard')) {
      this.spawnMine();
      this.mineSpawnTimer = Math.max(2.6, 5.8 - this.sector * 0.28);
    }

    // Update Seekers
    for (let i = this.seekers.length - 1; i >= 0; i -= 1) {
      const s = this.seekers[i];
      const dx = this.px - s.x;
      const dy = this.py - s.y;
      const dist = Math.hypot(dx, dy) || 1;
      const tx = (dx / dist) * s.speed;
      const ty = (dy / dist) * s.speed;
      s.vx += (tx - s.vx) * Math.min(1, dt * 3.8);
      s.vy += (ty - s.vy) * Math.min(1, dt * 3.8);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.lockTimer += dt * (dist < 160 ? 5 : 2);
      s.flash = Math.max(0, s.flash - dt);

      if (dist < this.pRadius + s.radius - 3) {
        this.takeDamage(s.x, s.y);
        this.seekers.splice(i, 1);
      } else if (!s.nearMissScored && dist < this.pRadius + s.radius + 26 && (this.dashTimer > 0 || Math.hypot(this.pvx, this.pvy) > 220)) {
        s.nearMissScored = true;
        this.nearMisses += 1;
        this.score += 40;
        this.spawnFloatingText(this.px, this.py - 28, 'NEAR MISS +40', '#93C5FD');
        this.sound.nearMiss();
      }
    }

    // Update Lancer beams
    for (let i = this.lancers.length - 1; i >= 0; i -= 1) {
      const l = this.lancers[i];
      l.timer -= dt;
      if (l.state === 'windup' && l.timer <= 0) {
        l.state = 'fire';
        l.timer = 0.24;
        this.shakeIntensity = Math.max(this.shakeIntensity, 5);
        this.sound.beamFire();
      } else if (l.state === 'fire') {
        const hit =
          l.orientation === 'h'
            ? Math.abs(this.py - l.pos) < this.pRadius + l.thickness * 0.45
            : Math.abs(this.px - l.pos) < this.pRadius + l.thickness * 0.45;
        if (hit) {
          this.takeDamage(
            l.orientation === 'h' ? this.px : l.pos,
            l.orientation === 'h' ? l.pos : this.py
          );
        } else if (!l.nearMissScored) {
          const marginDist =
            l.orientation === 'h' ? Math.abs(this.py - l.pos) : Math.abs(this.px - l.pos);
          if (marginDist < this.pRadius + l.thickness + 24) {
            l.nearMissScored = true;
            this.nearMisses += 1;
            this.score += 50;
            this.spawnFloatingText(this.px, this.py - 28, 'CLOSE +50', '#93C5FD');
            this.sound.nearMiss();
          }
        }
        if (l.timer <= 0) {
          l.state = 'fade';
          l.timer = 0.18;
        }
      } else if (l.state === 'fade' && l.timer <= 0) {
        this.lancers.splice(i, 1);
      }
    }

    // Update Pulse Mines
    for (let i = this.mines.length - 1; i >= 0; i -= 1) {
      const m = this.mines[i];
      m.timer -= dt;
      if (m.state === 'arming' && m.timer <= 0) {
        m.state = 'blast';
        m.timer = 0.24;
        this.shakeIntensity = Math.max(this.shakeIntensity, 6.5);
        this.spawnParticles(m.x, m.y, 16, '#F59E0B', 110, 260);
        this.sound.mineBlast();
        const dist = Math.hypot(this.px - m.x, this.py - m.y);
        if (dist < m.blastRadius + this.pRadius - 8) {
          this.takeDamage(m.x, m.y);
        } else if (!m.nearMissScored && dist < m.blastRadius + 34) {
          m.nearMissScored = true;
          this.nearMisses += 1;
          this.score += 60;
          this.spawnFloatingText(this.px, this.py - 28, 'EVADED +60', '#93C5FD');
          this.sound.nearMiss();
        }
      } else if (m.state === 'blast' && m.timer <= 0) {
        m.state = 'fade';
        m.timer = 0.18;
      } else if (m.state === 'fade' && m.timer <= 0) {
        this.mines.splice(i, 1);
      }
    }

    // Passive score trickle while surviving
    this.score += dt * 4;

    // Fade afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i -= 1) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    this.updateParticles(dt);
  }

  private updateParticles(dt: number) {
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = 0; i < this.floatingTexts.length; i += 1) {
      const f = this.floatingTexts[i];
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        continue;
      }
      f.y += f.vy * dt;
      f.vy *= 0.92;
    }
  }

  private render() {
    const ctx = this.ctx;
    ctx.save();

    // Base deep navy robotics arena floor
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle camera shake offset
    if (this.shakeIntensity > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    // Crisp slate architectural tile grid
    const tile = 64;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = tile; x < this.width; x += tile) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = tile; y < this.height; y += tile) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // Recessed perimeter guide rail
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, this.width - 28, this.height - 28);

    // EMP Sector-Clear shockwave
    if (this.empRingAlpha > 0) {
      ctx.strokeStyle = `rgba(96, 165, 250, ${this.empRingAlpha})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(this.px, this.py, this.empRingRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Lancer beams & windup telegraphs
    for (const l of this.lancers) {
      if (l.state === 'windup') {
        const progress = 1 - l.timer / l.windupDuration;
        ctx.save();
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.35 + progress * 0.6})`;
        ctx.lineWidth = 2 + progress * 2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        if (l.orientation === 'h') {
          ctx.moveTo(0, l.pos);
          ctx.lineTo(this.width, l.pos);
        } else {
          ctx.moveTo(l.pos, 0);
          ctx.lineTo(l.pos, this.height);
        }
        ctx.stroke();
        ctx.restore();
      } else if (l.state === 'fire' || l.state === 'fade') {
        const alpha = l.state === 'fire' ? 0.92 : Math.max(0, l.timer / 0.18);
        ctx.fillStyle = `rgba(245, 158, 11, ${alpha * 0.25})`;
        if (l.orientation === 'h') {
          ctx.fillRect(0, l.pos - l.thickness, this.width, l.thickness * 2);
          ctx.fillStyle = `rgba(254, 243, 199, ${alpha})`;
          ctx.fillRect(0, l.pos - l.thickness * 0.35, this.width, l.thickness * 0.7);
        } else {
          ctx.fillRect(l.pos - l.thickness, 0, l.thickness * 2, this.height);
          ctx.fillStyle = `rgba(254, 243, 199, ${alpha})`;
          ctx.fillRect(l.pos - l.thickness * 0.35, 0, l.thickness * 0.7, this.height);
        }
      }
    }

    // Pulse mines
    for (const m of this.mines) {
      if (m.state === 'arming') {
        const progress = 1 - m.timer / m.armDuration;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.blastRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(239, 68, 68, ${0.35 + progress * 0.55})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.blastRadius * progress, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const alpha = m.state === 'blast' ? 0.85 : Math.max(0, m.timer / 0.18);
        ctx.fillStyle = `rgba(239, 68, 68, ${alpha * 0.38})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.blastRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(254, 202, 202, ${alpha})`;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }

    // Relay Beacon with warm amber light pool
    const bx = this.beacon.x;
    const by = this.beacon.y;
    const bPulse = Math.sin(this.beacon.pulse) * 0.18 + 1;
    const glow = ctx.createRadialGradient(bx, by, 4, bx, by, 58 * bPulse);
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.42)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, 58 * bPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(this.beacon.spawnScale, this.beacon.spawnScale);
    ctx.rotate(this.beacon.pulse * 0.35);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Seekers
    for (const s of this.seekers) {
      ctx.save();
      ctx.translate(s.x, s.y);
      const ang = Math.atan2(s.vy, s.vx);
      ctx.rotate(ang);
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(s.radius + 4, 0);
      ctx.lineTo(-s.radius, -s.radius * 0.85);
      ctx.lineTo(-s.radius * 0.45, 0);
      ctx.lineTo(-s.radius, s.radius * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FCA5A5';
      ctx.beginPath();
      ctx.arc(2, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player dash afterimages
    for (const img of this.afterimages) {
      const alpha = (img.life / 0.22) * 0.35;
      ctx.save();
      ctx.translate(img.x, img.y);
      ctx.rotate(img.angle);
      ctx.fillStyle = `rgba(96, 165, 250, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-14, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Player craft
    ctx.save();
    ctx.translate(this.px, this.py);
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0 && this.dashTimer <= 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.rotate(this.pAngle);
    ctx.scale(this.squashX, this.squashY);

    // Subtle electric blue core glow
    const pGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    pGlow.addColorStop(0, this.dashTimer > 0 ? 'rgba(96, 165, 250, 0.55)' : 'rgba(37, 99, 235, 0.35)');
    pGlow.addColorStop(1, 'rgba(37, 99, 235, 0)');
    ctx.fillStyle = pGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.hitFlash > 0 ? '#FFFFFF' : this.dashTimer > 0 ? '#93C5FD' : '#2563EB';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-14, -13);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-14, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Pooled particles
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score texts
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < this.floatingTexts.length; i += 1) {
      const f = this.floatingTexts[i];
      if (!f.active) continue;
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // Brief sector-up blue tint flash
    if (this.sectorFlashAlpha > 0) {
      ctx.fillStyle = `rgba(59, 130, 246, ${this.sectorFlashAlpha})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    ctx.restore();
  }
}
