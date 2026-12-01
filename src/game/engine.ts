import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type {
  GamePhase,
  HudSnapshot,
  LaneIndex,
  NearMissNotification,
  PowerUpType,
  RunSummary,
} from '../types/game';
import { SoundEngine } from './audio';
import { getBestScore } from './leaderboard';
import {
  createCoinMesh,
  createCyberRunner,
  createCyberTrain,
  createHighGantry,
  createLowBarrier,
  createPowerUpMesh,
  TRAIN_HEIGHT,
  TRAIN_WIDTH,
  type CyberRunnerRig,
  type TrainVariant,
} from './models';
import { createProceduralTextures, type ProceduralTextures } from './textures';

const LANE_WIDTH = 3.4;
const LANE_POSITIONS: Record<LaneIndex, number> = {
  [-1]: -LANE_WIDTH,
  0: 0,
  1: LANE_WIDTH,
};

const SEGMENT_LENGTH = 28;
const SEGMENT_COUNT = 8;
const BASE_SPEED = 15.5;
const MAX_SPEED = 48;
const GRAVITY = 38;
const JUMP_VELOCITY = 14.4;
const SLIDE_DURATION = 0.64;
const MAGNET_DURATION = 9.0;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.13;

// Pre-allocated scratch math objects (zero GC in rAF loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);

interface ActiveTrain {
  mesh: THREE.Group;
  lane: LaneIndex;
  z: number; // center Z
  length: number;
  speed: number; // extra velocity toward +Z (0 = static, >0 = oncoming)
  variant: TrainVariant;
  nearMissClaimed: boolean;
  hornPlayed: boolean;
  active: boolean;
}

interface ActiveObstacle {
  mesh: THREE.Group;
  kind: 'barrier_low' | 'gantry_high';
  lane: LaneIndex;
  z: number;
  active: boolean;
  nearMissClaimed: boolean;
}

interface ActiveCollectible {
  mesh: THREE.Group;
  kind: 'coin' | PowerUpType;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  baseY: number;
  active: boolean;
  magnetized: boolean;
}

interface SparkParticle {
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class NeonRunnerEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public sound: SoundEngine;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextures;

  private runner!: CyberRunnerRig;
  private trackSegments: THREE.Group[] = [];
  private laneWarningMeshes: THREE.Mesh[] = [];
  private keyLight!: THREE.DirectionalLight;

  // Dynamic pools
  private trains: ActiveTrain[] = [];
  private obstacles: ActiveObstacle[] = [];
  private collectibles: ActiveCollectible[] = [];

  // Pooled particle system (InstancedMesh)
  private particleMesh!: THREE.InstancedMesh;
  private particles: SparkParticle[] = [];
  private readonly maxParticles = 140;

  // Game state
  private phase: GamePhase = 'title';
  private forwardSpeed = BASE_SPEED;
  private distance = 0;
  private score = 0;
  private coins = 0;
  private multiplier = 1;
  private maxMultiplier = 1;
  private multiplierTimer = 0;
  private nearMissCount = 0;
  private nearMissSeq = 0;
  private currentNearMiss: NearMissNotification | null = null;
  private nearMissDisplayTimer = 0;
  private bestScore = 0;

  // Runner kinematics
  private targetLane: LaneIndex = 0;
  private queuedLaneDelta = 0;
  private runnerX = 0;
  private runnerY = 0;
  private runnerVy = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private slideTimer = 0;
  private wantSlideOnLand = false;
  private runCycle = 0;
  private currentFloorY = 0;

  // Power-ups & juice
  private magnetTimeLeft = 0;
  private shieldActive = false;
  private invulnTimeLeft = 0;
  private hitstopTimer = 0;
  private cameraShake = 0;
  private spawnDistanceAccum = 0;
  private nextSpawnGap = 34;

  // Camera smoothing
  private camPos = new THREE.Vector3(4.5, 3.6, 8.2);
  private camLook = new THREE.Vector3(0, 1.3, -4);
  private titleClock = 0;

  // Loop & timing
  private frameId = 0;
  private lastTime = 0;
  private hudThrottle = 0;
  private disposed = false;

  // Touch swipe tracking
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onTouchStartBound: (e: TouchEvent) => void;
  private onTouchMoveBound: (e: TouchEvent) => void;
  private onTouchEndBound: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.sound = new SoundEngine();
    this.isSoftwareGl = detectSoftwareWebGL();
    this.bestScore = getBestScore();

    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onBlurBound = this.handleWindowBlur.bind(this);
    this.onTouchStartBound = this.handleTouchStart.bind(this);
    this.onTouchMoveBound = this.handleTouchMove.bind(this);
    this.onTouchEndBound = this.handleTouchEnd.bind(this);

    this.initScene();
    this.bindEvents();
    this.emitHud(true);

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private initScene(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070913);
    this.scene.fog = new THREE.FogExp2(0x070913, 0.0115);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 240);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Mandatory Studio Reflection Environment (RoomEnvironment) on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Lighting rig: balanced night lighting without blowing out characters
    const hemi = new THREE.HemisphereLight(0x3a64b8, 0x160c24, 0.55);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffe6cc, 1.05);
    this.keyLight.position.set(14, 24, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 75;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 18;
    this.keyLight.shadow.camera.bottom = -28;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0x00f0ff, 0.52);
    rimLight.position.set(-14, 10, -24);
    this.scene.add(rimLight);

    // Procedural textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Build infinite track & cyberpunk cityscape segments
    this.buildTrackSegments();

    // Lane warning floor strips (glow crimson/amber when oncoming train approaches)
    const warnGeo = new THREE.PlaneGeometry(2.6, 48);
    warnGeo.rotateX(-Math.PI / 2);
    ([-1, 0, 1] as LaneIndex[]).forEach((lane) => {
      const warnMat = new THREE.MeshBasicMaterial({
        color: 0xff2a6d,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const strip = new THREE.Mesh(warnGeo, warnMat);
      strip.position.set(LANE_POSITIONS[lane], 0.04, -28);
      this.scene.add(strip);
      this.laneWarningMeshes.push(strip);
    });

    // Build Cyber Runner hero character
    this.runner = createCyberRunner(this.textures);
    this.scene.add(this.runner.root);

    // Pooled spark particles
    const pGeo = new THREE.BoxGeometry(0.16, 0.16, 0.32);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        x: 0,
        y: -50,
        z: 0,
        color: new THREE.Color(0x00f0ff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Seed ambient title-screen trains so the world feels alive immediately
    this.seedAmbientTrains();

    // Post-processing bloom only on hardware GPU
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.26,
        0.3,
        1.25
      );
      this.composer.addPass(this.bloomPass);
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildTrackSegments(): void {
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadAlbedo,
      roughnessMap: this.textures.roadRoughness,
      roughness: 0.72,
      metalness: 0.25,
    });

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x99b2d8,
      roughness: 0.2,
      metalness: 0.9,
    });

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x171d2e,
      roughness: 0.65,
      metalness: 0.35,
    });

    const archMat = new THREE.MeshStandardMaterial({
      color: 0x101726,
      roughness: 0.4,
      metalness: 0.75,
    });

    const neonCyanMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.0,
      roughness: 0.2,
      metalness: 0.1,
    });

    const neonMagentaMat = new THREE.MeshStandardMaterial({
      color: 0xff2a6d,
      emissive: 0xff2a6d,
      emissiveIntensity: 1.9,
      roughness: 0.2,
      metalness: 0.1,
    });

    const bldgMat = new THREE.MeshStandardMaterial({
      map: this.textures.buildingFacade,
      emissiveMap: this.textures.buildingFacade,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
      roughness: 0.5,
      metalness: 0.4,
    });

    const roadGeo = new THREE.PlaneGeometry(13.0, SEGMENT_LENGTH);
    roadGeo.rotateX(-Math.PI / 2);

    const railGeo = new THREE.BoxGeometry(0.11, 0.08, SEGMENT_LENGTH);
    const curbGeo = new THREE.BoxGeometry(2.6, 0.36, SEGMENT_LENGTH);
    const groundExtendGeo = new THREE.PlaneGeometry(90, SEGMENT_LENGTH);
    groundExtendGeo.rotateX(-Math.PI / 2);

    const farGroundMat = new THREE.MeshStandardMaterial({
      color: 0x080b14,
      roughness: 0.9,
      metalness: 0.1,
    });

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();
      seg.position.z = 22 - i * SEGMENT_LENGTH;

      // Ground plane extending beyond playfield so outdoor world never floats in void
      const outerGround = new THREE.Mesh(groundExtendGeo, farGroundMat);
      outerGround.position.y = -0.04;
      seg.add(outerGround);

      // Asphalt & 3-lane track bed
      const road = new THREE.Mesh(roadGeo, roadMat);
      road.position.y = 0;
      road.receiveShadow = true;
      seg.add(road);

      // 6 steel rails (2 per lane)
      ([-1, 0, 1] as LaneIndex[]).forEach((lane) => {
        const cx = LANE_POSITIONS[lane];
        [-0.78, 0.78].forEach((offset) => {
          const rail = new THREE.Mesh(railGeo, railMat);
          rail.position.set(cx + offset, 0.04, 0);
          rail.receiveShadow = true;
          seg.add(rail);
        });
      });

      // Sidewalk curbs
      [-7.8, 7.8].forEach((cx) => {
        const curb = new THREE.Mesh(curbGeo, curbMat);
        curb.position.set(cx, 0.18, 0);
        curb.receiveShadow = true;
        seg.add(curb);
      });

      // Neon overhead gantry arch on each segment
      const arch = new THREE.Group();
      arch.position.set(0, 0, -SEGMENT_LENGTH * 0.25);
      [-7.0, 7.0].forEach((px) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 0.42), archMat);
        leg.position.set(px, 3.8, 0);
        arch.add(leg);

        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 6.4, 0.14),
          i % 2 === 0 ? neonCyanMat : neonMagentaMat
        );
        strip.position.set(px > 0 ? px - 0.2 : px + 0.2, 3.5, 0.16);
        arch.add(strip);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.5, 0.5), archMat);
      beam.position.set(0, 7.5, 0);
      arch.add(beam);

      const topNeon = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 0.14, 0.16),
        i % 2 === 0 ? neonMagentaMat : neonCyanMat
      );
      topNeon.position.set(0, 7.22, 0.22);
      arch.add(topNeon);
      seg.add(arch);

      // Flanking cyberpunk skyscrapers (2 per side per segment)
      [-1, 1].forEach((side) => {
        for (let b = 0; b < 2; b++) {
          const bw = 6.5 + ((i * 3 + b * 7) % 5);
          const bd = 10 + ((i * 5 + b * 3) % 4);
          const bh = 18 + ((i * 11 + b * 17) % 24);
          const bx = side * (13.2 + bw * 0.5 + (b % 2) * 2.5);
          const bz = -SEGMENT_LENGTH * 0.25 + b * (SEGMENT_LENGTH * 0.5);

          const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgMat);
          bldg.position.set(bx, bh * 0.5 - 0.2, bz);
          seg.add(bldg);

          // Glowing rooftop neon crown or vertical sign
          const signMat = (i + b) % 2 === 0 ? neonCyanMat : neonMagentaMat;
          const roofTrim = new THREE.Mesh(
            new THREE.BoxGeometry(bw + 0.2, 0.35, bd + 0.2),
            signMat
          );
          roofTrim.position.set(bx, bh - 0.6, bz);
          seg.add(roofTrim);

          const vSign = new THREE.Mesh(new THREE.BoxGeometry(0.25, 6.2, 1.4), signMat);
          vSign.position.set(bx - side * (bw * 0.5 + 0.15), 7.5 + (b % 2) * 3.5, bz);
          seg.add(vSign);
        }
      });

      this.scene.add(seg);
      this.trackSegments.push(seg);
    }
  }

  private seedAmbientTrains(): void {
    this.spawnTrain(-1, -45, 22, 24, 'express');
    this.spawnTrain(1, -105, 20, 22, 'express');
    this.spawnTrain(0, -140, 18, 0, 'ramp');
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('blur', this.onBlurBound);
    this.container.addEventListener('touchstart', this.onTouchStartBound, { passive: true });
    this.container.addEventListener('touchmove', this.onTouchMoveBound, { passive: false });
    this.container.addEventListener('touchend', this.onTouchEndBound);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  }

  private handleWindowBlur(): void {
    if (this.phase === 'playing') {
      this.pauseGame();
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    const code = e.code;

    if (code === 'KeyM') {
      this.sound.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startNewRun();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    // Support both AZERTY (ZQSD) and QWERTY (WASD) + Arrows
    if (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyQ') {
      e.preventDefault();
      this.switchLane(-1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      this.switchLane(1);
    } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ' || code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      e.preventDefault();
      this.triggerSlide();
    }
  }

  private handleTouchStart(e: TouchEvent): void {
    if (this.phase !== 'playing' || e.touches.length === 0) return;
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
    this.touchActive = true;
  }

  private handleTouchMove(e: TouchEvent): void {
    if (!this.touchActive || this.phase !== 'playing' || e.touches.length === 0) return;
    e.preventDefault();
    const dx = e.touches[0].clientX - this.touchStartX;
    const dy = e.touches[0].clientY - this.touchStartY;
    const threshold = 28;

    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      if (Math.abs(dx) > Math.abs(dy)) {
        this.switchLane(dx > 0 ? 1 : -1);
      } else if (dy < 0) {
        this.triggerJump();
      } else {
        this.triggerSlide();
      }
      this.touchActive = false;
    }
  }

  private handleTouchEnd(): void {
    this.touchActive = false;
  }

  public switchLane(delta: -1 | 1): void {
    if (this.phase !== 'playing') return;
    const next = this.targetLane + delta;
    if (next >= -1 && next <= 1) {
      this.targetLane = next as LaneIndex;
      this.sound.playLaneSwitch();
    } else {
      this.queuedLaneDelta = delta;
    }
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.isGrounded || this.coyoteTimer > 0) {
      this.executeJump();
    } else {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
    }
  }

  private executeJump(): void {
    this.runnerVy = JUMP_VELOCITY;
    this.isGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.slideTimer = 0;
    this.wantSlideOnLand = false;
    this.sound.playJump();
    this.spawnSparks(this.runnerX, this.runnerY + 0.1, 0, 8, 0x00f0ff);
  }

  public triggerSlide(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.isGrounded) {
      this.slideTimer = SLIDE_DURATION;
      this.sound.playSlide();
      this.spawnSparks(this.runnerX, this.runnerY + 0.15, 0.2, 6, 0xff2a6d);
    } else {
      // Fast-fall in midair + queue slide upon landing
      this.runnerVy = Math.min(this.runnerVy, -22);
      this.wantSlideOnLand = true;
    }
  }

  public startNewRun(): void {
    this.sound.unlock();
    this.clearDynamicEntities();

    this.forwardSpeed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.multiplier = 1;
    this.maxMultiplier = 1;
    this.multiplierTimer = 0;
    this.nearMissCount = 0;
    this.currentNearMiss = null;
    this.nearMissDisplayTimer = 0;
    this.bestScore = getBestScore();

    this.targetLane = 0;
    this.queuedLaneDelta = 0;
    this.runnerX = 0;
    this.runnerY = 0;
    this.runnerVy = 0;
    this.isGrounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.slideTimer = 0;
    this.wantSlideOnLand = false;
    this.currentFloorY = 0;

    this.magnetTimeLeft = 0;
    this.shieldActive = false;
    this.invulnTimeLeft = 0;
    this.hitstopTimer = 0;
    this.cameraShake = 0;
    this.spawnDistanceAccum = 0;
    this.nextSpawnGap = 24;

    this.runner.root.visible = true;
    this.runner.shieldBubble.visible = false;
    this.runner.magnetAura.visible = false;

    this.setPhase('playing');
    this.sound.setMusicTempoScale(1.0);
    this.sound.startMusic();
    this.spawnWave(-72);
    this.spawnWave(-116);
    this.spawnWave(-158);
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.sound.pauseMusic();
      this.setPhase('paused');
      this.emitHud(true);
    }
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.lastTime = performance.now();
      this.sound.resumeMusic();
      this.setPhase('playing');
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.sound.stopMusic();
    this.clearDynamicEntities();
    this.runnerX = 0;
    this.runnerY = 0;
    this.runner.root.position.set(0, 0, 0);
    this.runner.bodyPivot.rotation.set(0, 0, 0);
    this.runner.shieldBubble.visible = false;
    this.runner.magnetAura.visible = false;
    this.runner.root.visible = true;
    this.seedAmbientTrains();
    this.setPhase('title');
    this.emitHud(true);
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    this.callbacks.onPhaseChange(next);
  }

  private clearDynamicEntities(): void {
    for (const t of this.trains) {
      this.scene.remove(t.mesh);
      this.disposeObject3D(t.mesh);
    }
    this.trains = [];

    for (const o of this.obstacles) {
      this.scene.remove(o.mesh);
      this.disposeObject3D(o.mesh);
    }
    this.obstacles = [];

    for (const c of this.collectibles) {
      this.scene.remove(c.mesh);
      this.disposeObject3D(c.mesh);
    }
    this.collectibles = [];

    this.laneWarningMeshes.forEach((m) => {
      (m.material as THREE.MeshBasicMaterial).opacity = 0;
    });
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  }

  private spawnTrain(
    lane: LaneIndex,
    z: number,
    length: number,
    speed: number,
    variant: TrainVariant
  ): void {
    const mesh = createCyberTrain(variant, length, this.textures);
    mesh.position.set(LANE_POSITIONS[lane], 0, z);
    this.scene.add(mesh);
    this.trains.push({
      mesh,
      lane,
      z,
      length,
      speed,
      variant,
      nearMissClaimed: false,
      hornPlayed: false,
      active: true,
    });
  }

  private spawnObstacle(kind: 'barrier_low' | 'gantry_high', lane: LaneIndex, z: number): void {
    const mesh = kind === 'barrier_low' ? createLowBarrier() : createHighGantry();
    mesh.position.set(LANE_POSITIONS[lane], 0, z);
    this.scene.add(mesh);
    this.obstacles.push({
      mesh,
      kind,
      lane,
      z,
      active: true,
      nearMissClaimed: false,
    });
  }

  private spawnCoinLine(lane: LaneIndex, startZ: number, count: number, spacing: number, y = 0.85): void {
    const x = LANE_POSITIONS[lane];
    for (let i = 0; i < count; i++) {
      const mesh = createCoinMesh();
      const z = startZ - i * spacing;
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.collectibles.push({
        mesh,
        kind: 'coin',
        lane,
        x,
        y,
        baseY: y,
        z,
        active: true,
        magnetized: false,
      });
    }
  }

  private spawnPowerUp(type: PowerUpType, lane: LaneIndex, z: number, y = 1.05): void {
    const x = LANE_POSITIONS[lane];
    const mesh = createPowerUpMesh(type);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.collectibles.push({
      mesh,
      kind: type,
      lane,
      x,
      y,
      baseY: y,
      z,
      active: true,
      magnetized: false,
    });
  }

  private spawnWave(zCenter: number): void {
    const lanes: LaneIndex[] = [-1, 0, 1];
    // Shuffle lanes deterministically-randomly
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }

    const difficulty = Math.min(1, this.distance / 2000);
    const patternRoll = Math.random();

    if (patternRoll < 0.34) {
      // Pattern 1: Fast oncoming train(s) + safe lane with coins (Near-Miss opportunity!)
      const trainCount = difficulty > 0.35 && Math.random() < 0.55 ? 2 : 1;
      for (let i = 0; i < trainCount; i++) {
        const len = 18 + Math.random() * 10;
        const speed = 10 + difficulty * 22 + Math.random() * 5;
        this.spawnTrain(lanes[i], zCenter - i * 14, len, speed, 'express');
      }
      const safeLane = lanes[2];
      this.spawnCoinLine(safeLane, zCenter + 4, 5, 3.2, 0.85);
      if (Math.random() < 0.24) {
        this.spawnPowerUp(Math.random() < 0.52 ? 'magnet' : 'shield', safeLane, zCenter - 15);
      }
    } else if (patternRoll < 0.65) {
      // Pattern 2: Ramp train (surfable roof!) + adjacent oncoming/cargo train + obstacle
      const rampLen = 20 + Math.random() * 6;
      this.spawnTrain(lanes[0], zCenter, rampLen, 0, 'ramp');
      // Coins ascending the ramp and along the roof!
      this.spawnCoinLine(lanes[0], zCenter - 1, 4, 3.5, TRAIN_HEIGHT + 0.85);

      if (Math.random() < 0.7) {
        this.spawnTrain(lanes[1], zCenter - 6, 18, 9 + difficulty * 18, 'express');
      } else {
        this.spawnObstacle('barrier_low', lanes[1], zCenter);
      }
      // Safe lane 3 with occasional gantry slide
      if (Math.random() < 0.6) {
        this.spawnObstacle('gantry_high', lanes[2], zCenter - 2);
        this.spawnCoinLine(lanes[2], zCenter + 4, 4, 3.0, 0.65);
      } else {
        this.spawnCoinLine(lanes[2], zCenter + 3, 5, 3.2, 0.85);
      }
    } else {
      // Pattern 3: Barrier & High Gantry slalom + trailing express train
      const obsKind0 = Math.random() < 0.5 ? 'barrier_low' : 'gantry_high';
      const obsKind1 = obsKind0 === 'barrier_low' ? 'gantry_high' : 'barrier_low';
      this.spawnObstacle(obsKind0, lanes[0], zCenter + 3);
      this.spawnObstacle(obsKind1, lanes[1], zCenter + 3);
      this.spawnCoinLine(lanes[0], zCenter + 6, 3, 3.0, obsKind0 === 'barrier_low' ? 1.85 : 0.65);
      this.spawnCoinLine(lanes[2], zCenter + 4, 5, 3.2, 0.85);

      if (Math.random() < 0.65) {
        this.spawnTrain(lanes[2], zCenter - 26, 20, 12 + difficulty * 19, 'express');
      }
      if (Math.random() < 0.22) {
        this.spawnPowerUp(Math.random() < 0.5 ? 'shield' : 'magnet', lanes[1], zCenter - 12);
      }
    }
  }

  private spawnSparks(x: number, y: number, z: number, count: number, hexColor: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        p.x = x + (Math.random() - 0.5) * 0.4;
        p.y = y + (Math.random() - 0.5) * 0.3;
        p.z = z + (Math.random() - 0.5) * 0.4;
        p.vx = (Math.random() - 0.5) * 9;
        p.vy = 2.5 + Math.random() * 6.5;
        p.vz = (Math.random() - 0.5) * 8 + 4;
        p.maxLife = 0.28 + Math.random() * 0.26;
        p.life = p.maxLife;
        p.color.setHex(hexColor);
        this.particleMesh.setColorAt(i, p.color);
        spawned++;
      }
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase === 'title') {
      this.updateTitleScene(dt);
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        this.updateParticles(dt * 0.25);
        this.updateCamera(dt);
      } else {
        this.updateGameplay(dt);
      }
    } else {
      // Paused or GameOver: softly settle particles & camera shake
      this.updateParticles(dt * 0.3);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
    }

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.scheduleNextFrame();
  }

  private updateTitleScene(dt: number): void {
    this.titleClock += dt;
    const scroll = 11 * dt;
    this.scrollTrackSegments(scroll);

    // Ambient trains passing by in the background
    for (const t of this.trains) {
      t.z += (11 + t.speed) * dt;
      t.mesh.position.z = t.z;
      if (t.z > 32) {
        t.z = -155 - Math.random() * 45;
      }
    }

    // Showcase full 3D kitsune runner clearly in center-right of Title Screen
    this.runner.root.position.set(0, 0, 0);
    this.animateRunnerPose(dt, 11, false);

    // Front 3/4 hero framing on the right side so face, ears, outfit, boots, and tails are all visible
    const sway = Math.sin(this.titleClock * 0.45) * 0.48;
    const desiredX = -2.25 + sway;
    const desiredZ = -3.35 - Math.cos(this.titleClock * 0.45) * 0.35;
    const damp = 1 - Math.exp(-3.5 * dt);
    this.camPos.x = THREE.MathUtils.lerp(this.camPos.x, desiredX, damp);
    this.camPos.y = THREE.MathUtils.lerp(this.camPos.y, 1.85, damp);
    this.camPos.z = THREE.MathUtils.lerp(this.camPos.z, desiredZ, damp);

    this.camLook.set(0.85, 1.02, 0.25);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updateGameplay(dt: number): void {
    // 1. Speed progression: starts comfortable, ramps steadily with distance
    this.forwardSpeed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * 0.0155);
    const tempoRatio = 1 + ((this.forwardSpeed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 0.16;
    this.sound.setMusicTempoScale(tempoRatio);
    const stepZ = this.forwardSpeed * dt;
    this.distance += stepZ;
    this.score += stepZ * 1.4 * this.multiplier;

    // Timers
    if (this.multiplierTimer > 0) {
      this.multiplierTimer -= dt;
      if (this.multiplierTimer <= 0 && this.multiplier > 1) {
        this.multiplier = Math.max(1, this.multiplier - 1);
        this.multiplierTimer = this.multiplier > 1 ? 4.5 : 0;
      }
    }
    if (this.nearMissDisplayTimer > 0) {
      this.nearMissDisplayTimer -= dt;
      if (this.nearMissDisplayTimer <= 0) {
        this.currentNearMiss = null;
      }
    }
    if (this.magnetTimeLeft > 0) {
      this.magnetTimeLeft = Math.max(0, this.magnetTimeLeft - dt);
    }
    if (this.invulnTimeLeft > 0) {
      this.invulnTimeLeft = Math.max(0, this.invulnTimeLeft - dt);
    }

    // 2. Track scrolling & wave spawning
    this.scrollTrackSegments(stepZ);
    this.spawnDistanceAccum += stepZ;
    if (this.spawnDistanceAccum >= this.nextSpawnGap) {
      this.spawnDistanceAccum = 0;
      const minGap = Math.max(25, 36 - (this.forwardSpeed - BASE_SPEED) * 0.35);
      this.nextSpawnGap = minGap + Math.random() * 10;
      this.spawnWave(-162);
    }

    // 3. Runner lane switching & vertical physics
    const targetX = LANE_POSITIONS[this.targetLane];
    const laneDamp = 1 - Math.exp(-18 * dt);
    this.runnerX = THREE.MathUtils.lerp(this.runnerX, targetX, laneDamp);

    if (this.queuedLaneDelta !== 0 && Math.abs(targetX - this.runnerX) < 0.55) {
      const next = this.targetLane + this.queuedLaneDelta;
      this.queuedLaneDelta = 0;
      if (next >= -1 && next <= 1) {
        this.targetLane = next as LaneIndex;
        this.sound.playLaneSwitch();
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    // Determine dynamic floor height (ground 0 or train roof / boarding ramp)
    this.currentFloorY = this.computeFloorHeightUnderRunner();

    if (!this.isGrounded) {
      this.runnerVy -= GRAVITY * dt;
    }
    this.runnerY += this.runnerVy * dt;

    if (this.runnerY <= this.currentFloorY) {
      const wasAirborne = !this.isGrounded;
      this.runnerY = this.currentFloorY;
      this.runnerVy = 0;
      this.isGrounded = true;
      this.coyoteTimer = COYOTE_TIME;

      if (this.jumpBufferTimer > 0) {
        this.executeJump();
      } else if (wasAirborne && this.wantSlideOnLand) {
        this.wantSlideOnLand = false;
        this.slideTimer = SLIDE_DURATION;
        this.sound.playSlide();
      }
    } else {
      if (this.isGrounded && this.runnerY > this.currentFloorY + 0.12) {
        this.isGrounded = false;
        this.coyoteTimer = COYOTE_TIME;
      }
    }

    // Update runner transforms & visual state
    this.runner.root.position.set(this.runnerX, this.runnerY, 0);
    const bankTilt = THREE.MathUtils.clamp((targetX - this.runnerX) * -0.14, -0.35, 0.35);
    this.runner.bodyPivot.rotation.z = bankTilt;

    // Invulnerability flicker
    this.runner.root.visible =
      this.invulnTimeLeft <= 0 || Math.floor(this.invulnTimeLeft * 18) % 2 === 0;

    // Power-up visuals on runner
    this.runner.shieldBubble.visible = this.shieldActive;
    if (this.shieldActive) {
      this.runner.shieldBubble.rotation.y += dt * 2.2;
      this.runner.shieldBubble.rotation.x += dt * 0.9;
    }
    this.runner.magnetAura.visible = this.magnetTimeLeft > 0;
    if (this.magnetTimeLeft > 0) {
      this.runner.magnetAura.rotation.y -= dt * 4.0;
      this.runner.magnetAura.rotation.z += dt * 2.4;
    }

    // Contact shadow sticks to floor surface below runner
    this.runner.contactShadow.position.y = Math.max(0.02, this.currentFloorY - this.runnerY + 0.02);
    const heightRatio = THREE.MathUtils.clamp(1 - (this.runnerY - this.currentFloorY) / 4.5, 0.25, 1);
    this.runner.contactShadow.scale.setScalar(heightRatio);

    this.animateRunnerPose(dt, this.forwardSpeed, this.slideTimer > 0);

    // 4. Update trains, obstacles, collectibles & check collisions + near-misses
    this.updateTrainsAndCollisions(dt, stepZ);
    this.updateObstaclesAndCollisions(stepZ);
    this.updateCollectibles(dt, stepZ);
    this.updateParticles(dt);
    this.updateCamera(dt);

    // 5. Throttled HUD snapshot push (max ~20 Hz so React never chokes)
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.05) {
      this.hudThrottle = 0;
      this.emitHud(false);
    }
  }

  private scrollTrackSegments(stepZ: number): void {
    const recycleThreshold = 22 + SEGMENT_LENGTH;
    const totalLength = SEGMENT_COUNT * SEGMENT_LENGTH;
    for (const seg of this.trackSegments) {
      seg.position.z += stepZ;
      if (seg.position.z > recycleThreshold) {
        seg.position.z -= totalLength;
      }
    }
  }

  private computeFloorHeightUnderRunner(): number {
    let floor = 0;
    for (const t of this.trains) {
      if (!t.active) continue;
      const tx = LANE_POSITIONS[t.lane];
      if (Math.abs(this.runnerX - tx) > TRAIN_WIDTH * 0.52) continue;

      const zFront = t.z + t.length * 0.5;
      const zBack = t.z - t.length * 0.5;

      if (t.variant === 'ramp') {
        // Sloped ramp spans zFront - 3.8 to zFront
        const rampStartZ = zFront;
        const rampEndZ = zFront - 3.8;
        if (0 <= rampStartZ + 0.3 && 0 >= rampEndZ) {
          const progress = THREE.MathUtils.clamp((rampStartZ - 0) / 3.8, 0, 1);
          const rampY = progress * TRAIN_HEIGHT;
          if (this.runnerY >= rampY - 0.85) {
            floor = Math.max(floor, rampY);
          }
        } else if (0 < rampEndZ && 0 >= zBack - 0.3) {
          if (this.runnerY >= TRAIN_HEIGHT - 0.75) {
            floor = Math.max(floor, TRAIN_HEIGHT);
          }
        }
      } else {
        // Flat roof on normal trains if player jumped onto them from a ramp train
        if (0 <= zFront + 0.25 && 0 >= zBack - 0.25) {
          if (this.runnerY >= TRAIN_HEIGHT - 0.55) {
            floor = Math.max(floor, TRAIN_HEIGHT);
          }
        }
      }
    }
    return floor;
  }

  private animateRunnerPose(dt: number, speed: number, sliding: boolean): void {
    const r = this.runner;
    if (sliding) {
      r.bodyPivot.position.y = THREE.MathUtils.lerp(r.bodyPivot.position.y, -0.42, 1 - Math.exp(-20 * dt));
      r.torso.rotation.x = THREE.MathUtils.lerp(r.torso.rotation.x, 0.85, 1 - Math.exp(-20 * dt));
      r.leftLeg.rotation.x = -1.25;
      r.rightLeg.rotation.x = -0.95;
      r.leftArm.rotation.x = 0.7;
      r.rightArm.rotation.x = 0.7;
      r.hairBack.rotation.x = 0.35;
    } else if (!this.isGrounded && this.phase === 'playing') {
      r.bodyPivot.position.y = THREE.MathUtils.lerp(r.bodyPivot.position.y, 0, 1 - Math.exp(-14 * dt));
      r.torso.rotation.x = THREE.MathUtils.lerp(r.torso.rotation.x, -0.18, 1 - Math.exp(-12 * dt));
      r.leftLeg.rotation.x = 0.55;
      r.rightLeg.rotation.x = -0.45;
      r.leftArm.rotation.x = -0.85;
      r.rightArm.rotation.x = 0.6;
      r.hairBack.rotation.x = 0.52;
    } else {
      r.bodyPivot.position.y = THREE.MathUtils.lerp(r.bodyPivot.position.y, 0, 1 - Math.exp(-16 * dt));
      this.runCycle += dt * (speed * 0.55);
      const swing = Math.sin(this.runCycle);
      r.torso.rotation.x = -0.2;
      r.torso.position.y = 0.92 + Math.abs(Math.cos(this.runCycle)) * 0.055;
      r.leftLeg.rotation.x = swing * 0.88;
      r.rightLeg.rotation.x = -swing * 0.88;
      r.leftArm.rotation.x = -swing * 0.72;
      r.rightArm.rotation.x = swing * 0.72;
      r.hairBack.rotation.x = 0.32 + Math.abs(swing) * 0.16;
    }

    // Flowing kitsune tails wave rhythmically with sprint speed
    const tNow = performance.now() * 0.006;
    for (let i = 0; i < r.tails.length; i++) {
      const tail = r.tails[i];
      const baseAngle = [-0.95, -0.48, 0, 0.48, 0.95][i] ?? 0;
      tail.rotation.z = baseAngle + Math.sin(tNow + i * 0.85) * 0.08;
      tail.rotation.x = (sliding ? 1.15 : 0.75) + Math.cos(tNow * 1.2 + i * 0.7) * 0.1;
    }
  }

  private updateTrainsAndCollisions(dt: number, stepZ: number): void {
    const laneWarnActive: [boolean, boolean, boolean] = [false, false, false];
    const runnerHalfW = 0.34;
    const runnerHeight = this.slideTimer > 0 ? 0.85 : 1.72;

    for (let i = this.trains.length - 1; i >= 0; i--) {
      const t = this.trains[i];
      if (!t.active) continue;

      t.z += stepZ + t.speed * dt;
      t.mesh.position.z = t.z;

      const trainX = LANE_POSITIONS[t.lane];
      const zFront = t.z + t.length * 0.5 + (t.variant !== 'ramp' ? 1.0 : 0);
      const zBack = t.z - t.length * 0.5;

      // Lane warning glow for fast oncoming trains approaching from afar
      if (t.speed > 0 && zFront < -2 && zFront > -105) {
        const laneIdx = t.lane + 1;
        laneWarnActive[laneIdx] = true;
        if (!t.hornPlayed && zFront > -62 && Math.abs(this.runnerX - trainX) < 1.8) {
          t.hornPlayed = true;
          this.sound.playTrainHorn();
        }
      }

      // Collision check against runner (at z = 0, radius ~0.38)
      const zOverlap = zFront > -0.4 && zBack < 0.4;
      const dx = Math.abs(this.runnerX - trainX);

      if (zOverlap) {
        const xHit = dx < TRAIN_WIDTH * 0.5 + runnerHalfW - 0.14;
        if (xHit && this.invulnTimeLeft <= 0) {
          // If ramp train & runner is in ramp zone or above roof, they don't crash!
          const onRampOrRoof =
            (t.variant === 'ramp' && this.runnerY >= this.computeRampHeightAtZero(t) - 0.65) ||
            this.runnerY >= TRAIN_HEIGHT - 0.5;

          if (!onRampOrRoof && this.runnerY < TRAIN_HEIGHT - 0.35 && runnerHeight > 0.1) {
            this.handleImpact(true);
            if (this.phase !== 'playing') return;
          }
        }

        // Near-Miss check: brushing close past a moving/parked train without hitting!
        if (!t.nearMissClaimed && this.phase === 'playing') {
          const nearLateral = dx >= TRAIN_WIDTH * 0.5 + runnerHalfW - 0.1 && dx < LANE_WIDTH + 0.65;
          const nearRoofSkip = dx < TRAIN_WIDTH * 0.5 && this.runnerY > TRAIN_HEIGHT + 0.15 && this.runnerY < TRAIN_HEIGHT + 1.5;
          if (nearLateral || (t.speed > 0 && nearRoofSkip)) {
            t.nearMissClaimed = true;
            this.registerNearMiss(t.speed > 10 ? 'FRÔLEMENT TGV' : 'FRÔLEMENT');
          }
        }
      }

      if (zBack > 24) {
        this.scene.remove(t.mesh);
        this.disposeObject3D(t.mesh);
        this.trains.splice(i, 1);
      }
    }

    // Smooth warning floor intensity
    const blink = 0.25 + 0.2 * Math.sin(performance.now() * 0.018);
    for (let idx = 0; idx < 3; idx++) {
      const mat = this.laneWarningMeshes[idx].material as THREE.MeshBasicMaterial;
      const targetOpacity = laneWarnActive[idx] ? blink : 0;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, 0.25);
    }
  }

  private computeRampHeightAtZero(t: ActiveTrain): number {
    const zFront = t.z + t.length * 0.5;
    const progress = THREE.MathUtils.clamp((zFront - 0) / 3.8, 0, 1);
    return progress * TRAIN_HEIGHT;
  }

  private updateObstaclesAndCollisions(stepZ: number): void {
    const runnerTop = this.runnerY + (this.slideTimer > 0 ? 0.85 : 1.72);
    const runnerBottom = this.runnerY;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (!o.active) continue;
      o.z += stepZ;
      o.mesh.position.z = o.z;

      const ox = LANE_POSITIONS[o.lane];
      const dx = Math.abs(this.runnerX - ox);

      if (o.z > -0.55 && o.z < 0.55 && dx < 1.15 && this.invulnTimeLeft <= 0) {
        let hit = false;
        if (o.kind === 'barrier_low') {
          // Low barrier occupies y = 0 .. 1.08
          if (runnerBottom < 1.02) hit = true;
        } else {
          // High gantry hangs at y = 1.16 .. 2.95 -> slide underneath!
          if (runnerTop > 1.15 && runnerBottom < 2.8) hit = true;
        }

        if (hit) {
          const absorbed = this.handleImpact(false);
          if (absorbed) {
            this.spawnSparks(ox, 1.0, o.z, 18, 0x00f0ff);
            this.scene.remove(o.mesh);
            this.disposeObject3D(o.mesh);
            this.obstacles.splice(i, 1);
            continue;
          }
          if (this.phase !== 'playing') return;
        }
      }

      if (o.z > 18) {
        this.scene.remove(o.mesh);
        this.disposeObject3D(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }
  }

  private updateCollectibles(dt: number, stepZ: number): void {
    const runnerCenterY = this.runnerY + (this.slideTimer > 0 ? 0.45 : 0.9);
    const spin = dt * 3.4;

    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      if (!c.active) continue;

      c.z += stepZ;
      c.mesh.rotation.y += spin;
      c.y = c.baseY + Math.sin(performance.now() * 0.005 + c.z * 0.25) * 0.14;

      // Magnet attraction on coins
      if (c.kind === 'coin' && this.magnetTimeLeft > 0) {
        _vec3A.set(this.runnerX - c.x, runnerCenterY - c.y, 0 - c.z);
        const dist = _vec3A.length();
        if (dist < 13.5) {
          c.magnetized = true;
        }
        if (c.magnetized && dist > 0.05) {
          _vec3A.normalize().multiplyScalar(Math.min(dist, 36 * dt));
          c.x += _vec3A.x;
          c.baseY += _vec3A.y;
          c.y = c.baseY;
          c.z += _vec3A.z;
        }
      }

      c.mesh.position.set(c.x, c.y, c.z);

      // Pickup check
      const dx = Math.abs(this.runnerX - c.x);
      const dy = Math.abs(runnerCenterY - c.y);
      const dz = Math.abs(c.z);

      if (dx < 1.05 && dy < 1.2 && dz < 1.15) {
        if (c.kind === 'coin') {
          this.coins += 1;
          this.score += 25 * this.multiplier;
          this.sound.playCoin();
          this.spawnSparks(c.x, c.y, c.z, 6, 0xffd166);
        } else if (c.kind === 'magnet') {
          this.magnetTimeLeft = MAGNET_DURATION;
          this.score += 100 * this.multiplier;
          this.sound.playPowerUp('magnet');
          this.spawnSparks(c.x, c.y, c.z, 16, 0xff2a6d);
        } else if (c.kind === 'shield') {
          this.shieldActive = true;
          this.score += 100 * this.multiplier;
          this.sound.playPowerUp('shield');
          this.spawnSparks(c.x, c.y, c.z, 16, 0x00f0ff);
        }

        this.scene.remove(c.mesh);
        this.disposeObject3D(c.mesh);
        this.collectibles.splice(i, 1);
        continue;
      }

      if (c.z > 16) {
        this.scene.remove(c.mesh);
        this.disposeObject3D(c.mesh);
        this.collectibles.splice(i, 1);
      }
    }
  }

  private registerNearMiss(label: string): void {
    this.nearMissCount += 1;
    this.multiplier = Math.min(8, this.multiplier + 1);
    this.maxMultiplier = Math.max(this.maxMultiplier, this.multiplier);
    this.multiplierTimer = 5.5;
    const pts = 250 * this.multiplier;
    this.score += pts;

    this.nearMissSeq += 1;
    this.currentNearMiss = {
      id: this.nearMissSeq,
      points: pts,
      multiplier: this.multiplier,
      label,
    };
    this.nearMissDisplayTimer = 1.4;

    this.sound.playNearMiss(this.multiplier);
    this.cameraShake = Math.max(this.cameraShake, 0.16);
    this.spawnSparks(this.runnerX, this.runnerY + 1.0, 0, 14, 0x00f0ff);
    this.emitHud(true);
  }

  private handleImpact(isTrain: boolean): boolean {
    if (this.shieldActive) {
      // Absorb impact with Shield!
      this.shieldActive = false;
      this.invulnTimeLeft = isTrain ? 1.35 : 0.7;
      this.hitstopTimer = 0.055; // 55ms crisp impact hitstop
      this.cameraShake = 0.55;
      this.sound.playShieldBreak();
      this.spawnSparks(this.runnerX, this.runnerY + 1.0, 0, 30, 0x00f0ff);
      this.emitHud(true);
      return true;
    }

    // Fatal crash -> Game Over
    this.hitstopTimer = 0.06;
    this.cameraShake = 0.9;
    this.sound.stopMusic();
    this.sound.playCrash();
    this.spawnSparks(this.runnerX, this.runnerY + 1.0, 0, 42, 0xff2a6d);
    this.setPhase('gameover');
    this.emitHud(true);

    this.callbacks.onGameOver({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.coins,
      nearMisses: this.nearMissCount,
      maxMultiplier: this.maxMultiplier,
    });
    return false;
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 18 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const s = Math.max(0, p.life / p.maxLife);
        _vec3B.set(p.x, p.y, p.z);
        _scale.setScalar(s);
        _mat4.compose(_vec3B, _quat, _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
        anyChanged = true;
      } else if (p.y > -40) {
        p.y = -50;
        _vec3B.set(0, -50, 0);
        _scale.setScalar(0);
        _mat4.compose(_vec3B, _quat, _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
        anyChanged = true;
      }
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateCamera(dt: number): void {
    const damp = 1 - Math.exp(-8.5 * dt);
    const speedFovBoost = ((this.forwardSpeed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 8;
    const targetFov = 62 + speedFovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, damp);
      this.camera.updateProjectionMatrix();
    }

    const targetCamX = this.runnerX * 0.72;
    const targetCamY = 3.55 + this.runnerY * 0.75;
    const targetCamZ = 6.2;

    this.camPos.x = THREE.MathUtils.lerp(this.camPos.x, targetCamX, damp);
    this.camPos.y = THREE.MathUtils.lerp(this.camPos.y, targetCamY, damp);
    this.camPos.z = THREE.MathUtils.lerp(this.camPos.z, targetCamZ, damp);

    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    const shakeX = (Math.random() - 0.5) * this.cameraShake;
    const shakeY = (Math.random() - 0.5) * this.cameraShake;

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);

    this.camLook.x = THREE.MathUtils.lerp(this.camLook.x, this.runnerX * 0.85, damp);
    this.camLook.y = THREE.MathUtils.lerp(this.camLook.y, this.runnerY + 1.15, damp);
    this.camLook.z = -12;
    this.camera.lookAt(this.camLook);
  }

  private emitHud(force: boolean): void {
    if (!force && this.disposed) return;
    const laneWarnings: [boolean, boolean, boolean] = [
      (this.laneWarningMeshes[0]?.material as THREE.MeshBasicMaterial)?.opacity > 0.08,
      (this.laneWarningMeshes[1]?.material as THREE.MeshBasicMaterial)?.opacity > 0.08,
      (this.laneWarningMeshes[2]?.material as THREE.MeshBasicMaterial)?.opacity > 0.08,
    ];

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.coins,
      multiplier: this.multiplier,
      nearMissCount: this.nearMissCount,
      speedKmh: Math.round(this.forwardSpeed * 3.6),
      magnetTimeLeft: this.magnetTimeLeft,
      magnetDuration: MAGNET_DURATION,
      shieldActive: this.shieldActive,
      invulnTimeLeft: this.invulnTimeLeft,
      nearMissEvent: this.currentNearMiss,
      laneWarnings,
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('blur', this.onBlurBound);
    this.container.removeEventListener('touchstart', this.onTouchStartBound);
    this.container.removeEventListener('touchmove', this.onTouchMoveBound);
    this.container.removeEventListener('touchend', this.onTouchEndBound);

    this.sound.dispose();
    this.clearDynamicEntities();
    this.scene.traverse((obj) => this.disposeObject3D(obj));
    this.textures.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
