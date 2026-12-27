import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type SpireDifficulty = 'cruise' | 'swift' | 'apex';
export type SpireGamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface SpireHudSnapshot {
  phase: SpireGamePhase;
  score: number;
  bestScore: number;
  distanceM: number;
  bestDistanceM: number;
  zone: number;
  zoneName: string;
  speedKmh: number;
  combo: number;
  shield: number;
  maxShield: number;
  boostReady: boolean;
  boostRatio: number; // 0..1
  ringsCollected: number;
  nearMisses: number;
  muted: boolean;
  difficulty: SpireDifficulty;
}

interface ObstacleEntity {
  kind: 'pylon' | 'barrier' | 'mine';
  mesh: THREE.Group;
  laneX: number;
  z: number;
  halfWidth: number;
  height: number;
  passed: boolean;
  nearMissScored: boolean;
  hit: boolean;
  phaseOffset: number;
}

interface RingEntity {
  mesh: THREE.Group;
  laneX: number;
  y: number;
  z: number;
  collected: boolean;
}

interface ParticleEntity {
  active: boolean;
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const DIFFICULTY_CFG: Record<
  SpireDifficulty,
  { baseSpeed: number; maxSpeed: number; spawnGap: number; maxShield: number }
> = {
  cruise: { baseSpeed: 28, maxSpeed: 54, spawnGap: 25, maxShield: 3 },
  swift: { baseSpeed: 35, maxSpeed: 64, spawnGap: 21, maxShield: 3 },
  apex: { baseSpeed: 42, maxSpeed: 74, spawnGap: 18, maxShield: 2 },
};

const ZONE_PALETTES = [
  { name: 'Dawn Causeway', sky: 0xdceaf7, fog: 0xdceaf7, sun: 0xfff1d6 },
  { name: 'Amber Gorge', sky: 0xeed9c4, fog: 0xebd4be, sun: 0xffe4b5 },
  { name: 'Monolith Ridge', sky: 0xd3e1ee, fog: 0xcfddec, sun: 0xfff5e4 },
  { name: 'Sunlit Spire', sky: 0xf4dec8, fog: 0xf0d8c0, sun: 0xffd59e },
];

const BEST_STORAGE_KEY = 'nexora_sunward_spire_best_v1';
const TRACK_HALF_WIDTH = 7.4;
const LANE_CENTERS = [-5.0, -2.5, 0, 2.5, 5.0];

// Pre-allocated math helpers outside the render loop (zero GC)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _targetSky = new THREE.Color();
const _targetSun = new THREE.Color();

class SpireAudio {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  ring(combo: number) {
    const base = 520 + Math.min(combo, 10) * 48;
    this.playTone(base, base * 1.25, 0.14, 'triangle', 0.11);
    this.playTone(base * 1.5, base * 1.85, 0.11, 'sine', 0.07, 0.04);
  }

  jump() {
    this.playTone(210, 440, 0.16, 'triangle', 0.08);
  }

  boost() {
    this.playTone(180, 520, 0.24, 'sawtooth', 0.05);
    this.playTone(360, 190, 0.2, 'triangle', 0.06, 0.04);
  }

  nearMiss() {
    this.playTone(740, 1020, 0.08, 'sine', 0.045);
  }

  hit() {
    this.playTone(170, 52, 0.28, 'sawtooth', 0.12);
    this.playTone(105, 42, 0.22, 'square', 0.05, 0.02);
  }

  zoneUp() {
    [440, 554.37, 659.25, 880].forEach((n, i) =>
      this.playTone(n, n, 0.22, 'triangle', 0.075, i * 0.06)
    );
  }

  gameOver() {
    [330, 277.18, 220].forEach((n, i) =>
      this.playTone(n, n * 0.9, 0.28, 'triangle', 0.09, i * 0.11)
    );
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

function createCausewayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm honed limestone deck base
  ctx.fillStyle = '#E8DFCF';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle stone grain speckles
  for (let i = 0; i < 2400; i += 1) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const alpha = 0.03 + Math.random() * 0.05;
    ctx.fillStyle = Math.random() < 0.5 ? `rgba(120, 104, 84, ${alpha})` : `rgba(255,255,255,${alpha})`;
    ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 2);
  }

  // Carved lane joints
  ctx.strokeStyle = 'rgba(130, 114, 92, 0.28)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 102.4) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Outer electric-cobalt guide strips inlaid in stone
  ctx.fillStyle = '#2563EB';
  ctx.fillRect(10, 0, 10, 512);
  ctx.fillRect(492, 0, 10, 512);

  // Subtle center chevron guide marks
  ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
  ctx.beginPath();
  ctx.moveTo(256, 40);
  ctx.lineTo(286, 76);
  ctx.lineTo(256, 66);
  ctx.lineTo(226, 76);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(256, 296);
  ctx.lineTo(286, 332);
  ctx.lineTo(256, 322);
  ctx.lineTo(226, 332);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  grad.addColorStop(0, 'rgba(20, 28, 42, 0.55)');
  grad.addColorStop(0.6, 'rgba(20, 28, 42, 0.18)');
  grad.addColorStop(1, 'rgba(20, 28, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SunwardSpireEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: SpireHudSnapshot) => void;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private fog: THREE.FogExp2;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private audio = new SpireAudio();

  private width = 1280;
  private height = 720;
  private frameId = 0;
  private isTimeoutId = false;
  private destroyed = false;
  private lastTs = 0;
  private hudTimer = 0;
  private elapsedTotal = 0;

  // Game state
  private phase: SpireGamePhase = 'TITLE_MENU';
  private difficulty: SpireDifficulty = 'cruise';
  private score = 0;
  private bestScore = 0;
  private distanceM = 0;
  private bestDistanceM = 0;
  private zone = 1;
  private combo = 0;
  private comboTimer = 0;
  private shield = 3;
  private maxShield = 3;
  private ringsCollected = 0;
  private nearMisses = 0;

  // Player kinematics
  private craftGroup: THREE.Group;
  private craftThrusterL!: THREE.Mesh;
  private craftThrusterR!: THREE.Mesh;
  private craftHullMat!: THREE.MeshStandardMaterial;
  private contactShadow: THREE.Mesh;
  private px = 0;
  private pvx = 0;
  private py = 0.72;
  private pvy = 0;
  private grounded = true;
  private bankAngle = 0;
  private pitchAngle = 0;
  private invulnTimer = 0;
  private hitFlash = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  // Actions / input buffering
  private boostTimer = 0;
  private boostCooldown = 0;
  private readonly boostDuration = 0.85;
  private readonly boostMaxCooldown = 2.4;
  private jumpBufferTimer = 0;
  private coyoteTimer = 0;
  private boostBufferTimer = 0;
  private heldKeys = new Set<string>();
  private touchSteer = 0;

  // World scenery & entities
  private causewayTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private mesasMesh: THREE.InstancedMesh;
  private archGroups: THREE.Group[] = [];
  private mesaData: Array<{ x: number; z: number; sx: number; sy: number; sz: number; rot: number }> = [];

  private obstacles: ObstacleEntity[] = [];
  private rings: RingEntity[] = [];
  private particles: ParticleEntity[] = [];
  private nextSpawnZ = -48;
  private currentSpeed = 28;
  private trackOffset = 0;

  // Shared materials / geometries for disposal
  private pylonGeo = new THREE.BoxGeometry(1.75, 4.6, 1.75);
  private pylonPlinthGeo = new THREE.BoxGeometry(2.1, 0.55, 2.1);
  private pylonCapGeo = new THREE.ConeGeometry(1.25, 1.15, 4);
  private sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xc98a5f,
    roughness: 0.86,
    metalness: 0.05,
  });
  private bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xa4713a,
    roughness: 0.28,
    metalness: 0.88,
  });
  private barrierPostGeo = new THREE.CylinderGeometry(0.16, 0.22, 1.55, 8);
  private barrierBarGeo = new THREE.BoxGeometry(3.2, 0.42, 0.36);
  private barrierGlowMat = new THREE.MeshStandardMaterial({
    color: 0xd9483b,
    emissive: 0x991b1b,
    emissiveIntensity: 0.55,
    roughness: 0.32,
    metalness: 0.4,
  });
  private mineCoreGeo = new THREE.OctahedronGeometry(0.85, 0);
  private mineRingGeo = new THREE.TorusGeometry(1.18, 0.1, 8, 20);
  private mineMat = new THREE.MeshStandardMaterial({
    color: 0x263245,
    roughness: 0.35,
    metalness: 0.82,
  });
  private ringTorusGeo = new THREE.TorusGeometry(1.05, 0.14, 12, 28);
  private ringCoreGeo = new THREE.OctahedronGeometry(0.32, 0);
  private ringMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.86,
  });
  private particleGeo = new THREE.OctahedronGeometry(0.16, 0);

  constructor(container: HTMLElement, onHudUpdate: (snapshot: SpireHudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    this.width = Math.max(320, container.clientWidth || window.innerWidth);
    this.height = Math.max(240, container.clientHeight || window.innerHeight);

    this.loadBest();

    // Renderer configured cleanly for both GPU and software WebGL
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene, horizon fog & studio RoomEnvironment reflections
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(ZONE_PALETTES[0].sky);
    this.fog = new THREE.FogExp2(ZONE_PALETTES[0].fog, 0.0085);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, this.width / this.height, 0.2, 320);
    this.camera.position.set(4.2, 4.6, 9.8);
    this.camera.lookAt(0, 1.2, -12);

    // Balanced warm/cool outdoor daylight rig (1 shadow-casting key light)
    this.hemiLight = new THREE.HemisphereLight(0xdceeff, 0xc7956d, 0.9);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(ZONE_PALETTES[0].sun, 2.1);
    this.sunLight.position.set(28, 46, 22);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 140;
      this.sunLight.shadow.camera.left = -24;
      this.sunLight.shadow.camera.right = 24;
      this.sunLight.shadow.camera.top = 36;
      this.sunLight.shadow.camera.bottom = -36;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
    rimLight.position.set(-18, 12, -26);
    this.scene.add(rimLight);

    // Textures
    this.causewayTex = createCausewayTexture();
    this.causewayTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.shadowTex = createContactShadowTexture();

    // Extended canyon viaduct deck & sweeping parapet curbs
    this.buildCauseway();

    // Distant sculpted sandstone mesas via InstancedMesh (natural outdoor perimeter)
    this.mesasMesh = this.buildMesas();

    // Overhead carved monolith arches scrolling past
    this.buildArches();

    // Composite hero glider craft (8 distinct PBR parts!)
    this.craftGroup = this.buildHeroCraft();
    this.craftGroup.position.set(0, this.py, 0);
    this.scene.add(this.craftGroup);

    // Contact shadow grounded directly on deck beneath craft
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 4.4), shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(0, 0.04, 0);
    this.scene.add(this.contactShadow);

    // Pre-allocate spark burst particle pool
    for (let i = 0; i < 48; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ active: false, mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.45 });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.lastTs = performance.now();
    this.tick();
  }

  private buildCauseway() {
    // Primary stone deck
    const deckMat = new THREE.MeshStandardMaterial({
      map: this.causewayTex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF_WIDTH * 2 + 1.2, 1.2, 280), deckMat);
    deck.position.set(0, -0.6, -105);
    deck.receiveShadow = true;
    this.scene.add(deck);

    // Raised stone side curbs
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xcbbca4,
      roughness: 0.72,
      metalness: 0.12,
    });
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 280), curbMat);
      curb.position.set(side * (TRACK_HALF_WIDTH + 0.55), 0.12, -105);
      curb.receiveShadow = true;
      this.scene.add(curb);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 280), this.bronzeMat);
      rail.position.set(side * (TRACK_HALF_WIDTH + 0.25), 0.45, -105);
      this.scene.add(rail);
    }

    // Vast sunlit valley floor far below so outdoor space feels open & grounded
    const valleyMat = new THREE.MeshStandardMaterial({
      color: 0xd9b38f,
      roughness: 0.96,
      metalness: 0,
    });
    const valley = new THREE.Mesh(new THREE.PlaneGeometry(520, 420), valleyMat);
    valley.rotation.x = -Math.PI / 2;
    valley.position.set(0, -24, -120);
    this.scene.add(valley);
  }

  private buildMesas(): THREE.InstancedMesh {
    const count = 42;
    const geo = new THREE.CylinderGeometry(0.68, 1.15, 1, 7);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.02,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;

    const palette = [0xc98b63, 0xd8a37c, 0xb87650, 0xdfc09d];
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (22 + Math.random() * 58);
      const z = -Math.random() * 240 + 20;
      const sx = 8 + Math.random() * 14;
      const sy = 22 + Math.random() * 48;
      const sz = 8 + Math.random() * 14;
      const rot = Math.random() * Math.PI * 2;
      this.mesaData.push({ x, z, sx, sy, sz, rot });
      _dummy.position.set(x, -24 + sy * 0.5, z);
      _dummy.rotation.set(0, rot, 0);
      _dummy.scale.set(sx, sy, sz);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      _color.setHex(palette[i % palette.length]);
      mesh.setColorAt(i, _color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.scene.add(mesh);
    return mesh;
  }

  private buildArches() {
    const pillarGeo = new THREE.BoxGeometry(1.6, 13.5, 2.0);
    const lintelGeo = new THREE.BoxGeometry(TRACK_HALF_WIDTH * 2 + 5.2, 1.5, 2.2);
    const trimGeo = new THREE.BoxGeometry(TRACK_HALF_WIDTH * 2 + 5.6, 0.25, 2.4);

    for (let i = 0; i < 4; i += 1) {
      const g = new THREE.Group();
      const left = new THREE.Mesh(pillarGeo, this.sandstoneMat);
      left.position.set(-(TRACK_HALF_WIDTH + 1.8), 6.2, 0);
      const right = new THREE.Mesh(pillarGeo, this.sandstoneMat);
      right.position.set(TRACK_HALF_WIDTH + 1.8, 6.2, 0);
      const top = new THREE.Mesh(lintelGeo, this.sandstoneMat);
      top.position.set(0, 12.6, 0);
      const trim = new THREE.Mesh(trimGeo, this.bronzeMat);
      trim.position.set(0, 11.75, 0);
      g.add(left, right, top, trim);
      g.position.z = -35 - i * 58;
      this.scene.add(g);
      this.archGroups.push(g);
    }
  }

  private buildHeroCraft(): THREE.Group {
    const group = new THREE.Group();

    // 1. Primary ivory ceramic fuselage
    this.craftHullMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      roughness: 0.3,
      metalness: 0.14,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.56,
      metalness: 0.45,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.28,
      metalness: 0.65,
    });
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1,
      ior: 1.5,
      transmission: this.isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.55 : 1,
    });
    const thrusterMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.88,
    });

    // Nose-to-tail sculpted fuselage
    const hull = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.9, 6), this.craftHullMat);
    hull.rotation.x = -Math.PI / 2;
    hull.scale.set(1.15, 1, 0.56);
    hull.castShadow = true;
    group.add(hull);

    // Rear engine block
    const tailBlock = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.38, 0.9), wingMat);
    tailBlock.position.set(0, 0.02, 1.15);
    tailBlock.castShadow = true;
    group.add(tailBlock);

    // Swept delta wings (left + right extruded shapes)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(1.85, -0.78);
    wingShape.lineTo(1.68, -1.12);
    wingShape.lineTo(0, -0.72);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });

    const rightWing = new THREE.Mesh(wingGeo, this.craftHullMat);
    rightWing.rotation.x = Math.PI / 2;
    rightWing.position.set(0.32, 0.02, 0.35);
    rightWing.castShadow = true;
    group.add(rightWing);

    const leftWing = new THREE.Mesh(wingGeo, this.craftHullMat);
    leftWing.rotation.x = Math.PI / 2;
    leftWing.scale.x = -1;
    leftWing.position.set(-0.32, 0.02, 0.35);
    leftWing.castShadow = true;
    group.add(leftWing);

    // Cobalt winglet stabilizers
    const finGeo = new THREE.BoxGeometry(0.08, 0.56, 0.72);
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, trimMat);
      fin.position.set(side * 2.02, 0.24, 1.15);
      fin.rotation.z = side * -0.22;
      group.add(fin);
    }

    // Brushed bronze dorsal spine
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 1.75), this.bronzeMat);
    spine.position.set(0, 0.32, 0.38);
    group.add(spine);

    // Smoked sapphire canopy dome
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), canopyMat);
    canopy.scale.set(0.85, 0.55, 1.65);
    canopy.position.set(0, 0.3, -0.18);
    group.add(canopy);

    // Twin thruster nozzles + dynamic glow cones
    const flameGeo = new THREE.ConeGeometry(0.18, 1.05, 8);
    this.craftThrusterL = new THREE.Mesh(flameGeo, thrusterMat);
    this.craftThrusterL.rotation.x = Math.PI / 2;
    this.craftThrusterL.position.set(-0.34, 0.02, 1.98);
    this.craftThrusterR = new THREE.Mesh(flameGeo, thrusterMat);
    this.craftThrusterR.rotation.x = Math.PI / 2;
    this.craftThrusterR.position.set(0.34, 0.02, 1.98);
    group.add(this.craftThrusterL, this.craftThrusterR);

    return group;
  }

  private loadBest() {
    try {
      const raw = localStorage.getItem(BEST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { score?: number; distance?: number };
        if (Number.isFinite(parsed.score)) this.bestScore = Math.max(0, Math.round(parsed.score!));
        if (Number.isFinite(parsed.distance)) {
          this.bestDistanceM = Math.max(0, Math.round(parsed.distance!));
        }
      }
    } catch {
      // Ignore storage failures
    }
  }

  private saveBest() {
    let changed = false;
    if (this.score > this.bestScore) {
      this.bestScore = Math.round(this.score);
      changed = true;
    }
    if (this.distanceM > this.bestDistanceM) {
      this.bestDistanceM = Math.round(this.distanceM);
      changed = true;
    }
    if (changed) {
      try {
        localStorage.setItem(
          BEST_STORAGE_KEY,
          JSON.stringify({ score: this.bestScore, distance: this.bestDistanceM })
        );
      } catch {
        // Ignore
      }
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private handleResize = () => {
    if (this.destroyed) return;
    this.width = Math.max(320, this.container.clientWidth || window.innerWidth);
    this.height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  };

  private handleBlur = () => {
    this.heldKeys.clear();
    this.touchSteer = 0;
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
      if (this.phase === 'PLAYING') this.setPaused(true);
      else if (this.phase === 'PAUSED') this.setPaused(false);
      return;
    }

    if (this.phase === 'GAME_OVER' && (code === 'Enter' || code === 'Space')) {
      this.startGame(this.difficulty);
      return;
    }

    if (this.phase === 'PLAYING') {
      const wasHeld = this.heldKeys.has(code);
      this.heldKeys.add(code);
      if (!wasHeld && (code === 'Space' || code === 'KeyW' || code === 'ArrowUp')) {
        this.jumpBufferTimer = 0.13;
      }
      if (!wasHeld && (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE')) {
        this.boostBufferTimer = 0.14;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  setDifficulty(diff: SpireDifficulty) {
    this.difficulty = diff;
    this.emitHud();
  }

  toggleMute() {
    this.audio.muted = !this.audio.muted;
    this.emitHud();
  }

  setPaused(paused: boolean) {
    if (paused && this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.heldKeys.clear();
      this.touchSteer = 0;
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
    this.touchSteer = 0;
    this.clearEntities();
    this.px = 0;
    this.pvx = 0;
    this.py = 0.72;
    this.pvy = 0;
    this.bankAngle = 0;
    this.pitchAngle = 0;
    this.emitHud();
  }

  setTouchSteer(dir: -1 | 0 | 1) {
    this.touchSteer = dir;
  }

  triggerJump() {
    if (this.phase === 'PLAYING') this.jumpBufferTimer = 0.13;
  }

  triggerBoost() {
    if (this.phase === 'PLAYING') this.boostBufferTimer = 0.14;
  }

  private clearEntities() {
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    this.obstacles = [];
    for (const r of this.rings) this.scene.remove(r.mesh);
    this.rings = [];
  }

  startGame(diff?: SpireDifficulty) {
    if (diff) this.difficulty = diff;
    const cfg = DIFFICULTY_CFG[this.difficulty];
    this.clearEntities();

    this.phase = 'PLAYING';
    this.score = 0;
    this.distanceM = 0;
    this.zone = 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxShield = cfg.maxShield;
    this.shield = cfg.maxShield;
    this.ringsCollected = 0;
    this.nearMisses = 0;
    this.currentSpeed = cfg.baseSpeed;

    this.px = 0;
    this.pvx = 0;
    this.py = 0.72;
    this.pvy = 0;
    this.grounded = true;
    this.bankAngle = 0;
    this.pitchAngle = 0;
    this.invulnTimer = 0.9;
    this.hitFlash = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.boostTimer = 0;
    this.boostCooldown = 0;
    this.jumpBufferTimer = 0;
    this.boostBufferTimer = 0;
    this.heldKeys.clear();
    this.touchSteer = 0;

    this.nextSpawnZ = -46;
    for (let i = 0; i < 6; i += 1) {
      this.spawnWave(this.nextSpawnZ);
      this.nextSpawnZ -= cfg.spawnGap;
    }

    this.emitHud();
  }

  private spawnWave(z: number) {
    const laneIdx = Math.floor(Math.random() * LANE_CENTERS.length);
    const laneX = LANE_CENTERS[laneIdx];
    const roll = Math.random();

    if (roll < 0.44) {
      // Sandstone pylon
      this.addObstacle('pylon', laneX, z);
      if (Math.random() < 0.48 + Math.min(0.25, this.zone * 0.05)) {
        const alt = (laneIdx + 1 + Math.floor(Math.random() * 3)) % LANE_CENTERS.length;
        this.addObstacle('pylon', LANE_CENTERS[alt], z - 1.5);
      }
    } else if (roll < 0.74) {
      // Jumpable hover barrier gate
      this.addObstacle('barrier', laneX, z);
    } else {
      // Descending spinning sentinel mine
      this.addObstacle('mine', laneX, z);
    }

    // Spawn an inviting amber Solar Ring in an open lane
    const ringLaneIdx = (laneIdx + 2) % LANE_CENTERS.length;
    const ringX = LANE_CENTERS[ringLaneIdx];
    this.addRing(ringX, roll >= 0.44 && roll < 0.74 ? 2.15 : 1.05, z - 6);
  }

  private addObstacle(kind: 'pylon' | 'barrier' | 'mine', laneX: number, z: number) {
    const g = new THREE.Group();
    if (kind === 'pylon') {
      const plinth = new THREE.Mesh(this.pylonPlinthGeo, this.bronzeMat);
      plinth.position.y = 0.275;
      const body = new THREE.Mesh(this.pylonGeo, this.sandstoneMat);
      body.position.y = 2.55;
      body.castShadow = !this.isSoftwareGl;
      body.receiveShadow = true;
      const cap = new THREE.Mesh(this.pylonCapGeo, this.bronzeMat);
      cap.position.y = 5.42;
      cap.rotation.y = Math.PI / 4;
      g.add(plinth, body, cap);
      g.position.set(laneX, 0, z);
      this.scene.add(g);
      this.obstacles.push({
        kind,
        mesh: g,
        laneX,
        z,
        halfWidth: 0.96,
        height: 5.5,
        passed: false,
        nearMissScored: false,
        hit: false,
        phaseOffset: Math.random() * Math.PI * 2,
      });
    } else if (kind === 'barrier') {
      const postL = new THREE.Mesh(this.barrierPostGeo, this.bronzeMat);
      postL.position.set(-1.55, 0.775, 0);
      const postR = new THREE.Mesh(this.barrierPostGeo, this.bronzeMat);
      postR.position.set(1.55, 0.775, 0);
      const bar = new THREE.Mesh(this.barrierBarGeo, this.barrierGlowMat);
      bar.position.set(0, 0.72, 0);
      g.add(postL, postR, bar);
      g.position.set(laneX, 0, z);
      this.scene.add(g);
      this.obstacles.push({
        kind,
        mesh: g,
        laneX,
        z,
        halfWidth: 1.55,
        height: 1.15,
        passed: false,
        nearMissScored: false,
        hit: false,
        phaseOffset: 0,
      });
    } else {
      const core = new THREE.Mesh(this.mineCoreGeo, this.mineMat);
      const halo = new THREE.Mesh(this.mineRingGeo, this.barrierGlowMat);
      halo.rotation.x = Math.PI / 2;
      g.add(core, halo);
      g.position.set(laneX, 1.3, z);
      this.scene.add(g);
      this.obstacles.push({
        kind,
        mesh: g,
        laneX,
        z,
        halfWidth: 1.0,
        height: 2.2,
        passed: false,
        nearMissScored: false,
        hit: false,
        phaseOffset: Math.random() * Math.PI * 2,
      });
    }
  }

  private addRing(laneX: number, y: number, z: number) {
    const g = new THREE.Group();
    const torus = new THREE.Mesh(this.ringTorusGeo, this.ringMat);
    const core = new THREE.Mesh(this.ringCoreGeo, this.ringMat);
    g.add(torus, core);
    g.position.set(laneX, y, z);
    this.scene.add(g);
    this.rings.push({ mesh: g, laneX, y, z, collected: false });
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 12) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i += 1) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0.35 + Math.random() * 0.25;
      p.maxLife = p.life;
      p.vx = (Math.random() - 0.5) * 14;
      p.vy = 2 + Math.random() * 9;
      p.vz = (Math.random() - 0.5) * 14;
      p.mesh.position.set(x, y, z);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      p.mesh.visible = true;
      spawned += 1;
    }
  }

  private emitHud() {
    const pal = ZONE_PALETTES[(this.zone - 1) % ZONE_PALETTES.length];
    this.onHudUpdate({
      phase: this.phase,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      distanceM: Math.round(this.distanceM),
      bestDistanceM: Math.round(this.bestDistanceM),
      zone: this.zone,
      zoneName: pal.name,
      speedKmh: Math.round(this.currentSpeed * 3.6),
      combo: this.combo,
      shield: this.shield,
      maxShield: this.maxShield,
      boostReady: this.boostCooldown <= 0,
      boostRatio:
        this.boostCooldown <= 0
          ? 1
          : Math.max(0, 1 - this.boostCooldown / this.boostMaxCooldown),
      ringsCollected: this.ringsCollected,
      nearMisses: this.nearMisses,
      muted: this.audio.muted,
      difficulty: this.difficulty,
    });
  }

  private takeHit() {
    if (this.invulnTimer > 0 || this.boostTimer > 0) return;
    this.shield -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.invulnTimer = 1.2;
    this.hitFlash = 0.22;
    this.hitstopTimer = 0.05;
    this.shakeIntensity = 0.65;
    this.spawnBurst(this.px, this.py, 0, 0xd9483b, 16);
    this.audio.hit();

    if (this.shield <= 0) {
      this.saveBest();
      this.phase = 'GAME_OVER';
      this.audio.gameOver();
    }
    this.emitHud();
  }

  private tick = () => {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTotal += dt;

    if (this.phase === 'TITLE_MENU') {
      this.updateTitle(dt);
    } else if (this.phase === 'PLAYING') {
      this.updatePlaying(dt);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08 && this.phase === 'PLAYING') {
      this.hudTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw();
    } else {
      this.isTimeoutId = false;
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private scheduleAfterDraw() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush?.();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.isTimeoutId = true;
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.isTimeoutId = true;
        this.frameId = window.setTimeout(this.tick, 80);
      }
    };
    this.isTimeoutId = true;
    this.frameId = window.setTimeout(poll, 5);
  }

  private scrollWorld(speed: number, dt: number) {
    this.trackOffset = (this.trackOffset + speed * dt) % 20;
    this.causewayTex.offset.y = this.trackOffset * 0.7;

    for (const arch of this.archGroups) {
      arch.position.z += speed * dt;
      if (arch.position.z > 28) {
        arch.position.z -= 232;
      }
    }

    // Scroll canyon mesas via instanced matrix updates
    for (let i = 0; i < this.mesaData.length; i += 1) {
      const m = this.mesaData[i];
      m.z += speed * 0.65 * dt;
      if (m.z > 32) {
        m.z -= 255;
      }
      _dummy.position.set(m.x, -24 + m.sy * 0.5, m.z);
      _dummy.rotation.set(0, m.rot, 0);
      _dummy.scale.set(m.sx, m.sy, m.sz);
      _dummy.updateMatrix();
      this.mesasMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.mesasMesh.instanceMatrix.needsUpdate = true;
  }

  private updateTitle(dt: number) {
    this.scrollWorld(16, dt);
    const sway = Math.sin(this.elapsedTotal * 0.85) * 1.4;
    this.px = THREE.MathUtils.damp(this.px, sway, 3, dt);
    this.py = 0.82 + Math.sin(this.elapsedTotal * 2.1) * 0.08;
    this.craftGroup.position.set(this.px, this.py, 0);
    this.craftGroup.rotation.set(0.03, 0, -sway * 0.14);
    this.contactShadow.position.set(this.px, 0.04, 0);
    const flamePulse = 0.9 + Math.sin(this.elapsedTotal * 18) * 0.14;
    this.craftThrusterL.scale.set(1, flamePulse, 1);
    this.craftThrusterR.scale.set(1, flamePulse, 1);

    // Frame hero glider on the right side leaving calm negative space on the left for title SVG
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.px - 2.6, 2.2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 3.25, 2.2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 8.6, 2.2, dt);
    this.camera.lookAt(this.px - 2.2, 1.0, -14);
    this.updateParticles(dt);
  }

  private updatePlaying(dt: number) {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    const cfg = DIFFICULTY_CFG[this.difficulty];
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.4);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.boostBufferTimer = Math.max(0, this.boostBufferTimer - dt);
    this.boostCooldown = Math.max(0, this.boostCooldown - dt);

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Trigger buffered Boost
    if (this.boostBufferTimer > 0 && this.boostCooldown <= 0 && this.boostTimer <= 0) {
      this.boostBufferTimer = 0;
      this.boostTimer = this.boostDuration;
      this.boostCooldown = this.boostMaxCooldown;
      this.audio.boost();
      this.spawnBurst(this.px, this.py, 1.5, 0x60a5fa, 10);
    }

    const boostMult = this.boostTimer > 0 ? 1.48 : 1.0;
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);

    // Distance, zone progression & smooth speed ramp
    const targetSpeed = Math.min(cfg.maxSpeed, cfg.baseSpeed + (this.distanceM / 450) * 8);
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, targetSpeed * boostMult, 4, dt);
    const travel = this.currentSpeed * dt;
    this.distanceM += travel;
    this.score += travel * (this.boostTimer > 0 ? 1.8 : 1.0);
    this.saveBest();

    const newZone = 1 + Math.floor(this.distanceM / 400);
    if (newZone > this.zone) {
      this.zone = newZone;
      this.score += 250;
      if (this.shield < this.maxShield) this.shield += 1;
      this.audio.zoneUp();
      this.emitHud();
    }

    // Smooth atmospheric sky/fog transition per Zone
    const pal = ZONE_PALETTES[(this.zone - 1) % ZONE_PALETTES.length];
    _targetSky.setHex(pal.sky);
    _targetSun.setHex(pal.sun);
    (this.scene.background as THREE.Color).lerp(_targetSky, Math.min(1, dt * 0.8));
    this.fog.color.lerp(_targetSky, Math.min(1, dt * 0.8));
    this.sunLight.color.lerp(_targetSun, Math.min(1, dt * 0.8));

    // Steering input
    let steer = this.touchSteer;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) steer -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) steer += 1;
    steer = Math.max(-1, Math.min(1, steer));

    const maxLatSpeed = this.boostTimer > 0 ? 20.5 : 16.5;
    this.pvx = THREE.MathUtils.damp(this.pvx, steer * maxLatSpeed, 11, dt);
    this.px = THREE.MathUtils.clamp(this.px + this.pvx * dt, -TRACK_HALF_WIDTH + 1.15, TRACK_HALF_WIDTH - 1.15);

    // Jump with coyote time + input buffering
    if (this.grounded) this.coyoteTimer = 0.09;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.grounded = false;
      this.pvy = 13.5;
      this.audio.jump();
      this.spawnBurst(this.px, 0.25, 0.6, 0x93c5fd, 6);
    }

    if (!this.grounded) {
      this.pvy -= 36 * dt;
      this.py += this.pvy * dt;
      if (this.py <= 0.72) {
        this.py = 0.72;
        this.pvy = 0;
        this.grounded = true;
      }
    } else {
      this.py = 0.72 + Math.sin(this.elapsedTotal * 5) * 0.04;
    }

    // Visual banking, pitch & thruster flare
    this.bankAngle = THREE.MathUtils.damp(this.bankAngle, -this.pvx * 0.036, 10, dt);
    this.pitchAngle = THREE.MathUtils.damp(this.pitchAngle, this.grounded ? 0 : this.pvy * 0.025, 8, dt);
    this.craftGroup.position.set(this.px, this.py, 0);
    this.craftGroup.rotation.set(this.pitchAngle, 0, this.bankAngle);
    this.craftGroup.visible =
      this.invulnTimer <= 0 || this.boostTimer > 0 || Math.floor(this.invulnTimer * 18) % 2 === 0;
    this.craftHullMat.emissive.setHex(this.hitFlash > 0 ? 0xffffff : 0x000000);
    this.craftHullMat.emissiveIntensity = this.hitFlash > 0 ? 0.9 : 0;

    const flameScale = this.boostTimer > 0 ? 1.95 : 0.95 + Math.sin(this.elapsedTotal * 22) * 0.14;
    this.craftThrusterL.scale.set(1, flameScale, 1);
    this.craftThrusterR.scale.set(1, flameScale, 1);
    (this.craftThrusterL.material as THREE.MeshBasicMaterial).color.setHex(
      this.boostTimer > 0 ? 0x38bdf8 : 0xf59e0b
    );

    const shadowScale = Math.max(0.45, 1 - (this.py - 0.72) * 0.14);
    this.contactShadow.position.set(this.px, 0.04, 0);
    this.contactShadow.scale.set(shadowScale, shadowScale, 1);

    // Smooth world scroll & new obstacle waves
    this.scrollWorld(this.currentSpeed, dt);

    // Update obstacles
    let farthestZ = -40;
    for (let i = this.obstacles.length - 1; i >= 0; i -= 1) {
      const o = this.obstacles[i];
      o.z += travel;
      o.mesh.position.z = o.z;

      if (o.kind === 'mine') {
        o.mesh.rotation.y += dt * 2.2;
        o.mesh.position.y = 1.25 + Math.sin(this.elapsedTotal * 3.8 + o.phaseOffset) * 0.3;
      }

      // Collision check near player craft z = 0
      if (!o.hit && Math.abs(o.z) < 1.35) {
        const dx = Math.abs(this.px - o.laneX);
        if (dx < o.halfWidth + 0.78) {
          const clearedByJump = o.kind === 'barrier' && this.py > 1.72;
          if (!clearedByJump) {
            o.hit = true;
            this.takeHit();
          }
        } else if (!o.nearMissScored && dx < o.halfWidth + 1.9 && o.z > 0.3) {
          o.nearMissScored = true;
          this.nearMisses += 1;
          this.score += 50;
          this.audio.nearMiss();
        }
      }

      if (o.z > 16) {
        this.scene.remove(o.mesh);
        this.obstacles.splice(i, 1);
      } else if (o.z < farthestZ) {
        farthestZ = o.z;
      }
    }

    const gap = Math.max(15, cfg.spawnGap - (this.zone - 1) * 1.1);
    while (farthestZ > -145) {
      const nextZ = farthestZ - gap;
      this.spawnWave(nextZ);
      farthestZ = nextZ;
    }

    // Update Solar Rings
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i];
      r.z += travel;
      r.mesh.position.z = r.z;
      r.mesh.rotation.y += dt * 2.4;

      if (!r.collected && Math.abs(r.z) < 1.8 && Math.abs(this.px - r.laneX) < 1.65 && Math.abs(this.py - r.y) < 1.65) {
        r.collected = true;
        this.ringsCollected += 1;
        this.combo += 1;
        this.comboTimer = 4.2;
        this.score += 100 + (this.combo - 1) * 25;
        this.saveBest();
        this.spawnBurst(r.laneX, r.y, 0, 0xf59e0b, 12);
        this.audio.ring(this.combo);
        this.scene.remove(r.mesh);
        this.rings.splice(i, 1);
        this.emitHud();
        continue;
      }

      if (r.z > 16) {
        this.scene.remove(r.mesh);
        this.rings.splice(i, 1);
      }
    }

    // Dynamic chase camera with boost FOV punch & decaying impact shake
    const targetFov = this.boostTimer > 0 ? 68 : 58 + Math.min(6, (this.currentSpeed - 28) * 0.14);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.px * 0.55, 6, dt) + shakeX;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 4.35 + (this.py - 0.72) * 0.25, 6, dt) + shakeY;
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.boostTimer > 0 ? 10.6 : 9.4, 5, dt);
    this.camera.lookAt(this.px * 0.35, 1.3, -18);

    this.updateParticles(dt);
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 18 * dt;
      const s = Math.max(0.1, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }
  }

  destroy() {
    this.destroyed = true;
    if (this.isTimeoutId) {
      window.clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.audio.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material?.dispose();
      }
    });
    this.causewayTex.dispose();
    this.shadowTex.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
