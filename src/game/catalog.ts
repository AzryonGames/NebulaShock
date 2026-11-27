import {
  AchievementDefinition,
  ChallengeDefinition,
  EnvironmentDefinition,
  EnvironmentId,
  GameModeDefinition,
  GameModeId,
  MissionStage,
  PowerUpType,
  ShipDefinition,
  ShipId,
  UpgradeDefinition,
  UpgradeId,
} from './types';

export const SHIPS: ShipDefinition[] = [
  {
    id: 'vanguard',
    code: 'AX-01',
    name: 'Vanguard',
    role: 'Balanced Interceptor',
    cost: 0,
    speedStat: 6,
    shieldStat: 4,
    handlingStat: 7,
    baseSpeed: 460,
    baseShieldCharges: 1,
    magnetBonus: 0,
    cooldownMultiplier: 1.0,
    scoreMultiplier: 1.0,
    accentColor: '#22D3EE',
    description: 'Precision-balanced orbital interceptor with crisp vector thrusters and baseline barrier.',
  },
  {
    id: 'phantom',
    code: 'AX-04',
    name: 'Phantom',
    role: 'Stealth Recon Dart',
    cost: 45,
    speedStat: 9,
    shieldStat: 4,
    handlingStat: 9,
    baseSpeed: 545,
    baseShieldCharges: 1,
    magnetBonus: 32,
    cooldownMultiplier: 0.92,
    scoreMultiplier: 1.08,
    accentColor: '#38BDF8',
    description: 'Ultra-light matte carbon airframe built for high-velocity weaves and extended crystal pull.',
  },
  {
    id: 'aegis',
    code: 'AX-07',
    name: 'Aegis',
    role: 'Armored Bastion',
    cost: 90,
    speedStat: 5,
    shieldStat: 9,
    handlingStat: 5,
    baseSpeed: 425,
    baseShieldCharges: 2,
    magnetBonus: 14,
    cooldownMultiplier: 0.95,
    scoreMultiplier: 1.05,
    accentColor: '#60A5FA',
    description: 'Reinforced twin-hull frigate deploying dual starting Energy Shields against dense impacts.',
  },
  {
    id: 'nova',
    code: 'AX-11',
    name: 'Nova',
    role: 'Pulse Striker',
    cost: 140,
    speedStat: 7,
    shieldStat: 6,
    handlingStat: 8,
    baseSpeed: 500,
    baseShieldCharges: 1,
    magnetBonus: 20,
    cooldownMultiplier: 0.8,
    scoreMultiplier: 1.18,
    accentColor: '#A855F7',
    description: 'Overclocked weaponized craft with rapid tactical cooldowns and boosted crystal yield.',
  },
  {
    id: 'seraph',
    code: 'AX-19',
    name: 'Seraph',
    role: 'Apex Prototype',
    cost: 220,
    speedStat: 10,
    shieldStat: 8,
    handlingStat: 10,
    baseSpeed: 575,
    baseShieldCharges: 2,
    magnetBonus: 45,
    cooldownMultiplier: 0.72,
    scoreMultiplier: 1.25,
    accentColor: '#22D3EE',
    description: 'Flagship deep-void prototype combining twin barriers, apex agility, and high-output coils.',
  },
];

export const SHIP_MAP: Record<ShipId, ShipDefinition> = SHIPS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<ShipId, ShipDefinition>
);

export const UPGRADES: UpgradeDefinition[] = [
  {
    id: 'thruster',
    name: 'Thruster Core',
    description: 'Increases top cruise velocity and lateral dodge responsiveness by 7% per level.',
    maxLevel: 5,
    baseCost: 20,
    costStep: 20,
  },
  {
    id: 'shield',
    name: 'Aegis Matrix',
    description: 'Extends Shield & Phase Invincibility duration; grants +1 starting shield at Lv 3 & Lv 5.',
    maxLevel: 5,
    baseCost: 25,
    costStep: 25,
  },
  {
    id: 'capacitor',
    name: 'Pulse Capacitor',
    description: 'Reduces Laser & Phase cooldowns by 8% and increases Laser Blast bolt damage.',
    maxLevel: 5,
    baseCost: 25,
    costStep: 25,
  },
  {
    id: 'magnet',
    name: 'Tractor Array',
    description: 'Expands passive crystal attraction radius by 22px and boosts crystal bonus score.',
    maxLevel: 5,
    baseCost: 20,
    costStep: 20,
  },
];

export const UPGRADE_MAP: Record<UpgradeId, UpgradeDefinition> = UPGRADES.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<UpgradeId, UpgradeDefinition>
);

export const ENVIRONMENTS: EnvironmentDefinition[] = [
  {
    id: 'deep_space',
    name: 'Deep Space',
    subtitle: 'Pure Void Sector',
    bgTop: '#000000',
    bgBottom: '#050811',
    nebulaPrimary: 'rgba(30, 58, 138, 0.14)',
    nebulaSecondary: 'rgba(8, 145, 178, 0.09)',
    starColors: ['#FFFFFF', '#E4E4E7', '#BAE6FD'],
    obstacleStyle: 'iron',
    hazardDensity: 1.0,
    crystalBonus: 1.0,
  },
  {
    id: 'dark_nebula',
    name: 'Dark Nebula',
    subtitle: 'Ionized Violet Drift',
    bgTop: '#020106',
    bgBottom: '#0B0617',
    nebulaPrimary: 'rgba(126, 34, 206, 0.18)',
    nebulaSecondary: 'rgba(37, 99, 235, 0.12)',
    starColors: ['#F4F4F5', '#DDD6FE', '#93C5FD'],
    obstacleStyle: 'nebula',
    hazardDensity: 1.05,
    crystalBonus: 1.15,
  },
  {
    id: 'frozen_galaxy',
    name: 'Frozen Galaxy',
    subtitle: 'Cryo Shard Expanse',
    bgTop: '#010408',
    bgBottom: '#04111D',
    nebulaPrimary: 'rgba(34, 211, 238, 0.14)',
    nebulaSecondary: 'rgba(148, 163, 184, 0.10)',
    starColors: ['#FFFFFF', '#ECFEFF', '#A5F3FC'],
    obstacleStyle: 'ice',
    hazardDensity: 1.08,
    crystalBonus: 1.15,
  },
  {
    id: 'asteroid_belt',
    name: 'Asteroid Belt',
    subtitle: 'Dense Mineral Ring',
    bgTop: '#030304',
    bgBottom: '#0C0D12',
    nebulaPrimary: 'rgba(113, 113, 122, 0.14)',
    nebulaSecondary: 'rgba(59, 130, 246, 0.08)',
    starColors: ['#FAFAFA', '#D4D4D8', '#A1A1AA'],
    obstacleStyle: 'belt',
    hazardDensity: 1.24,
    crystalBonus: 1.3,
  },
  {
    id: 'galaxy_core',
    name: 'Galaxy Core',
    subtitle: 'High-Energy Singularity',
    bgTop: '#020206',
    bgBottom: '#10081F',
    nebulaPrimary: 'rgba(168, 85, 247, 0.2)',
    nebulaSecondary: 'rgba(34, 211, 238, 0.13)',
    starColors: ['#FFFFFF', '#C4B5FD', '#67E8F9'],
    obstacleStyle: 'core',
    hazardDensity: 1.28,
    crystalBonus: 1.4,
  },
];

export const ENVIRONMENT_MAP: Record<EnvironmentId, EnvironmentDefinition> = ENVIRONMENTS.reduce(
  (acc, e) => {
    acc[e.id] = e;
    return acc;
  },
  {} as Record<EnvironmentId, EnvironmentDefinition>
);

export const GAME_MODES: GameModeDefinition[] = [
  {
    id: 'endless',
    name: 'Endless Survival',
    tagline: 'Infinite Void Run',
    objectiveSummary: 'Survive escalating waves, enemy patrols, and periodic bosses for maximum score.',
  },
  {
    id: 'mission',
    name: 'Mission Mode',
    tagline: 'Staged Sector Sorties',
    objectiveSummary: 'Complete progressive sector contracts across all 5 galaxies to earn Crystal bounties.',
  },
  {
    id: 'time_attack',
    name: 'Time Attack',
    tagline: '90-Second Hyper Sprint',
    objectiveSummary: 'High-density crystal surge under a 90s clock. Clear the timer to secure a victory bonus.',
  },
  {
    id: 'boss',
    name: 'Boss Battle',
    tagline: 'Capital Dreadnought Hunt',
    objectiveSummary: 'Engage armored cosmic warships directly with auto-pulse cannons and tactical overdrive.',
  },
];

export const MODE_MAP: Record<GameModeId, GameModeDefinition> = GAME_MODES.reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<GameModeId, GameModeDefinition>
);

export const MISSION_STAGES: MissionStage[] = [
  {
    stage: 1,
    title: 'Orbital Harvest',
    description: 'Collect 10 energy crystals in Deep Space.',
    environment: 'deep_space',
    type: 'crystals',
    target: 10,
    rewardCrystals: 25,
  },
  {
    stage: 2,
    title: 'Nebula Drift',
    description: 'Dodge 30 asteroids in the Dark Nebula.',
    environment: 'dark_nebula',
    type: 'dodge',
    target: 30,
    rewardCrystals: 35,
  },
  {
    stage: 3,
    title: 'Cryo Endurance',
    description: 'Survive 60 seconds in the Frozen Galaxy.',
    environment: 'frozen_galaxy',
    type: 'survive',
    target: 60,
    rewardCrystals: 45,
  },
  {
    stage: 4,
    title: 'Belt Interceptor',
    description: 'Destroy 6 enemy craft in the Asteroid Belt.',
    environment: 'asteroid_belt',
    type: 'enemies',
    target: 6,
    rewardCrystals: 60,
  },
  {
    stage: 5,
    title: 'Core Singularity',
    description: 'Defeat the Galaxy Core Dreadnought.',
    environment: 'galaxy_core',
    type: 'boss',
    target: 1,
    rewardCrystals: 100,
  },
];

export const CHALLENGES: ChallengeDefinition[] = [
  {
    id: 'daily_crystals_20',
    cadence: 'daily',
    title: 'Crystal Sweep',
    description: 'Collect 20 energy crystals across runs today.',
    metric: 'crystals',
    target: 20,
    rewardCrystals: 35,
  },
  {
    id: 'daily_dodge_50',
    cadence: 'daily',
    title: 'Evasive Vector',
    description: 'Dodge 50 asteroids today.',
    metric: 'asteroids_dodged',
    target: 50,
    rewardCrystals: 40,
  },
  {
    id: 'daily_survive_180',
    cadence: 'daily',
    title: 'Deep Orbit',
    description: 'Survive 3 minutes (180s) total today.',
    metric: 'survival_seconds',
    target: 180,
    rewardCrystals: 50,
  },
  {
    id: 'weekly_boss_1',
    cadence: 'weekly',
    title: 'Dreadnought Hunter',
    description: 'Defeat 1 cosmic Boss this week.',
    metric: 'bosses_defeated',
    target: 1,
    rewardCrystals: 90,
  },
  {
    id: 'weekly_score_8000',
    cadence: 'weekly',
    title: 'Apex Trajectory',
    description: 'Reach 8,000 score in a single run.',
    metric: 'best_score',
    target: 8000,
    rewardCrystals: 120,
  },
  {
    id: 'weekly_crystals_100',
    cadence: 'weekly',
    title: 'Stellar Refinery',
    description: 'Collect 100 energy crystals this week.',
    metric: 'crystals',
    target: 100,
    rewardCrystals: 130,
  },
];

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'ach_first_flight',
    title: 'First Launch',
    description: 'Complete your first sortie in NEBULASHOCK.',
    metric: 'runs_completed',
    target: 1,
    rewardCrystals: 15,
  },
  {
    id: 'ach_crystal_50',
    title: 'Prism Gatherer',
    description: 'Collect 50 total energy crystals.',
    metric: 'total_crystals',
    target: 50,
    rewardCrystals: 30,
  },
  {
    id: 'ach_dodge_150',
    title: 'Ghost Pilot',
    description: 'Dodge 150 asteroids across all flights.',
    metric: 'asteroids_dodged',
    target: 150,
    rewardCrystals: 40,
  },
  {
    id: 'ach_survive_180',
    title: 'Three-Minute Horizon',
    description: 'Survive 180 seconds in a single run.',
    metric: 'longest_survival',
    target: 180,
    rewardCrystals: 60,
  },
  {
    id: 'ach_score_10k',
    title: 'Ten Thousand Lightyears',
    description: 'Reach a score of 10,000 in a single run.',
    metric: 'best_score',
    target: 10000,
    rewardCrystals: 75,
  },
  {
    id: 'ach_boss_slayer',
    title: 'Capital Breaker',
    description: 'Defeat 3 cosmic Boss warships.',
    metric: 'bosses_defeated',
    target: 3,
    rewardCrystals: 90,
  },
  {
    id: 'ach_fleet_3',
    title: 'Hangar Expansion',
    description: 'Unlock 3 different spaceships.',
    metric: 'ships_unlocked',
    target: 3,
    rewardCrystals: 70,
  },
  {
    id: 'ach_missions_5',
    title: 'Sector Marshal',
    description: 'Complete 5 Mission Mode stages.',
    metric: 'missions_completed',
    target: 5,
    rewardCrystals: 110,
  },
];

export const POWERUP_INFO: Record<
  PowerUpType,
  { label: string; shortLabel: string; color: string; duration: number }
> = {
  shield: { label: 'Energy Shield', shortLabel: 'SHD', color: '#22D3EE', duration: 0 },
  boost: { label: 'Speed Boost', shortLabel: 'BST', color: '#3B82F6', duration: 6.5 },
  laser: { label: 'Laser Blast', shortLabel: 'LSR', color: '#A855F7', duration: 8.5 },
  magnet: { label: 'Crystal Magnet', shortLabel: 'MAG', color: '#38BDF8', duration: 9.0 },
  invincibility: { label: 'Phase Invincibility', shortLabel: 'PHS', color: '#F4F4F5', duration: 5.5 },
};
