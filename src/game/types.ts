export type GameState = 'MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

export type GameModeId = 'endless' | 'mission' | 'time_attack' | 'boss';

export type EnvironmentId =
  | 'deep_space'
  | 'dark_nebula'
  | 'frozen_galaxy'
  | 'asteroid_belt'
  | 'galaxy_core';

export type ShipId = 'vanguard' | 'phantom' | 'aegis' | 'nova' | 'seraph';

export type UpgradeId = 'thruster' | 'shield' | 'capacitor' | 'magnet';

export type PowerUpType = 'shield' | 'boost' | 'laser' | 'magnet' | 'invincibility';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type ControlScheme = 'hybrid' | 'touch_drag' | 'keyboard';

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  graphicsQuality: GraphicsQuality;
  screenShake: boolean;
  particlesEnabled: boolean;
  controlScheme: ControlScheme;
}

export interface ShipDefinition {
  id: ShipId;
  code: string;
  name: string;
  role: string;
  cost: number;
  speedStat: number; // 1..10 display
  shieldStat: number; // 1..10 display (and base max shield)
  handlingStat: number; // 1..10 display
  baseSpeed: number;
  baseShieldCharges: number;
  magnetBonus: number;
  cooldownMultiplier: number;
  scoreMultiplier: number;
  accentColor: string;
  description: string;
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface EnvironmentDefinition {
  id: EnvironmentId;
  name: string;
  subtitle: string;
  bgTop: string;
  bgBottom: string;
  nebulaPrimary: string;
  nebulaSecondary: string;
  starColors: string[];
  obstacleStyle: 'iron' | 'nebula' | 'ice' | 'belt' | 'core';
  hazardDensity: number;
  crystalBonus: number;
}

export interface GameModeDefinition {
  id: GameModeId;
  name: string;
  tagline: string;
  objectiveSummary: string;
}

export interface MissionStage {
  stage: number;
  title: string;
  description: string;
  environment: EnvironmentId;
  type: 'crystals' | 'survive' | 'dodge' | 'enemies' | 'boss';
  target: number;
  rewardCrystals: number;
}

export interface ChallengeDefinition {
  id: string;
  cadence: 'daily' | 'weekly';
  title: string;
  description: string;
  metric: 'crystals' | 'survival_seconds' | 'asteroids_dodged' | 'bosses_defeated' | 'best_score';
  target: number;
  rewardCrystals: number;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  metric:
    | 'runs_completed'
    | 'total_crystals'
    | 'best_score'
    | 'longest_survival'
    | 'asteroids_dodged'
    | 'bosses_defeated'
    | 'ships_unlocked'
    | 'missions_completed';
  target: number;
  rewardCrystals: number;
}

export interface LeaderboardEntry {
  id: string;
  mode: GameModeId;
  shipId: ShipId;
  environmentId: EnvironmentId;
  score: number;
  crystals: number;
  survivalTime: number;
  dateIso: string;
}

export interface CareerStats {
  bestScore: number;
  totalCrystalsEarned: number;
  totalSurvivalSeconds: number;
  longestSurvivalSeconds: number;
  totalAsteroidsDodged: number;
  missionsCompleted: number;
  bossesDefeated: number;
  runsCompleted: number;
}

export interface SaveData {
  crystalsWallet: number;
  selectedShip: ShipId;
  unlockedShips: ShipId[];
  upgrades: Record<UpgradeId, number>;
  selectedMode: GameModeId;
  selectedEnvironment: EnvironmentId;
  missionStageIndex: number;
  dailyDateKey: string;
  weeklyDateKey: string;
  challengeProgress: Record<string, number>;
  claimedChallenges: string[];
  unlockedAchievements: string[];
  claimedAchievements: string[];
  stats: CareerStats;
  leaderboard: LeaderboardEntry[];
  settings: GameSettings;
}

export interface ActivePowerUpTimers {
  shieldCharges: number;
  maxShieldCharges: number;
  boost: number;
  laser: number;
  magnet: number;
  invincibility: number;
}

export interface AbilityCooldowns {
  laserPulseReadyIn: number;
  laserPulseMax: number;
  phaseShiftReadyIn: number;
  phaseShiftMax: number;
}

export interface HudSnapshot {
  state: GameState;
  mode: GameModeId;
  environment: EnvironmentId;
  shipId: ShipId;
  score: number;
  bestScore: number;
  runCrystals: number;
  walletCrystals: number;
  survivalTime: number;
  timeRemaining: number | null;
  asteroidsDodged: number;
  enemiesDefeated: number;
  bossesDefeatedRun: number;
  isNewBest: boolean;
  speedTier: number;
  missionStage: MissionStage | null;
  missionProgress: number;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    phase: number;
  } | null;
  powerUps: ActivePowerUpTimers;
  cooldowns: AbilityCooldowns;
  endReason: string;
  victory: boolean;
  rewardEarned: number;
}

// Canvas simulation entity types
export interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  layer: 0 | 1 | 2;
  hue: string;
}

export interface NebulaCloud {
  x: number;
  y: number;
  radius: number;
  speed: number;
  colorInner: string;
  colorMid: string;
}

export interface AsteroidVertex {
  angle: number;
  radiusScale: number;
}

export interface AsteroidCrater {
  x: number;
  y: number;
  r: number;
}

export interface Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  rotation: number;
  rotSpeed: number;
  vertices: AsteroidVertex[];
  craters: AsteroidCrater[];
  isMeteor: boolean;
  style: 'iron' | 'nebula' | 'ice' | 'belt' | 'core';
  veinColor: string;
  grazed: boolean;
  hitFlash: number;
}

export interface MeteorTelegraph {
  x: number;
  vx: number;
  vy: number;
  radius: number;
  timer: number;
  duration: number;
}

export interface Crystal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  rotSpeed: number;
  pulsePhase: number;
  isRare: boolean;
  value: number;
}

export interface PowerUpPickup {
  x: number;
  y: number;
  vy: number;
  radius: number;
  type: PowerUpType;
  pulsePhase: number;
}

export interface PlayerBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  length: number;
}

export interface EnemyBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
}

export interface EnemyShip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  kind: 'scout' | 'interceptor';
  fireTimer: number;
  hoverTimer: number;
  hitFlash: number;
  phase: number;
}

export interface BossEntity {
  name: string;
  tier: number;
  x: number;
  y: number;
  targetY: number;
  vx: number;
  radius: number;
  hp: number;
  maxHp: number;
  phase: number;
  attackTimer: number;
  patternIndex: number;
  sweepAngle: number;
  hitFlash: number;
  entering: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface DebrisShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotSpeed: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShipState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hitRadius: number;
  roll: number;
  thrustPulse: number;
  collectFlash: number;
  damageGraceTimer: number;
  alive: boolean;
}
