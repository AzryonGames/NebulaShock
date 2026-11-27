import { SpaceAudioEngine } from './audio';
import {
  ENVIRONMENT_MAP,
  MISSION_STAGES,
  POWERUP_INFO,
  SHIP_MAP,
} from './catalog';
import {
  renderAsteroid,
  renderBoss,
  renderCrystal,
  renderDebris,
  renderEnemyBullets,
  renderEnemyShip,
  renderEnvironmentBackdrop,
  renderFloatingTexts,
  renderParticles,
  renderPlayerBullets,
  renderPlayerShip,
  renderPowerUpPickup,
  renderShockwaves,
  renderTelegraphs,
} from './renderer';
import {
  ActivePowerUpTimers,
  Asteroid,
  AsteroidCrater,
  AsteroidVertex,
  BossEntity,
  Crystal,
  DebrisShard,
  EnemyBullet,
  EnemyShip,
  EnvironmentId,
  FloatingText,
  GameModeId,
  GameSettings,
  GameState,
  HudSnapshot,
  MeteorTelegraph,
  NebulaCloud,
  Particle,
  PlayerBullet,
  PowerUpPickup,
  PowerUpType,
  ShipId,
  ShipState,
  Shockwave,
  Star,
  UpgradeId,
} from './types';

export interface RunResultSummary {
  mode: GameModeId;
  environment: EnvironmentId;
  shipId: ShipId;
  score: number;
  crystals: number;
  survivalTime: number;
  asteroidsDodged: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  victory: boolean;
  missionCompleted: boolean;
  bonusCrystals: number;
}

export interface EngineConfig {
  mode: GameModeId;
  environment: EnvironmentId;
  shipId: ShipId;
  upgrades: Record<UpgradeId, number>;
  missionStageIndex: number;
  bestScore: number;
  walletCrystals: number;
  settings: GameSettings;
}

const BOSS_NAMES = ['ORION-IX WARDEN', 'VORTEX TITAN', 'OMEGA SINGULARITY'];

export class NebulaShockGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: SpaceAudioEngine;
  private onHudChange: (snapshot: HudSnapshot) => void;
  private onRunComplete: (summary: RunResultSummary) => void;

  private width: number = 0;
  private height: number = 0;
  private dpr: number = 1;

  private state: GameState = 'MENU';
  private rafId: number | null = null;
  private lastTimestamp: number = 0;

  private config: EngineConfig;

  private score: number = 0;
  private bestScore: number = 0;
  private runCrystals: number = 0;
  private isNewBest: boolean = false;
  private elapsedTime: number = 0;
  private timeAttackRemaining: number = 90;
  private asteroidsDodged: number = 0;
  private enemiesDefeated: number = 0;
  private bossesDefeatedRun: number = 0;
  private hudSyncTimer: number = 0;
  private endReason: string = '';
  private victory: boolean = false;
  private rewardEarned: number = 0;

  private ship: ShipState;
  private stars: Star[] = [];
  private nebulas: NebulaCloud[] = [];
  private asteroids: Asteroid[] = [];
  private telegraphs: MeteorTelegraph[] = [];
  private crystals: Crystal[] = [];
  private powerUpsOnField: PowerUpPickup[] = [];
  private playerBullets: PlayerBullet[] = [];
  private enemyBullets: EnemyBullet[] = [];
  private enemies: EnemyShip[] = [];
  private activeBoss: BossEntity | null = null;

  private particles: Particle[] = [];
  private shards: DebrisShard[] = [];
  private shockwaves: Shockwave[] = [];
  private floatingTexts: FloatingText[] = [];

  private powerUps: ActivePowerUpTimers = {
    shieldCharges: 1,
    maxShieldCharges: 2,
    boost: 0,
    laser: 0,
    magnet: 0,
    invincibility: 0,
  };

  private laserPulseCooldown: number = 0;
  private laserPulseMaxCooldown: number = 12;
  private phaseShiftCooldown: number = 0;
  private phaseShiftMaxCooldown: number = 16;

  private autoFireTimer: number = 0;
  private asteroidSpawnTimer: number = 0.6;
  private crystalSpawnTimer: number = 1.1;
  private powerUpSpawnTimer: number = 7.5;
  private meteorSpawnTimer: number = 8.5;
  private enemySpawnTimer: number = 14;
  private nextEndlessBossTime: number = 50;
  private bossWaveIndex: number = 0;

  private hitstopTimer: number = 0;
  private shakeIntensity: number = 0;
  private hitFlash: number = 0;
  private endDelayTimer: number = 0;
  private pendingEndState: 'GAME_OVER' | 'VICTORY' | null = null;
  private runReported: boolean = false;

  // Input state
  private heldKeys: Set<string> = new Set();
  private activePointerId: number | null = null;
  private lastPointerX: number = 0;
  private lastPointerY: number = 0;
  private pointerTargetDeltaX: number = 0;
  private pointerTargetDeltaY: number = 0;

  private resizeObserver: ResizeObserver | null = null;
  private reducedMotion: boolean = false;

  constructor(
    canvas: HTMLCanvasElement,
    audio: SpaceAudioEngine,
    initialConfig: EngineConfig,
    onHudChange: (snapshot: HudSnapshot) => void,
    onRunComplete: (summary: RunResultSummary) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Unable to initialize 2D canvas context');
    }
    this.ctx = context;
    this.audio = audio;
    this.config = initialConfig;
    this.bestScore = initialConfig.bestScore;
    this.onHudChange = onHudChange;
    this.onRunComplete = onRunComplete;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.ship = this.createInitialShip();
    this.handleResize();
    this.initBackdrop();
    this.bindEvents();
    this.emitHudSnapshot();
    this.startLoop();
  }

  public updateConfig(next: EngineConfig): void {
    const envChanged = next.environment !== this.config.environment;
    const qualityChanged = next.settings.graphicsQuality !== this.config.settings.graphicsQuality;
    this.config = next;
    this.bestScore = Math.max(this.bestScore, next.bestScore);

    if (envChanged || qualityChanged) {
      this.initBackdrop();
    }
    if (this.state === 'MENU') {
      this.emitHudSnapshot();
    }
  }

  private getActiveEnvironmentId(): EnvironmentId {
    if (this.config.mode === 'mission') {
      const stage = MISSION_STAGES[this.config.missionStageIndex % MISSION_STAGES.length];
      return stage.environment;
    }
    return this.config.environment;
  }

  private createInitialShip(): ShipState {
    return {
      x: this.width ? this.width * 0.5 : 400,
      y: this.height ? this.height * 0.78 : 500,
      vx: 0,
      vy: 0,
      radius: 23,
      hitRadius: 12.5,
      roll: 0,
      thrustPulse: 0,
      collectFlash: 0,
      damageGraceTimer: 0,
      alive: true,
    };
  }

  private initBackdrop(): void {
    const env = ENVIRONMENT_MAP[this.getActiveEnvironmentId()];
    const quality = this.config.settings.graphicsQuality;
    const area = Math.max(1, this.width * this.height);
    const divisor = quality === 'low' ? 14000 : quality === 'medium' ? 9500 : 7000;
    const starCount = Math.min(200, Math.max(55, Math.floor(area / divisor)));

    this.stars = [];
    for (let i = 0; i < starCount; i++) {
      const roll = Math.random();
      const layer: 0 | 1 | 2 = roll < 0.52 ? 0 : roll < 0.84 ? 1 : 2;
      const speed =
        layer === 0 ? 20 + Math.random() * 18 : layer === 1 ? 56 + Math.random() * 34 : 112 + Math.random() * 55;
      const size =
        layer === 0 ? 0.9 + Math.random() * 0.7 : layer === 1 ? 1.3 + Math.random() * 1.0 : 1.8 + Math.random() * 1.2;

      this.stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size,
        speed,
        alpha: layer === 0 ? 0.3 + Math.random() * 0.32 : layer === 1 ? 0.52 + Math.random() * 0.35 : 0.78 + Math.random() * 0.22,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.2 + Math.random() * 2.4,
        layer,
        hue: env.starColors[Math.floor(Math.random() * env.starColors.length)],
      });
    }

    const minDim = Math.max(360, Math.min(this.width, this.height));
    this.nebulas = [
      {
        x: this.width * 0.24,
        y: this.height * 0.28,
        radius: minDim * 0.54,
        speed: 9,
        colorInner: env.nebulaPrimary,
        colorMid: env.nebulaSecondary,
      },
      {
        x: this.width * 0.76,
        y: this.height * 0.62,
        radius: minDim * 0.48,
        speed: 13,
        colorInner: env.nebulaSecondary,
        colorMid: env.nebulaPrimary,
      },
    ];
  }

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const rect = parent
      ? parent.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };
    const nextW = Math.max(300, Math.floor(rect.width));
    const nextH = Math.max(300, Math.floor(rect.height));
    const maxDpr = this.config.settings.graphicsQuality === 'low' ? 1 : 2;
    const nextDpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    if (nextW === this.width && nextH === this.height && nextDpr === this.dpr) {
      return;
    }

    const prevW = this.width || nextW;
    const prevH = this.height || nextH;

    this.width = nextW;
    this.height = nextH;
    this.dpr = nextDpr;

    this.canvas.width = Math.floor(nextW * nextDpr);
    this.canvas.height = Math.floor(nextH * nextDpr);

    if (this.stars.length > 0) {
      const scaleX = nextW / prevW;
      const scaleY = nextH / prevH;
      for (const s of this.stars) {
        s.x *= scaleX;
        s.y *= scaleY;
      }
      for (const n of this.nebulas) {
        n.x *= scaleX;
        n.y *= scaleY;
      }
    }

    if (this.ship) {
      this.ship.x = this.clamp(this.ship.x * (nextW / prevW), 28, nextW - 28);
      this.ship.y = this.clamp(this.ship.y * (nextH / prevH), 74, nextH - 34);
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.canvas.parentElement);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    } else {
      window.removeEventListener('resize', this.handleResize);
    }
  }

  private clearInputs(): void {
    this.heldKeys.clear();
    this.activePointerId = null;
    this.pointerTargetDeltaX = 0;
    this.pointerTargetDeltaY = 0;
  }

  private onWindowBlur = (): void => {
    this.clearInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
      if (this.state === 'PLAYING' && !this.pendingEndState) {
        this.pauseGame();
      }
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    const isButtonFocused = e.target instanceof HTMLButtonElement;

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      (code === 'Space' && !isButtonFocused)
    ) {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat) {
        if (this.state === 'PLAYING' && !this.pendingEndState) {
          this.audio.playUiClick();
          this.pauseGame();
        } else if (this.state === 'PAUSED') {
          this.audio.playUiClick();
          this.resumeGame();
        }
      }
      return;
    }

    if (this.state === 'PLAYING' && !this.pendingEndState && !e.repeat) {
      if (code === 'Space' && !isButtonFocused) {
        this.triggerLaserBlastAbility();
        return;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE') {
        this.triggerPhaseAbility();
        return;
      }
    }

    this.heldKeys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.state !== 'PLAYING' || !this.ship.alive) return;
    if (this.config.settings.controlScheme === 'keyboard') return;
    if (this.activePointerId !== null) return;

    this.activePointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerTargetDeltaX = 0;
    this.pointerTargetDeltaY = 0;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    if (this.state !== 'PLAYING' || !this.ship.alive) return;
    if (this.config.settings.controlScheme === 'keyboard') return;

    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    this.pointerTargetDeltaX += dx;
    this.pointerTargetDeltaY += dy;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activePointerId === e.pointerId) {
      this.activePointerId = null;
    }
  };

  // ==================== PUBLIC CONTROLS ====================
  public startNewGame(): void {
    this.audio.unlock();
    this.audio.playStart();
    this.audio.startMusic();
    this.audio.setMusicDucked(false);

    this.clearInputs();
    this.initBackdrop();

    this.score = 0;
    this.runCrystals = 0;
    this.isNewBest = false;
    this.elapsedTime = 0;
    this.timeAttackRemaining = 90;
    this.asteroidsDodged = 0;
    this.enemiesDefeated = 0;
    this.bossesDefeatedRun = 0;
    this.hudSyncTimer = 0;
    this.endReason = '';
    this.victory = false;
    this.rewardEarned = 0;
    this.runReported = false;

    this.asteroids = [];
    this.telegraphs = [];
    this.crystals = [];
    this.powerUpsOnField = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.enemies = [];
    this.activeBoss = null;

    this.particles = [];
    this.shards = [];
    this.shockwaves = [];
    this.floatingTexts = [];

    const shipDef = SHIP_MAP[this.config.shipId];
    const shieldLv = this.config.upgrades.shield;
    const capLv = this.config.upgrades.capacitor;
    const extraStartShields = shieldLv >= 5 ? 2 : shieldLv >= 3 ? 1 : 0;
    const startShields = shipDef.baseShieldCharges + extraStartShields;

    this.powerUps = {
      shieldCharges: startShields,
      maxShieldCharges: Math.max(3, startShields + 1),
      boost: 0,
      laser: 0,
      magnet: 0,
      invincibility: 0,
    };

    const cdScale = shipDef.cooldownMultiplier * Math.pow(0.92, capLv);
    this.laserPulseMaxCooldown = Number((11 * cdScale).toFixed(1));
    this.phaseShiftMaxCooldown = Number((16 * cdScale).toFixed(1));
    this.laserPulseCooldown = 0;
    this.phaseShiftCooldown = 0;

    this.autoFireTimer = 0.2;
    this.asteroidSpawnTimer = 0.55;
    this.crystalSpawnTimer = 0.9;
    this.powerUpSpawnTimer = 6.5;
    this.meteorSpawnTimer = 8.5;
    this.enemySpawnTimer = this.config.mode === 'mission' ? 7 : 18;
    this.nextEndlessBossTime = 50;
    this.bossWaveIndex = 0;

    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.hitFlash = 0;
    this.endDelayTimer = 0;
    this.pendingEndState = null;

    this.ship = this.createInitialShip();
    this.ship.x = this.width * 0.5;
    this.ship.y = this.height * 0.78;

    this.state = 'PLAYING';

    // Immediate Boss spawn in Boss Battle mode
    if (this.config.mode === 'boss') {
      this.spawnBoss(1);
    }

    this.emitHudSnapshot();
  }

  public pauseGame(): void {
    if (this.state !== 'PLAYING' || this.pendingEndState) return;
    this.clearInputs();
    this.state = 'PAUSED';
    this.audio.setMusicDucked(true);
    this.emitHudSnapshot();
  }

  public resumeGame(): void {
    if (this.state !== 'PAUSED') return;
    this.clearInputs();
    this.state = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.audio.setMusicDucked(false);
    this.emitHudSnapshot();
  }

  public returnToMenu(): void {
    this.clearInputs();
    this.audio.stopMusic();
    this.asteroids = [];
    this.telegraphs = [];
    this.crystals = [];
    this.powerUpsOnField = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.enemies = [];
    this.activeBoss = null;
    this.shards = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.pendingEndState = null;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.hitFlash = 0;

    this.ship = this.createInitialShip();
    this.ship.x = this.width * 0.5;
    this.ship.y = this.height * 0.78;
    this.powerUps = {
      shieldCharges: SHIP_MAP[this.config.shipId].baseShieldCharges,
      maxShieldCharges: 3,
      boost: 0,
      laser: 0,
      magnet: 0,
      invincibility: 0,
    };

    this.state = 'MENU';
    this.initBackdrop();
    this.emitHudSnapshot();
  }

  public triggerLaserBlastAbility(): void {
    if (this.state !== 'PLAYING' || !this.ship.alive || this.pendingEndState) return;
    if (this.laserPulseCooldown > 0) return;

    const capLv = this.config.upgrades.capacitor;
    this.powerUps.laser = Math.max(this.powerUps.laser, 6.0 + capLv * 0.7);
    this.laserPulseCooldown = this.laserPulseMaxCooldown;
    this.audio.playPowerUp();
    this.shockwaves.push({
      x: this.ship.x,
      y: this.ship.y,
      radius: 10,
      maxRadius: 56,
      life: 0.3,
      maxLife: 0.3,
      color: '#A855F7',
      lineWidth: 2.2,
    });
    this.floatingTexts.push({
      x: this.ship.x,
      y: this.ship.y - 32,
      vy: -45,
      text: 'LASER OVERDRIVE',
      color: '#E9D5FF',
      life: 0.85,
      maxLife: 0.85,
    });
    this.emitHudSnapshot();
  }

  public triggerPhaseAbility(): void {
    if (this.state !== 'PLAYING' || !this.ship.alive || this.pendingEndState) return;
    if (this.phaseShiftCooldown > 0) return;

    const shieldLv = this.config.upgrades.shield;
    this.powerUps.invincibility = Math.max(this.powerUps.invincibility, 4.0 + shieldLv * 0.5);
    this.powerUps.boost = Math.max(this.powerUps.boost, 4.0 + shieldLv * 0.4);
    this.phaseShiftCooldown = this.phaseShiftMaxCooldown;
    this.audio.playPowerUp();
    this.shockwaves.push({
      x: this.ship.x,
      y: this.ship.y,
      radius: 10,
      maxRadius: 62,
      life: 0.34,
      maxLife: 0.34,
      color: '#FFFFFF',
      lineWidth: 2.4,
    });
    this.floatingTexts.push({
      x: this.ship.x,
      y: this.ship.y - 32,
      vy: -45,
      text: 'PHASE SHIFT',
      color: '#FFFFFF',
      life: 0.85,
      maxLife: 0.85,
    });
    this.emitHudSnapshot();
  }

  private getDifficultyMultiplier(): number {
    const modeScale = this.config.mode === 'time_attack' ? 1.2 : 1.0;
    return (1 + Math.min(2.3, this.elapsedTime * 0.036)) * modeScale;
  }

  private getCurrentMissionStage() {
    if (this.config.mode !== 'mission') return null;
    return MISSION_STAGES[this.config.missionStageIndex % MISSION_STAGES.length];
  }

  private getMissionProgress(): number {
    const stage = this.getCurrentMissionStage();
    if (!stage) return 0;
    switch (stage.type) {
      case 'crystals':
        return this.runCrystals;
      case 'dodge':
        return this.asteroidsDodged;
      case 'survive':
        return Math.floor(this.elapsedTime);
      case 'enemies':
        return this.enemiesDefeated;
      case 'boss':
        return this.bossesDefeatedRun;
      default:
        return 0;
    }
  }

  private emitHudSnapshot(): void {
    const stage = this.getCurrentMissionStage();
    this.onHudChange({
      state: this.state,
      mode: this.config.mode,
      environment: this.getActiveEnvironmentId(),
      shipId: this.config.shipId,
      score: Math.floor(this.score),
      bestScore: this.bestScore,
      runCrystals: this.runCrystals,
      walletCrystals: this.config.walletCrystals,
      survivalTime: this.elapsedTime,
      timeRemaining: this.config.mode === 'time_attack' ? Math.max(0, this.timeAttackRemaining) : null,
      asteroidsDodged: this.asteroidsDodged,
      enemiesDefeated: this.enemiesDefeated,
      bossesDefeatedRun: this.bossesDefeatedRun,
      isNewBest: this.isNewBest,
      speedTier: Number(this.getDifficultyMultiplier().toFixed(1)),
      missionStage: stage,
      missionProgress: this.getMissionProgress(),
      boss: this.activeBoss
        ? {
            name: this.activeBoss.name,
            hp: Math.max(0, Math.ceil(this.activeBoss.hp)),
            maxHp: this.activeBoss.maxHp,
            phase: this.activeBoss.phase,
          }
        : null,
      powerUps: { ...this.powerUps },
      cooldowns: {
        laserPulseReadyIn: this.laserPulseCooldown,
        laserPulseMax: this.laserPulseMaxCooldown,
        phaseShiftReadyIn: this.phaseShiftCooldown,
        phaseShiftMax: this.phaseShiftMaxCooldown,
      },
      endReason: this.endReason,
      victory: this.victory,
      rewardEarned: this.rewardEarned,
    });
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const frame = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt, now / 1000);
      this.render(now / 1000);

      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  // ==================== UPDATE ====================
  private update(dt: number, totalTime: number): void {
    if (this.state === 'PAUSED') return;

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 36);
    }
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    const boostMult = this.powerUps.boost > 0 ? 1.55 : 1.0;
    const warpFactor =
      this.state === 'PLAYING' ? this.getDifficultyMultiplier() * boostMult : 0.78;

    for (const star of this.stars) {
      star.y += star.speed * warpFactor * dt;
      star.twinklePhase += star.twinkleSpeed * dt;
      if (star.y > this.height + 6) {
        star.y = -6;
        star.x = Math.random() * this.width;
      }
    }

    for (const neb of this.nebulas) {
      neb.y += neb.speed * warpFactor * dt;
      if (neb.y - neb.radius > this.height) {
        neb.y = -neb.radius;
        neb.x = Math.random() * this.width;
      }
    }

    if (this.state === 'MENU') {
      this.updateMenuShowcase(dt, totalTime);
      this.updateParticles(dt);
      return;
    }

    if (this.state === 'GAME_OVER' || this.state === 'VICTORY') {
      this.updateParticles(dt);
      this.updateDebris(dt);
      this.updateShockwaves(dt);
      return;
    }

    // PLAYING state
    if (this.pendingEndState) {
      this.endDelayTimer -= dt;
      this.updateAsteroids(dt);
      this.updateCrystals(dt);
      this.updateParticles(dt);
      this.updateDebris(dt);
      this.updateShockwaves(dt);
      this.updateFloatingTexts(dt);

      if (this.endDelayTimer <= 0) {
        const finalState = this.pendingEndState;
        this.pendingEndState = null;
        this.state = finalState;
        this.audio.setMusicDucked(true);
        this.finalizeRun(finalState === 'VICTORY');
        this.emitHudSnapshot();
      }
      return;
    }

    this.elapsedTime += dt;
    const diff = this.getDifficultyMultiplier();

    // Update power-up timers & ability cooldowns
    if (this.powerUps.boost > 0) this.powerUps.boost = Math.max(0, this.powerUps.boost - dt);
    if (this.powerUps.laser > 0) this.powerUps.laser = Math.max(0, this.powerUps.laser - dt);
    if (this.powerUps.magnet > 0) this.powerUps.magnet = Math.max(0, this.powerUps.magnet - dt);
    if (this.powerUps.invincibility > 0)
      this.powerUps.invincibility = Math.max(0, this.powerUps.invincibility - dt);

    if (this.laserPulseCooldown > 0) this.laserPulseCooldown = Math.max(0, this.laserPulseCooldown - dt);
    if (this.phaseShiftCooldown > 0) this.phaseShiftCooldown = Math.max(0, this.phaseShiftCooldown - dt);

    // Continuous survival score
    const shipDef = SHIP_MAP[this.config.shipId];
    const scoreMult = (this.powerUps.boost > 0 ? 2.0 : 1.0) * shipDef.scoreMultiplier;
    const prevInt = Math.floor(this.score);
    this.score += (14 + diff * 4.5) * scoreMult * dt;
    const nextInt = Math.floor(this.score);
    if (nextInt > this.bestScore) {
      this.bestScore = nextInt;
      this.isNewBest = true;
    }

    // Mode-specific win checks
    if (this.config.mode === 'time_attack') {
      this.timeAttackRemaining -= dt;
      if (this.timeAttackRemaining <= 0) {
        this.timeAttackRemaining = 0;
        this.triggerVictory('Time Attack Complete', 35);
        return;
      }
    } else if (this.config.mode === 'mission') {
      const stage = this.getCurrentMissionStage();
      if (stage) {
        if (stage.type === 'boss' && !this.activeBoss && this.bossesDefeatedRun === 0 && this.elapsedTime > 3) {
          this.spawnBoss(1);
        }
        if (this.getMissionProgress() >= stage.target) {
          this.triggerVictory(`Mission Stage ${stage.stage} Cleared`, stage.rewardCrystals);
          return;
        }
      }
    }

    this.hudSyncTimer += dt;
    if (nextInt !== prevInt && this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHudSnapshot();
    }

    this.updateShip(dt);
    this.updatePlayerWeapon(dt);
    this.updateSpawners(dt, diff);
    this.updateTelegraphs(dt);
    this.updatePlayerBullets(dt);
    this.updateEnemyBullets(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateAsteroids(dt);
    this.updateCrystals(dt);
    this.updatePowerUpPickups(dt);
    this.updateParticles(dt);
    this.updateShockwaves(dt);
    this.updateFloatingTexts(dt);
  }

  private updateMenuShowcase(dt: number, totalTime: number): void {
    const targetX = this.width * 0.5 + Math.sin(totalTime * 0.85) * Math.min(90, this.width * 0.14);
    const targetY = this.height * 0.79 + Math.cos(totalTime * 1.3) * 10;

    const dx = targetX - this.ship.x;
    const dy = targetY - this.ship.y;
    this.ship.vx = dx * 3.5;
    this.ship.vy = dy * 3.5;
    this.ship.x += this.ship.vx * dt;
    this.ship.y += this.ship.vy * dt;
    this.ship.roll = this.clamp(this.ship.vx / 260, -0.3, 0.3);
    this.ship.thrustPulse += dt * 16;

    this.emitThrusterExhaust(0.7);
  }

  private updateShip(dt: number): void {
    if (!this.ship.alive) return;

    const shipDef = SHIP_MAP[this.config.shipId];
    const thrusterLv = this.config.upgrades.thruster;
    const speedBoostFactor = this.powerUps.boost > 0 ? 1.42 : 1.0;
    const moveSpeed =
      shipDef.baseSpeed * (1 + thrusterLv * 0.07) * speedBoostFactor * Math.max(0.85, Math.min(1.22, this.width / 720));

    let inputX = 0;
    let inputY = 0;

    if (this.config.settings.controlScheme !== 'touch_drag') {
      if (this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA')) inputX -= 1;
      if (this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD')) inputX += 1;
      if (this.heldKeys.has('ArrowUp') || this.heldKeys.has('KeyW')) inputY -= 1;
      if (this.heldKeys.has('ArrowDown') || this.heldKeys.has('KeyS')) inputY += 1;
    }

    if (inputX !== 0 && inputY !== 0) {
      const invSqrt2 = 0.70710678;
      inputX *= invSqrt2;
      inputY *= invSqrt2;
    }

    if (inputX !== 0 || inputY !== 0) {
      const accel = 16 + shipDef.handlingStat * 0.6;
      this.ship.vx += (inputX * moveSpeed - this.ship.vx) * Math.min(1, accel * dt);
      this.ship.vy += (inputY * moveSpeed - this.ship.vy) * Math.min(1, accel * dt);
      this.ship.x += this.ship.vx * dt;
      this.ship.y += this.ship.vy * dt;
    } else if (this.activePointerId !== null) {
      const dragVx = this.pointerTargetDeltaX / Math.max(dt, 0.008);
      this.ship.vx += (this.clamp(dragVx, -750, 750) - this.ship.vx) * Math.min(1, 14 * dt);
      this.ship.x += this.pointerTargetDeltaX;
      this.ship.y += this.pointerTargetDeltaY;
      this.pointerTargetDeltaX = 0;
      this.pointerTargetDeltaY = 0;
    } else {
      const damping = Math.exp(-15 * dt);
      this.ship.vx *= damping;
      this.ship.vy *= damping;
      this.ship.x += this.ship.vx * dt;
      this.ship.y += this.ship.vy * dt;
    }

    const marginX = 28;
    const minY = 84;
    const maxY = this.height - 36;

    if (this.ship.x < marginX) {
      this.ship.x = marginX;
      if (this.ship.vx < 0) this.ship.vx = 0;
    } else if (this.ship.x > this.width - marginX) {
      this.ship.x = this.width - marginX;
      if (this.ship.vx > 0) this.ship.vx = 0;
    }

    if (this.ship.y < minY) {
      this.ship.y = minY;
      if (this.ship.vy < 0) this.ship.vy = 0;
    } else if (this.ship.y > maxY) {
      this.ship.y = maxY;
      if (this.ship.vy > 0) this.ship.vy = 0;
    }

    const targetRoll = this.clamp(this.ship.vx / 440, -0.42, 0.42);
    this.ship.roll += (targetRoll - this.ship.roll) * Math.min(1, 14 * dt);
    this.ship.thrustPulse += dt * 22;

    if (this.ship.collectFlash > 0) {
      this.ship.collectFlash = Math.max(0, this.ship.collectFlash - dt * 3.5);
    }
    if (this.ship.damageGraceTimer > 0) {
      this.ship.damageGraceTimer = Math.max(0, this.ship.damageGraceTimer - dt);
    }

    this.emitThrusterExhaust(this.powerUps.boost > 0 ? 1.4 : 1.0);
  }

  private emitThrusterExhaust(intensity: number): void {
    if (!this.config.settings.particlesEnabled) return;
    const maxP = this.config.settings.graphicsQuality === 'low' ? 70 : this.config.settings.graphicsQuality === 'medium' ? 160 : 280;
    if (this.particles.length > maxP) return;
    if (Math.random() > 0.82 * intensity) return;

    const shipDef = SHIP_MAP[this.config.shipId];
    const offsets = [-8, 8];
    for (const ox of offsets) {
      const px = this.ship.x + ox * Math.cos(this.ship.roll * 0.35) + (Math.random() - 0.5) * 3;
      const py = this.ship.y + 20;
      this.particles.push({
        x: px,
        y: py,
        vx: (Math.random() - 0.5) * 24 + this.ship.vx * 0.08,
        vy: 120 + Math.random() * 90,
        size: 1.7 + Math.random() * 2.0,
        life: 0.22 + Math.random() * 0.14,
        maxLife: 0.36,
        color: this.powerUps.boost > 0 ? '#3B82F6' : Math.random() < 0.65 ? shipDef.accentColor : '#E4E4E7',
      });
    }
  }

  private updatePlayerWeapon(dt: number): void {
    if (!this.ship.alive) return;

    const laserActive = this.powerUps.laser > 0;
    const combatPresent = this.activeBoss !== null || this.enemies.length > 0 || this.config.mode === 'boss';

    if (!laserActive && !combatPresent) return;

    const capLv = this.config.upgrades.capacitor;
    const interval = laserActive ? Math.max(0.1, 0.16 - capLv * 0.01) : Math.max(0.22, 0.34 - capLv * 0.02);
    const dmg = (laserActive ? 22 : 13) * (1 + capLv * 0.14);

    this.autoFireTimer -= dt;
    if (this.autoFireTimer <= 0) {
      this.autoFireTimer = interval;

      if (laserActive) {
        // Triple plasma volley
        this.playerBullets.push(
          { x: this.ship.x - 12, y: this.ship.y - 16, vx: -45, vy: -760, damage: dmg, color: '#A855F7', length: 16 },
          { x: this.ship.x, y: this.ship.y - 26, vx: 0, vy: -820, damage: dmg * 1.15, color: '#22D3EE', length: 20 },
          { x: this.ship.x + 12, y: this.ship.y - 16, vx: 45, vy: -760, damage: dmg, color: '#A855F7', length: 16 }
        );
        this.audio.playLaser();
      } else {
        // Light twin defense pulse when engaging enemies/boss
        this.playerBullets.push(
          { x: this.ship.x - 9, y: this.ship.y - 18, vx: 0, vy: -720, damage: dmg, color: '#22D3EE', length: 13 },
          { x: this.ship.x + 9, y: this.ship.y - 18, vx: 0, vy: -720, damage: dmg, color: '#22D3EE', length: 13 }
        );
        this.audio.playLaser();
      }
    }
  }

  private updateSpawners(dt: number, diff: number): void {
    const env = ENVIRONMENT_MAP[this.getActiveEnvironmentId()];
    const widthFactor = this.clamp(this.width / 800, 0.75, 1.55);

    // Reduce asteroid density slightly while fighting a boss so patterns remain fair
    const bossFactor = this.activeBoss ? 0.55 : 1.0;
    const baseInterval = Math.max(
      0.24,
      (0.95 / Math.pow(diff, 0.7)) / (widthFactor * env.hazardDensity * bossFactor)
    );

    this.asteroidSpawnTimer -= dt;
    if (this.asteroidSpawnTimer <= 0) {
      this.spawnAsteroid(diff);
      this.asteroidSpawnTimer = baseInterval * (0.75 + Math.random() * 0.5);
    }

    const crystalMult = this.config.mode === 'time_attack' ? 1.45 : env.crystalBonus;
    this.crystalSpawnTimer -= dt;
    if (this.crystalSpawnTimer <= 0) {
      this.spawnCrystal(diff);
      this.crystalSpawnTimer = Math.max(1.0, (2.35 / crystalMult) - diff * 0.16) * (0.8 + Math.random() * 0.4);
    }

    this.powerUpSpawnTimer -= dt;
    if (this.powerUpSpawnTimer <= 0) {
      this.spawnPowerUpPickup();
      this.powerUpSpawnTimer = 10.5 + Math.random() * 5.5;
    }

    if (this.elapsedTime > 9 && !this.activeBoss) {
      this.meteorSpawnTimer -= dt;
      if (this.meteorSpawnTimer <= 0) {
        this.spawnMeteorTelegraph(diff);
        this.meteorSpawnTimer = Math.max(3.8, 8.2 - diff * 1.1) * (0.8 + Math.random() * 0.4);
      }
    }

    // Enemy ships
    const allowEnemies =
      this.config.mode === 'mission' ||
      this.config.mode === 'boss' ||
      (this.config.mode === 'endless' && this.elapsedTime > 18);

    if (allowEnemies && !this.activeBoss) {
      this.enemySpawnTimer -= dt;
      if (this.enemySpawnTimer <= 0) {
        this.spawnEnemy(diff);
        this.enemySpawnTimer = this.config.mode === 'mission' ? 4.2 : Math.max(4.5, 11.5 - diff * 1.5);
      }
    }

    // Periodic Endless Boss every ~50s
    if (this.config.mode === 'endless' && !this.activeBoss && this.elapsedTime >= this.nextEndlessBossTime) {
      this.bossWaveIndex += 1;
      this.spawnBoss(this.bossWaveIndex);
      this.nextEndlessBossTime = this.elapsedTime + 62;
    }
  }

  private createAsteroidShape(radius: number): { vertices: AsteroidVertex[]; craters: AsteroidCrater[] } {
    const count = 9 + Math.floor(Math.random() * 4);
    const vertices: AsteroidVertex[] = [];
    for (let i = 0; i < count; i++) {
      vertices.push({
        angle: (i / count) * Math.PI * 2,
        radiusScale: 0.76 + Math.random() * 0.32,
      });
    }

    const craterCount = radius > 26 ? 3 : 2;
    const craters: AsteroidCrater[] = [];
    for (let i = 0; i < craterCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.random() * radius * 0.42;
      craters.push({
        x: Math.cos(a) * dist,
        y: Math.sin(a) * dist,
        r: radius * (0.14 + Math.random() * 0.14),
      });
    }

    return { vertices, craters };
  }

  private spawnAsteroid(
    diff: number,
    overrideParams?: { x: number; vx: number; vy: number; radius: number; isMeteor: boolean }
  ): void {
    const env = ENVIRONMENT_MAP[this.getActiveEnvironmentId()];
    const sizeRoll = Math.random();
    const radius = overrideParams
      ? overrideParams.radius
      : sizeRoll < 0.35
      ? 16 + Math.random() * 7
      : sizeRoll < 0.78
      ? 25 + Math.random() * 11
      : 37 + Math.random() * 12;

    const x = overrideParams ? overrideParams.x : radius + Math.random() * Math.max(40, this.width - radius * 2);
    const speedBase = (165 + Math.random() * 110) * Math.pow(diff, 0.62);
    const sizeSpeedScale = 30 / Math.max(18, radius);
    const vy = overrideParams ? overrideParams.vy : speedBase * this.clamp(sizeSpeedScale, 0.75, 1.32);
    const vx = overrideParams ? overrideParams.vx : (Math.random() - 0.5) * (38 + diff * 24);

    const { vertices, craters } = this.createAsteroidShape(radius);
    const isMeteor = overrideParams?.isMeteor ?? false;
    const maxHp = isMeteor ? 28 : Math.round(radius * 0.9);

    this.asteroids.push({
      x,
      y: -radius - 14,
      vx,
      vy,
      radius,
      hp: maxHp,
      maxHp,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * (isMeteor ? 5.2 : 2.5),
      vertices,
      craters,
      isMeteor,
      style: env.obstacleStyle,
      veinColor: isMeteor ? '#A855F7' : env.obstacleStyle === 'ice' ? '#67E8F9' : '#94A3B8',
      grazed: false,
      hitFlash: 0,
    });
  }

  private spawnMeteorTelegraph(diff: number): void {
    const radius = 19 + Math.random() * 6;
    const x = 48 + Math.random() * Math.max(40, this.width - 96);
    const vx = (this.ship.x - x) * 0.22;
    const vy = (420 + Math.random() * 85) * Math.pow(diff, 0.45);

    this.telegraphs.push({
      x,
      vx: this.clamp(vx, -130, 130),
      vy,
      radius,
      timer: 0,
      duration: 1.05,
    });
  }

  private spawnCrystal(diff: number): void {
    const isRare = Math.random() < 0.2;
    const radius = isRare ? 15 : 13;
    const x = 40 + Math.random() * Math.max(40, this.width - 80);
    const vy = (145 + Math.random() * 45) * Math.pow(diff, 0.44);

    this.crystals.push({
      x,
      y: -radius - 10,
      vx: (Math.random() - 0.5) * 24,
      vy,
      radius,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 0.9),
      pulsePhase: Math.random() * Math.PI * 2,
      isRare,
      value: isRare ? 100 : 50,
    });
  }

  private spawnPowerUpPickup(): void {
    const types: PowerUpType[] = ['shield', 'boost', 'laser', 'magnet', 'invincibility'];
    const type = types[Math.floor(Math.random() * types.length)];
    const x = 48 + Math.random() * Math.max(40, this.width - 96);
    this.powerUpsOnField.push({
      x,
      y: -24,
      vy: 135,
      radius: 17,
      type,
      pulsePhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnEnemy(diff: number): void {
    const kind = Math.random() < 0.62 ? 'scout' : 'interceptor';
    const x = 48 + Math.random() * Math.max(40, this.width - 96);
    this.enemies.push({
      x,
      y: -28,
      vx: (Math.random() - 0.5) * 70,
      vy: kind === 'scout' ? 120 + diff * 18 : 88,
      radius: kind === 'scout' ? 16 : 20,
      hp: kind === 'scout' ? 24 : 44,
      maxHp: kind === 'scout' ? 24 : 44,
      kind,
      fireTimer: 1.0 + Math.random() * 0.8,
      hoverTimer: kind === 'interceptor' ? 4.2 : 0,
      hitFlash: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private spawnBoss(tier: number): void {
    const name = BOSS_NAMES[(tier - 1) % BOSS_NAMES.length];
    const maxHp = 480 + (tier - 1) * 260;
    this.activeBoss = {
      name,
      tier,
      x: this.width * 0.5,
      y: -90,
      targetY: Math.min(155, this.height * 0.22),
      vx: 95 + tier * 15,
      radius: 48,
      hp: maxHp,
      maxHp,
      phase: 1,
      attackTimer: 1.4,
      patternIndex: 0,
      sweepAngle: 0,
      hitFlash: 0,
      entering: true,
    };
    this.audio.playBossWarning();
    this.floatingTexts.push({
      x: this.width * 0.5,
      y: Math.min(210, this.height * 0.34),
      vy: -22,
      text: `WARNING: ${name}`,
      color: '#C084FC',
      life: 1.8,
      maxLife: 1.8,
    });
    this.emitHudSnapshot();
  }

  // ==================== ENTITY UPDATES ====================
  private updateTelegraphs(dt: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.timer += dt;
      if (t.timer >= t.duration) {
        this.spawnAsteroid(this.getDifficultyMultiplier(), {
          x: t.x,
          vx: t.vx,
          vy: t.vy,
          radius: t.radius,
          isMeteor: true,
        });
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private updatePlayerBullets(dt: number): void {
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const b = this.playerBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y < -30 || b.x < -30 || b.x > this.width + 30) {
        this.playerBullets.splice(i, 1);
        continue;
      }

      let consumed = false;

      // Hit Boss
      if (this.activeBoss && !this.activeBoss.entering) {
        const dx = b.x - this.activeBoss.x;
        const dy = b.y - this.activeBoss.y;
        if (dx * dx + dy * dy <= (this.activeBoss.radius + 6) ** 2) {
          this.activeBoss.hp -= b.damage;
          this.activeBoss.hitFlash = 0.12;
          this.score += 10;
          this.emitBurst(b.x, b.y, 4, '#22D3EE', 70);
          consumed = true;
          if (this.activeBoss.hp <= 0) {
            this.handleBossDefeated();
          }
        }
      }

      // Hit Enemy Ships
      if (!consumed) {
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          const dx = b.x - e.x;
          const dy = b.y - e.y;
          if (dx * dx + dy * dy <= (e.radius + 6) ** 2) {
            e.hp -= b.damage;
            e.hitFlash = 0.12;
            this.emitBurst(b.x, b.y, 4, '#A855F7', 80);
            consumed = true;
            if (e.hp <= 0) {
              this.destroyEnemy(j);
            }
            break;
          }
        }
      }

      // Hit Asteroids
      if (!consumed) {
        for (let j = this.asteroids.length - 1; j >= 0; j--) {
          const a = this.asteroids[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          if (dx * dx + dy * dy <= (a.radius + 4) ** 2) {
            a.hp -= b.damage;
            a.hitFlash = 0.1;
            this.emitBurst(b.x, b.y, 3, '#D4D4D8', 65);
            consumed = true;
            if (a.hp <= 0) {
              this.destroyAsteroid(j, true);
            }
            break;
          }
        }
      }

      if (consumed) {
        this.playerBullets.splice(i, 1);
      }
    }
  }

  private updateEnemyBullets(dt: number): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y > this.height + 30 || b.y < -30 || b.x < -30 || b.x > this.width + 30) {
        this.enemyBullets.splice(i, 1);
        continue;
      }

      if (this.ship.alive && !this.pendingEndState) {
        const dx = b.x - this.ship.x;
        const dy = b.y - this.ship.y;
        const hitDist = b.radius + this.ship.hitRadius;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          this.enemyBullets.splice(i, 1);
          this.handlePlayerHit('Intercepted by enemy fire');
          return;
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.kind === 'interceptor' && e.y > this.height * 0.22 && e.hoverTimer > 0) {
        e.hoverTimer -= dt;
        e.x += Math.sin(this.elapsedTime * 2 + e.phase) * 60 * dt;
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }

      if (e.x < 30 || e.x > this.width - 30) {
        e.vx *= -1;
        e.x = this.clamp(e.x, 30, this.width - 30);
      }

      // Enemy firing
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 24 && e.y < this.height * 0.72) {
        if (e.kind === 'scout') {
          const angle = Math.atan2(this.ship.y - e.y, this.ship.x - e.x);
          this.enemyBullets.push({
            x: e.x,
            y: e.y + e.radius,
            vx: Math.cos(angle) * 235,
            vy: Math.sin(angle) * 235,
            radius: 4.5,
            color: '#38BDF8',
          });
          e.fireTimer = 1.9;
        } else {
          this.enemyBullets.push({
            x: e.x,
            y: e.y + e.radius,
            vx: 0,
            vy: 340,
            radius: 5.5,
            color: '#A855F7',
          });
          e.fireTimer = 2.2;
        }
      }

      // Ship collision
      if (this.ship.alive && !this.pendingEndState) {
        const dx = e.x - this.ship.x;
        const dy = e.y - this.ship.y;
        const hitDist = e.radius * 0.85 + this.ship.hitRadius;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          if (this.powerUps.invincibility > 0) {
            this.destroyEnemy(i);
            continue;
          } else {
            this.destroyEnemy(i);
            this.handlePlayerHit('Collided with enemy interceptor');
            return;
          }
        }
      }

      if (e.y > this.height + 50) {
        this.enemies.splice(i, 1);
      }
    }
  }

  private destroyEnemy(index: number): void {
    const e = this.enemies[index];
    this.enemies.splice(index, 1);
    this.enemiesDefeated += 1;
    this.score += 120;
    this.audio.playEnemyDestroy();
    this.emitBurst(e.x, e.y, 16, '#38BDF8', 175);
    this.shockwaves.push({
      x: e.x,
      y: e.y,
      radius: 6,
      maxRadius: 46,
      life: 0.3,
      maxLife: 0.3,
      color: '#38BDF8',
      lineWidth: 2,
    });
    this.floatingTexts.push({
      x: e.x,
      y: e.y,
      vy: -45,
      text: '+120',
      color: '#BAE6FD',
      life: 0.75,
      maxLife: 0.75,
    });

    // Chance to drop a crystal
    if (Math.random() < 0.55) {
      this.crystals.push({
        x: e.x,
        y: e.y,
        vx: (Math.random() - 0.5) * 30,
        vy: 130,
        radius: 13,
        rotation: 0,
        rotSpeed: 2.1,
        pulsePhase: 0,
        isRare: Math.random() < 0.25,
        value: 50,
      });
    }
    this.emitHudSnapshot();
  }

  private updateBoss(dt: number): void {
    const boss = this.activeBoss;
    if (!boss) return;

    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);

    if (boss.entering) {
      boss.y += 125 * dt;
      if (boss.y >= boss.targetY) {
        boss.y = boss.targetY;
        boss.entering = false;
      }
      return;
    }

    // Phase 2 under 50% HP
    boss.phase = boss.hp <= boss.maxHp * 0.5 ? 2 : 1;

    const speedMult = boss.phase === 2 ? 1.35 : 1.0;
    boss.x += boss.vx * speedMult * dt;
    if (boss.x < boss.radius + 26) {
      boss.x = boss.radius + 26;
      boss.vx = Math.abs(boss.vx);
    } else if (boss.x > this.width - boss.radius - 26) {
      boss.x = this.width - boss.radius - 26;
      boss.vx = -Math.abs(boss.vx);
    }

    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      const pattern = boss.patternIndex % 3;
      boss.patternIndex += 1;

      if (pattern === 0) {
        // Fan spread volley
        const count = boss.phase === 2 ? 7 : 5;
        const spread = 0.85;
        for (let i = 0; i < count; i++) {
          const offset = (i / (count - 1) - 0.5) * spread;
          const angle = Math.PI / 2 + offset;
          this.enemyBullets.push({
            x: boss.x,
            y: boss.y + boss.radius * 0.65,
            vx: Math.cos(angle) * 230,
            vy: Math.sin(angle) * 230,
            radius: 5.5,
            color: '#A855F7',
          });
        }
        boss.attackTimer = boss.phase === 2 ? 1.35 : 1.75;
      } else if (pattern === 1) {
        // Aimed 3-round burst toward player
        const baseAngle = Math.atan2(this.ship.y - boss.y, this.ship.x - boss.x);
        [-0.14, 0, 0.14].forEach((offset) => {
          this.enemyBullets.push({
            x: boss.x,
            y: boss.y + boss.radius * 0.55,
            vx: Math.cos(baseAngle + offset) * 270,
            vy: Math.sin(baseAngle + offset) * 270,
            radius: 5,
            color: '#22D3EE',
          });
        });
        boss.attackTimer = boss.phase === 2 ? 1.2 : 1.6;
      } else {
        // Escort drone or sweeping ring
        if (this.enemies.length < 2) {
          this.spawnEnemy(this.getDifficultyMultiplier());
        } else {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI + 0.25;
            this.enemyBullets.push({
              x: boss.x,
              y: boss.y + 10,
              vx: Math.cos(a) * 210,
              vy: Math.sin(a) * 210,
              radius: 5,
              color: '#38BDF8',
            });
          }
        }
        boss.attackTimer = 1.9;
      }
    }

    // Contact collision with boss body
    if (this.ship.alive && !this.pendingEndState) {
      const dx = boss.x - this.ship.x;
      const dy = boss.y - this.ship.y;
      const hitDist = boss.radius * 0.8 + this.ship.hitRadius;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        this.handlePlayerHit('Destroyed by Dreadnought hull');
      }
    }
  }

  private handleBossDefeated(): void {
    const boss = this.activeBoss;
    if (!boss) return;

    const bx = boss.x;
    const by = boss.y;
    const tier = boss.tier;
    this.activeBoss = null;
    this.bossesDefeatedRun += 1;
    this.score += 1200 * tier;

    this.audio.playExplosion();
    this.audio.playVictory();
    if (this.config.settings.screenShake && !this.reducedMotion) {
      this.shakeIntensity = 20;
      this.hitstopTimer = 0.065;
    }

    this.emitBurst(bx, by, 42, '#A855F7', 270);
    this.emitBurst(bx, by, 32, '#22D3EE', 230);
    this.shockwaves.push(
      { x: bx, y: by, radius: 14, maxRadius: 150, life: 0.65, maxLife: 0.65, color: '#A855F7', lineWidth: 4 },
      { x: bx, y: by, radius: 8, maxRadius: 100, life: 0.48, maxLife: 0.48, color: '#22D3EE', lineWidth: 3 }
    );

    // Drop crystal shower
    for (let i = 0; i < 6; i++) {
      this.crystals.push({
        x: bx + (Math.random() - 0.5) * 90,
        y: by + (Math.random() - 0.5) * 50,
        vx: (Math.random() - 0.5) * 75,
        vy: 120 + Math.random() * 50,
        radius: 14,
        rotation: Math.random() * Math.PI,
        rotSpeed: 2.2,
        pulsePhase: i,
        isRare: i % 2 === 0,
        value: i % 2 === 0 ? 100 : 50,
      });
    }

    if (this.config.mode === 'boss') {
      if (tier >= 3) {
        this.triggerVictory('All Capital Bosses Defeated', 75);
      } else {
        this.floatingTexts.push({
          x: bx,
          y: by,
          vy: -30,
          text: `BOSS CLEARED · NEXT WAVE INCOMING`,
          color: '#22D3EE',
          life: 1.8,
          maxLife: 1.8,
        });
        window.setTimeout(() => {
          if (this.state === 'PLAYING' && this.config.mode === 'boss' && !this.activeBoss && !this.pendingEndState) {
            this.spawnBoss(tier + 1);
          }
        }, 2600);
      }
    }

    this.emitHudSnapshot();
  }

  private updateAsteroids(dt: number): void {
    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const a = this.asteroids[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rotation += a.rotSpeed * dt;
      if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);

      if (a.isMeteor && this.config.settings.particlesEnabled && this.particles.length < 240 && Math.random() < 0.6) {
        this.particles.push({
          x: a.x + (Math.random() - 0.5) * a.radius * 0.7,
          y: a.y - a.radius * 0.4,
          vx: -a.vx * 0.15 + (Math.random() - 0.5) * 25,
          vy: -a.vy * 0.15,
          size: 2.0 + Math.random() * 2.0,
          life: 0.24,
          maxLife: 0.24,
          color: '#A855F7',
        });
      }

      if (this.ship.alive && !this.pendingEndState) {
        const dx = a.x - this.ship.x;
        const dy = a.y - this.ship.y;
        const distSq = dx * dx + dy * dy;
        const hitDist = a.radius * 0.8 + this.ship.hitRadius;

        if (distSq <= hitDist * hitDist) {
          if (this.powerUps.invincibility > 0) {
            this.destroyAsteroid(i, true);
            continue;
          } else {
            this.destroyAsteroid(i, false);
            this.handlePlayerHit('Asteroid collision');
            return;
          }
        }

        const grazeDist = hitDist + 18;
        if (!a.grazed && distSq <= grazeDist * grazeDist) {
          a.grazed = true;
          this.score += 20;
          this.audio.playGraze();
          this.floatingTexts.push({
            x: this.ship.x,
            y: this.ship.y - 30,
            vy: -42,
            text: '+20 GRAZE',
            color: '#93C5FD',
            life: 0.65,
            maxLife: 0.65,
          });
          this.emitBurst((this.ship.x + a.x) * 0.5, (this.ship.y + a.y) * 0.5, 5, '#22D3EE', 85);
          this.emitHudSnapshot();
        }
      }

      if (a.y - a.radius > this.height + 60 || a.x < -120 || a.x > this.width + 120) {
        this.asteroids.splice(i, 1);
        this.asteroidsDodged += 1;
      }
    }
  }

  private destroyAsteroid(index: number, grantScore: boolean): void {
    const a = this.asteroids[index];
    this.asteroids.splice(index, 1);
    this.emitBurst(a.x, a.y, 12, '#D4D4D8', 150);
    if (grantScore) {
      this.score += 45;
      this.audio.playEnemyDestroy();
      this.floatingTexts.push({
        x: a.x,
        y: a.y,
        vy: -40,
        text: '+45',
        color: '#E4E4E7',
        life: 0.6,
        maxLife: 0.6,
      });
    }
  }

  private updateCrystals(dt: number): void {
    const shipDef = SHIP_MAP[this.config.shipId];
    const magnetLv = this.config.upgrades.magnet;
    const baseMagnet = 92 + shipDef.magnetBonus + magnetLv * 22;
    const activeMagnet = this.powerUps.magnet > 0 ? Math.max(this.width, this.height) * 0.85 : baseMagnet;

    for (let i = this.crystals.length - 1; i >= 0; i--) {
      const c = this.crystals[i];
      c.rotation += c.rotSpeed * dt;
      c.pulsePhase += dt * 4.5;

      if (this.ship.alive && !this.pendingEndState) {
        const dx = this.ship.x - c.x;
        const dy = this.ship.y - c.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < activeMagnet * activeMagnet && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const speed = this.powerUps.magnet > 0 ? 520 : 340;
          const pull = (1 - dist / activeMagnet) * speed * dt + (this.powerUps.magnet > 0 ? 180 * dt : 0);
          c.x += (dx / dist) * pull;
          c.y += (dy / dist) * pull;
        }
      }

      c.x += c.vx * dt;
      c.y += c.vy * dt;

      if (c.x < 24 || c.x > this.width - 24) {
        c.vx *= -1;
        c.x = this.clamp(c.x, 24, this.width - 24);
      }

      if (this.ship.alive && !this.pendingEndState) {
        const dx = c.x - this.ship.x;
        const dy = c.y - this.ship.y;
        const collectDist = c.radius + this.ship.radius + 8;
        if (dx * dx + dy * dy <= collectDist * collectDist) {
          this.collectCrystal(c);
          this.crystals.splice(i, 1);
          continue;
        }
      }

      if (c.y - c.radius > this.height + 40) {
        this.crystals.splice(i, 1);
      }
    }
  }

  private collectCrystal(c: Crystal): void {
    const shipDef = SHIP_MAP[this.config.shipId];
    const magnetLv = this.config.upgrades.magnet;
    const bonusMult = shipDef.scoreMultiplier * (1 + magnetLv * 0.08);
    const pts = Math.round(c.value * bonusMult);

    this.runCrystals += c.isRare ? 2 : 1;
    this.score += pts;
    if (Math.floor(this.score) > this.bestScore) {
      this.bestScore = Math.floor(this.score);
      this.isNewBest = true;
    }

    this.ship.collectFlash = 1.0;
    this.audio.playCrystalCollect(c.isRare);

    const color = c.isRare ? '#A855F7' : '#22D3EE';
    this.emitBurst(c.x, c.y, c.isRare ? 18 : 12, color, c.isRare ? 185 : 145);
    this.shockwaves.push({
      x: c.x,
      y: c.y,
      radius: 8,
      maxRadius: c.isRare ? 62 : 46,
      life: 0.34,
      maxLife: 0.34,
      color,
      lineWidth: 2.3,
    });
    this.floatingTexts.push({
      x: c.x,
      y: c.y - 12,
      vy: -56,
      text: `+${pts}`,
      color: c.isRare ? '#E9D5FF' : '#A5F3FC',
      life: 0.78,
      maxLife: 0.78,
    });

    this.emitHudSnapshot();
  }

  private updatePowerUpPickups(dt: number): void {
    for (let i = this.powerUpsOnField.length - 1; i >= 0; i--) {
      const p = this.powerUpsOnField[i];
      p.y += p.vy * dt;
      p.pulsePhase += dt * 4;

      if (this.ship.alive && !this.pendingEndState) {
        const dx = p.x - this.ship.x;
        const dy = p.y - this.ship.y;
        const collectDist = p.radius + this.ship.radius + 8;
        if (dx * dx + dy * dy <= collectDist * collectDist) {
          this.activatePowerUp(p.type);
          this.powerUpsOnField.splice(i, 1);
          continue;
        }
      }

      if (p.y - p.radius > this.height + 40) {
        this.powerUpsOnField.splice(i, 1);
      }
    }
  }

  private activatePowerUp(type: PowerUpType): void {
    const info = POWERUP_INFO[type];
    const shieldLv = this.config.upgrades.shield;
    const capLv = this.config.upgrades.capacitor;

    this.audio.playPowerUp();
    this.score += 75;

    switch (type) {
      case 'shield':
        this.powerUps.shieldCharges = Math.min(this.powerUps.maxShieldCharges, this.powerUps.shieldCharges + 1);
        break;
      case 'boost':
        this.powerUps.boost = Math.max(this.powerUps.boost, info.duration + shieldLv * 0.4);
        break;
      case 'laser':
        this.powerUps.laser = Math.max(this.powerUps.laser, info.duration + capLv * 0.8);
        break;
      case 'magnet':
        this.powerUps.magnet = Math.max(this.powerUps.magnet, info.duration + this.config.upgrades.magnet * 0.8);
        break;
      case 'invincibility':
        this.powerUps.invincibility = Math.max(this.powerUps.invincibility, info.duration + shieldLv * 0.6);
        break;
    }

    this.shockwaves.push({
      x: this.ship.x,
      y: this.ship.y,
      radius: 10,
      maxRadius: 68,
      life: 0.36,
      maxLife: 0.36,
      color: info.color,
      lineWidth: 2.5,
    });
    this.floatingTexts.push({
      x: this.ship.x,
      y: this.ship.y - 32,
      vy: -48,
      text: info.label.toUpperCase(),
      color: info.color,
      life: 0.95,
      maxLife: 0.95,
    });
    this.emitHudSnapshot();
  }

  private handlePlayerHit(reason: string): void {
    if (this.ship.damageGraceTimer > 0 || this.powerUps.invincibility > 0 || this.pendingEndState) {
      return;
    }

    // Absorb hit with Energy Shield if available
    if (this.powerUps.shieldCharges > 0) {
      this.powerUps.shieldCharges -= 1;
      this.ship.damageGraceTimer = 1.4;
      this.audio.playShieldBlock();

      if (this.config.settings.screenShake && !this.reducedMotion) {
        this.shakeIntensity = 11;
        this.hitFlash = 0.45;
      }

      this.shockwaves.push({
        x: this.ship.x,
        y: this.ship.y,
        radius: 16,
        maxRadius: 96,
        life: 0.4,
        maxLife: 0.4,
        color: '#22D3EE',
        lineWidth: 3,
      });
      this.emitBurst(this.ship.x, this.ship.y, 18, '#22D3EE', 180);
      this.floatingTexts.push({
        x: this.ship.x,
        y: this.ship.y - 32,
        vy: -45,
        text: 'SHIELD ABSORBED',
        color: '#A5F3FC',
        life: 0.9,
        maxLife: 0.9,
      });
      this.emitHudSnapshot();
      return;
    }

    // Fatal hull breach
    this.triggerShipExplosion(reason);
  }

  private triggerShipExplosion(reason: string): void {
    this.ship.alive = false;
    this.pendingEndState = 'GAME_OVER';
    this.endDelayTimer = 0.85;
    this.endReason = reason;
    this.victory = false;

    if (this.config.settings.screenShake && !this.reducedMotion) {
      this.hitstopTimer = 0.065;
      this.shakeIntensity = 18;
      this.hitFlash = 0.85;
    }

    this.audio.playExplosion();

    this.shockwaves.push(
      {
        x: this.ship.x,
        y: this.ship.y,
        radius: 10,
        maxRadius: 120,
        life: 0.55,
        maxLife: 0.55,
        color: '#22D3EE',
        lineWidth: 3.5,
      },
      {
        x: this.ship.x,
        y: this.ship.y,
        radius: 6,
        maxRadius: 84,
        life: 0.42,
        maxLife: 0.42,
        color: '#A855F7',
        lineWidth: 3,
      }
    );

    this.emitBurst(this.ship.x, this.ship.y, 26, '#FFFFFF', 240);
    this.emitBurst(this.ship.x, this.ship.y, 22, '#22D3EE', 210);
    this.emitBurst(this.ship.x, this.ship.y, 14, '#A855F7', 165);

    const shardColors = ['#FFFFFF', '#D4D4D8', '#22D3EE', '#52525B'];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const speed = 90 + Math.random() * 190;
      this.shards.push({
        x: this.ship.x,
        y: this.ship.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 12,
        size: 5 + Math.random() * 7,
        life: 0.8 + Math.random() * 0.4,
        maxLife: 1.2,
        color: shardColors[i % shardColors.length],
      });
    }

    this.emitHudSnapshot();
  }

  private triggerVictory(reason: string, bonusCrystals: number): void {
    this.pendingEndState = 'VICTORY';
    this.endDelayTimer = 0.65;
    this.endReason = reason;
    this.victory = true;
    this.rewardEarned = bonusCrystals;
    this.score += 500;
    if (Math.floor(this.score) > this.bestScore) {
      this.bestScore = Math.floor(this.score);
      this.isNewBest = true;
    }

    this.audio.playVictory();
    this.shockwaves.push({
      x: this.ship.x,
      y: this.ship.y,
      radius: 12,
      maxRadius: 130,
      life: 0.55,
      maxLife: 0.55,
      color: '#22D3EE',
      lineWidth: 3,
    });
    this.emitHudSnapshot();
  }

  private finalizeRun(victory: boolean): void {
    if (this.runReported) return;
    this.runReported = true;

    this.onRunComplete({
      mode: this.config.mode,
      environment: this.getActiveEnvironmentId(),
      shipId: this.config.shipId,
      score: Math.floor(this.score),
      crystals: this.runCrystals,
      survivalTime: this.elapsedTime,
      asteroidsDodged: this.asteroidsDodged,
      enemiesDefeated: this.enemiesDefeated,
      bossesDefeated: this.bossesDefeatedRun,
      victory,
      missionCompleted: this.config.mode === 'mission' && victory,
      bonusCrystals: this.rewardEarned,
    });
  }

  private emitBurst(x: number, y: number, count: number, color: string, maxSpeed: number): void {
    if (!this.config.settings.particlesEnabled) return;
    const cap = this.config.settings.graphicsQuality === 'low' ? 90 : this.config.settings.graphicsQuality === 'medium' ? 200 : 340;
    const adjustedCount = this.config.settings.graphicsQuality === 'low' ? Math.ceil(count * 0.45) : count;

    for (let i = 0; i < adjustedCount; i++) {
      if (this.particles.length >= cap) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * maxSpeed;
      const maxLife = 0.32 + Math.random() * 0.36;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.7 + Math.random() * 2.8,
        life: maxLife,
        maxLife,
        color,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2.4 * dt);
      p.vy *= Math.exp(-2.4 * dt);
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateDebris(dt: number): void {
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rotation += s.rotSpeed * dt;
      s.vx *= Math.exp(-1.2 * dt);
      s.vy *= Math.exp(-1.2 * dt);
      s.life -= dt;
      if (s.life <= 0) this.shards.splice(i, 1);
    }
  }

  private updateShockwaves(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const progress = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = sw.maxRadius * (1 - Math.pow(1 - progress, 2.2));
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  // ==================== RENDERING ====================
  private render(totalTime: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    if (this.shakeIntensity > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    const env = ENVIRONMENT_MAP[this.getActiveEnvironmentId()];
    const warpStreak =
      this.state === 'PLAYING'
        ? Math.max(0, (this.getDifficultyMultiplier() - 1) * 4.5 + (this.powerUps.boost > 0 ? 7 : 0))
        : 0;

    renderEnvironmentBackdrop(
      ctx,
      this.width,
      this.height,
      env,
      this.stars,
      this.nebulas,
      warpStreak,
      this.config.settings.graphicsQuality
    );

    renderTelegraphs(ctx, this.height, this.telegraphs, totalTime);

    for (const c of this.crystals) {
      renderCrystal(ctx, c);
    }

    for (const p of this.powerUpsOnField) {
      renderPowerUpPickup(ctx, p);
    }

    for (const a of this.asteroids) {
      renderAsteroid(ctx, a);
    }

    renderPlayerBullets(ctx, this.playerBullets);
    renderEnemyBullets(ctx, this.enemyBullets);

    for (const e of this.enemies) {
      renderEnemyShip(ctx, e, totalTime);
    }

    if (this.activeBoss) {
      renderBoss(ctx, this.activeBoss, totalTime);
    }

    renderParticles(ctx, this.particles);
    renderShockwaves(ctx, this.shockwaves);

    if (this.ship.alive) {
      renderPlayerShip(ctx, this.ship, this.config.shipId, this.powerUps, totalTime);
    }

    renderDebris(ctx, this.shards);
    renderFloatingTexts(ctx, this.floatingTexts);

    if (this.hitFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.hitFlash * 0.34})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    ctx.restore();
  }

  private clamp(v: number, min: number, max: number): number {
    return v < min ? min : v > max ? max : v;
  }
}
