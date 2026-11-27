import { ACHIEVEMENTS, CHALLENGES, ENVIRONMENT_MAP, MODE_MAP, SHIP_MAP, UPGRADE_MAP } from './catalog';
import {
  CareerStats,
  ControlScheme,
  EnvironmentId,
  GameModeId,
  GameSettings,
  GraphicsQuality,
  LeaderboardEntry,
  SaveData,
  ShipId,
  UpgradeId,
} from './types';

const SAVE_STORAGE_KEY = 'nebulashock_save_v2';
const LEGACY_BEST_SCORE_KEY = 'nebulashock_best_score';
const LEGACY_SOUND_KEY = 'nebulashock_sound_enabled';

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getWeekKey(): string {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000);
  const week = Math.ceil((days + startOfYear.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function createDefaultSaveData(): SaveData {
  let legacyBest = 0;
  let legacySound = true;

  try {
    const rawBest = localStorage.getItem(LEGACY_BEST_SCORE_KEY);
    const parsedBest = rawBest ? parseInt(rawBest, 10) : 0;
    if (Number.isFinite(parsedBest) && parsedBest > 0) {
      legacyBest = parsedBest;
    }
    const rawSound = localStorage.getItem(LEGACY_SOUND_KEY);
    if (rawSound !== null) {
      legacySound = rawSound === 'true';
    }
  } catch {
    // Ignore storage access issues
  }

  return {
    crystalsWallet: 0,
    selectedShip: 'vanguard',
    unlockedShips: ['vanguard'],
    upgrades: {
      thruster: 0,
      shield: 0,
      capacitor: 0,
      magnet: 0,
    },
    selectedMode: 'endless',
    selectedEnvironment: 'deep_space',
    missionStageIndex: 0,
    dailyDateKey: getTodayKey(),
    weeklyDateKey: getWeekKey(),
    challengeProgress: {},
    claimedChallenges: [],
    unlockedAchievements: [],
    claimedAchievements: [],
    stats: {
      bestScore: legacyBest,
      totalCrystalsEarned: 0,
      totalSurvivalSeconds: 0,
      longestSurvivalSeconds: 0,
      totalAsteroidsDodged: 0,
      missionsCompleted: 0,
      bossesDefeated: 0,
      runsCompleted: 0,
    },
    leaderboard: [],
    settings: {
      musicVolume: legacySound ? 0.45 : 0,
      sfxVolume: legacySound ? 0.75 : 0,
      graphicsQuality: 'high',
      screenShake: true,
      particlesEnabled: true,
      controlScheme: 'hybrid',
    },
  };
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeSettings(raw: unknown, fallback: GameSettings): GameSettings {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const graphics: GraphicsQuality =
    obj.graphicsQuality === 'low' || obj.graphicsQuality === 'medium' || obj.graphicsQuality === 'high'
      ? obj.graphicsQuality
      : fallback.graphicsQuality;

  const controls: ControlScheme =
    obj.controlScheme === 'hybrid' || obj.controlScheme === 'touch_drag' || obj.controlScheme === 'keyboard'
      ? obj.controlScheme
      : fallback.controlScheme;

  return {
    musicVolume: clampNum(obj.musicVolume, 0, 1, fallback.musicVolume),
    sfxVolume: clampNum(obj.sfxVolume, 0, 1, fallback.sfxVolume),
    graphicsQuality: graphics,
    screenShake: typeof obj.screenShake === 'boolean' ? obj.screenShake : fallback.screenShake,
    particlesEnabled: typeof obj.particlesEnabled === 'boolean' ? obj.particlesEnabled : fallback.particlesEnabled,
    controlScheme: controls,
  };
}

function sanitizeStats(raw: unknown, fallback: CareerStats): CareerStats {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  return {
    bestScore: Math.floor(clampNum(obj.bestScore, 0, 999999999, fallback.bestScore)),
    totalCrystalsEarned: Math.floor(clampNum(obj.totalCrystalsEarned, 0, 999999999, fallback.totalCrystalsEarned)),
    totalSurvivalSeconds: clampNum(obj.totalSurvivalSeconds, 0, 999999999, fallback.totalSurvivalSeconds),
    longestSurvivalSeconds: clampNum(obj.longestSurvivalSeconds, 0, 999999999, fallback.longestSurvivalSeconds),
    totalAsteroidsDodged: Math.floor(clampNum(obj.totalAsteroidsDodged, 0, 999999999, fallback.totalAsteroidsDodged)),
    missionsCompleted: Math.floor(clampNum(obj.missionsCompleted, 0, 999999, fallback.missionsCompleted)),
    bossesDefeated: Math.floor(clampNum(obj.bossesDefeated, 0, 999999, fallback.bossesDefeated)),
    runsCompleted: Math.floor(clampNum(obj.runsCompleted, 0, 9999999, fallback.runsCompleted)),
  };
}

function sanitizeLeaderboard(raw: unknown): LeaderboardEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: LeaderboardEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const mode = typeof obj.mode === 'string' && obj.mode in MODE_MAP ? (obj.mode as GameModeId) : 'endless';
    const shipId = typeof obj.shipId === 'string' && obj.shipId in SHIP_MAP ? (obj.shipId as ShipId) : 'vanguard';
    const envId =
      typeof obj.environmentId === 'string' && obj.environmentId in ENVIRONMENT_MAP
        ? (obj.environmentId as EnvironmentId)
        : 'deep_space';

    const score = Math.floor(clampNum(obj.score, 0, 999999999, -1));
    if (score < 0) continue;

    valid.push({
      id: typeof obj.id === 'string' ? obj.id : `${Date.now()}-${Math.random()}`,
      mode,
      shipId,
      environmentId: envId,
      score,
      crystals: Math.floor(clampNum(obj.crystals, 0, 999999, 0)),
      survivalTime: clampNum(obj.survivalTime, 0, 999999, 0),
      dateIso: typeof obj.dateIso === 'string' ? obj.dateIso : new Date().toISOString(),
    });
  }
  return valid.sort((a, b) => b.score - a.score).slice(0, 15);
}

export function loadSaveData(): SaveData {
  const defaults = createDefaultSaveData();
  try {
    const rawStr = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!rawStr) {
      return defaults;
    }
    const parsed = JSON.parse(rawStr);
    if (!parsed || typeof parsed !== 'object') {
      return defaults;
    }
    const obj = parsed as Record<string, unknown>;

    const unlockedSet = new Set<ShipId>(['vanguard']);
    if (Array.isArray(obj.unlockedShips)) {
      for (const s of obj.unlockedShips) {
        if (typeof s === 'string' && s in SHIP_MAP) {
          unlockedSet.add(s as ShipId);
        }
      }
    }

    const selectedShip: ShipId =
      typeof obj.selectedShip === 'string' && unlockedSet.has(obj.selectedShip as ShipId)
        ? (obj.selectedShip as ShipId)
        : 'vanguard';

    const upgrades: Record<UpgradeId, number> = { ...defaults.upgrades };
    if (obj.upgrades && typeof obj.upgrades === 'object') {
      const uObj = obj.upgrades as Record<string, unknown>;
      (Object.keys(UPGRADE_MAP) as UpgradeId[]).forEach((key) => {
        upgrades[key] = Math.floor(clampNum(uObj[key], 0, UPGRADE_MAP[key].maxLevel, 0));
      });
    }

    const selectedMode: GameModeId =
      typeof obj.selectedMode === 'string' && obj.selectedMode in MODE_MAP
        ? (obj.selectedMode as GameModeId)
        : defaults.selectedMode;

    const selectedEnvironment: EnvironmentId =
      typeof obj.selectedEnvironment === 'string' && obj.selectedEnvironment in ENVIRONMENT_MAP
        ? (obj.selectedEnvironment as EnvironmentId)
        : defaults.selectedEnvironment;

    const todayKey = getTodayKey();
    const weekKey = getWeekKey();

    const savedDailyKey = typeof obj.dailyDateKey === 'string' ? obj.dailyDateKey : todayKey;
    const savedWeeklyKey = typeof obj.weeklyDateKey === 'string' ? obj.weeklyDateKey : weekKey;

    const rawProgress =
      obj.challengeProgress && typeof obj.challengeProgress === 'object'
        ? (obj.challengeProgress as Record<string, unknown>)
        : {};
    const rawClaimed = Array.isArray(obj.claimedChallenges) ? obj.claimedChallenges : [];

    const challengeProgress: Record<string, number> = {};
    const claimedChallenges: string[] = [];

    for (const ch of CHALLENGES) {
      const expired =
        (ch.cadence === 'daily' && savedDailyKey !== todayKey) ||
        (ch.cadence === 'weekly' && savedWeeklyKey !== weekKey);
      if (!expired) {
        challengeProgress[ch.id] = clampNum(rawProgress[ch.id], 0, 999999999, 0);
        if (rawClaimed.includes(ch.id)) {
          claimedChallenges.push(ch.id);
        }
      } else {
        challengeProgress[ch.id] = 0;
      }
    }

    const validAchIds = new Set(ACHIEVEMENTS.map((a) => a.id));
    const unlockedAchievements = Array.isArray(obj.unlockedAchievements)
      ? obj.unlockedAchievements.filter((id): id is string => typeof id === 'string' && validAchIds.has(id))
      : [];
    const claimedAchievements = Array.isArray(obj.claimedAchievements)
      ? obj.claimedAchievements.filter((id): id is string => typeof id === 'string' && validAchIds.has(id))
      : [];

    const stats = sanitizeStats(obj.stats, defaults.stats);
    stats.bestScore = Math.max(stats.bestScore, defaults.stats.bestScore);

    return {
      crystalsWallet: Math.floor(clampNum(obj.crystalsWallet, 0, 999999999, 0)),
      selectedShip,
      unlockedShips: Array.from(unlockedSet),
      upgrades,
      selectedMode,
      selectedEnvironment,
      missionStageIndex: Math.floor(clampNum(obj.missionStageIndex, 0, 9999, 0)),
      dailyDateKey: todayKey,
      weeklyDateKey: weekKey,
      challengeProgress,
      claimedChallenges,
      unlockedAchievements: Array.from(new Set(unlockedAchievements)),
      claimedAchievements: Array.from(new Set(claimedAchievements)),
      stats,
      leaderboard: sanitizeLeaderboard(obj.leaderboard),
      settings: sanitizeSettings(obj.settings, defaults.settings),
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    localStorage.setItem(LEGACY_BEST_SCORE_KEY, String(Math.floor(data.stats.bestScore)));
    const soundActive = data.settings.musicVolume > 0 || data.settings.sfxVolume > 0;
    localStorage.setItem(LEGACY_SOUND_KEY, String(soundActive));
  } catch {
    // Ignore storage quota or private mode issues
  }
}

export function resetAllSaveData(): SaveData {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY);
    localStorage.removeItem(LEGACY_BEST_SCORE_KEY);
  } catch {
    // Ignore
  }
  const fresh = createDefaultSaveData();
  fresh.stats.bestScore = 0;
  persistSaveData(fresh);
  return fresh;
}

export function getAchievementMetricValue(save: SaveData, metric: string): number {
  switch (metric) {
    case 'runs_completed':
      return save.stats.runsCompleted;
    case 'total_crystals':
      return save.stats.totalCrystalsEarned;
    case 'best_score':
      return save.stats.bestScore;
    case 'longest_survival':
      return save.stats.longestSurvivalSeconds;
    case 'asteroids_dodged':
      return save.stats.totalAsteroidsDodged;
    case 'bosses_defeated':
      return save.stats.bossesDefeated;
    case 'ships_unlocked':
      return save.unlockedShips.length;
    case 'missions_completed':
      return save.stats.missionsCompleted;
    default:
      return 0;
  }
}

export function syncAchievements(save: SaveData): SaveData {
  const unlocked = new Set(save.unlockedAchievements);
  for (const ach of ACHIEVEMENTS) {
    if (getAchievementMetricValue(save, ach.metric) >= ach.target) {
      unlocked.add(ach.id);
    }
  }
  return {
    ...save,
    unlockedAchievements: Array.from(unlocked),
  };
}
