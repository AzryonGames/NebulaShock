import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Compass,
  Crosshair,
  Home,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Settings,
  Shield,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { CrystalGlyph, MenuModalId, MenuModals } from './components/MenuModals';
import { SpaceAudioEngine } from './game/audio';
import {
  ACHIEVEMENTS,
  CHALLENGES,
  ENVIRONMENT_MAP,
  MISSION_STAGES,
  MODE_MAP,
  SHIP_MAP,
  UPGRADE_MAP,
} from './game/catalog';
import { NebulaShockGameEngine, RunResultSummary } from './game/engine';
import {
  getAchievementMetricValue,
  loadSaveData,
  persistSaveData,
  resetAllSaveData,
  syncAchievements,
} from './game/storage';
import {
  EnvironmentId,
  GameModeId,
  GameSettings,
  HudSnapshot,
  SaveData,
  ShipId,
  UpgradeId,
} from './game/types';

function NebulaShockTitleLockup() {
  return (
    <div className="flex flex-col items-center text-center select-none">
      <svg
        viewBox="0 0 560 96"
        className="w-full max-w-[400px] sm:max-w-[480px] h-auto"
        role="img"
        aria-label="NEBULASHOCK"
      >
        <defs>
          <linearGradient id="nebulaTitleGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#E4E4E7" />
            <stop offset="100%" stopColor="#A1A1AA" />
          </linearGradient>
          <linearGradient id="shockCyanGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="60%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>

        <path
          d="M250 10L280 4L310 10"
          fill="none"
          stroke="#22D3EE"
          strokeOpacity="0.8"
          strokeWidth="2"
          strokeLinecap="round"
        />

        <text
          x="174"
          y="68"
          textAnchor="middle"
          fill="url(#nebulaTitleGradient)"
          fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
          fontWeight="800"
          fontSize="58"
          letterSpacing="4"
        >
          NEBULA
        </text>
        <text
          x="420"
          y="68"
          textAnchor="middle"
          fill="url(#shockCyanGradient)"
          fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
          fontWeight="800"
          fontSize="52"
          letterSpacing="4"
        >
          SHOCK
        </text>
      </svg>

      <p className="mt-1.5 font-display text-xs sm:text-sm font-semibold tracking-[0.44em] text-zinc-400 uppercase">
        Cosmic Survivor
      </p>
    </div>
  );
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<NebulaShockGameEngine | null>(null);
  const audioRef = useRef<SpaceAudioEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [activeModal, setActiveModal] = useState<MenuModalId>(null);
  const modalOpenRef = useRef<boolean>(false);

  useEffect(() => {
    modalOpenRef.current = activeModal !== null;
  }, [activeModal]);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    state: 'MENU',
    mode: save.selectedMode,
    environment: save.selectedEnvironment,
    shipId: save.selectedShip,
    score: 0,
    bestScore: save.stats.bestScore,
    runCrystals: 0,
    walletCrystals: save.crystalsWallet,
    survivalTime: 0,
    timeRemaining: null,
    asteroidsDodged: 0,
    enemiesDefeated: 0,
    bossesDefeatedRun: 0,
    isNewBest: false,
    speedTier: 1.0,
    missionStage: null,
    missionProgress: 0,
    boss: null,
    powerUps: {
      shieldCharges: SHIP_MAP[save.selectedShip].baseShieldCharges,
      maxShieldCharges: 3,
      boost: 0,
      laser: 0,
      magnet: 0,
      invincibility: 0,
    },
    cooldowns: {
      laserPulseReadyIn: 0,
      laserPulseMax: 11,
      phaseShiftReadyIn: 0,
      phaseShiftMax: 16,
    },
    endReason: '',
    victory: false,
    rewardEarned: 0,
  }));

  const handleRunComplete = useCallback((summary: RunResultSummary) => {
    setSave((prev) => {
      const earnedWallet = summary.crystals + summary.bonusCrystals;
      const nextBest = Math.max(prev.stats.bestScore, summary.score);

      // Update challenge progress
      const nextProgress = { ...prev.challengeProgress };
      for (const ch of CHALLENGES) {
        const cur = nextProgress[ch.id] ?? 0;
        if (ch.metric === 'crystals') {
          nextProgress[ch.id] = cur + summary.crystals;
        } else if (ch.metric === 'asteroids_dodged') {
          nextProgress[ch.id] = cur + summary.asteroidsDodged;
        } else if (ch.metric === 'survival_seconds') {
          nextProgress[ch.id] = cur + Math.floor(summary.survivalTime);
        } else if (ch.metric === 'bosses_defeated') {
          nextProgress[ch.id] = cur + summary.bossesDefeated;
        } else if (ch.metric === 'best_score') {
          nextProgress[ch.id] = Math.max(cur, summary.score);
        }
      }

      const newEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        mode: summary.mode,
        shipId: summary.shipId,
        environmentId: summary.environment,
        score: summary.score,
        crystals: summary.crystals,
        survivalTime: summary.survivalTime,
        dateIso: new Date().toISOString(),
      };

      const nextLeaderboard = [...prev.leaderboard, newEntry]
        .sort((a, b) => b.score - a.score)
        .slice(0, 15);

      const updated: SaveData = syncAchievements({
        ...prev,
        crystalsWallet: prev.crystalsWallet + earnedWallet,
        missionStageIndex: summary.missionCompleted ? prev.missionStageIndex + 1 : prev.missionStageIndex,
        challengeProgress: nextProgress,
        stats: {
          bestScore: nextBest,
          totalCrystalsEarned: prev.stats.totalCrystalsEarned + earnedWallet,
          totalSurvivalSeconds: prev.stats.totalSurvivalSeconds + summary.survivalTime,
          longestSurvivalSeconds: Math.max(prev.stats.longestSurvivalSeconds, summary.survivalTime),
          totalAsteroidsDodged: prev.stats.totalAsteroidsDodged + summary.asteroidsDodged,
          missionsCompleted: prev.stats.missionsCompleted + (summary.missionCompleted ? 1 : 0),
          bossesDefeated: prev.stats.bossesDefeated + summary.bossesDefeated,
          runsCompleted: prev.stats.runsCompleted + 1,
        },
        leaderboard: nextLeaderboard,
      });

      persistSaveData(updated);
      return updated;
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initial = loadSaveData();
    const audio = new SpaceAudioEngine(initial.settings.musicVolume, initial.settings.sfxVolume);
    audioRef.current = audio;

    const engine = new NebulaShockGameEngine(
      canvas,
      audio,
      {
        mode: initial.selectedMode,
        environment: initial.selectedEnvironment,
        shipId: initial.selectedShip,
        upgrades: initial.upgrades,
        missionStageIndex: initial.missionStageIndex,
        bestScore: initial.stats.bestScore,
        walletCrystals: initial.crystalsWallet,
        settings: initial.settings,
      },
      (snapshot) => {
        setHud(snapshot);
      },
      handleRunComplete
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, [handleRunComplete]);

  // Sync save config changes into engine & audio
  useEffect(() => {
    engineRef.current?.updateConfig({
      mode: save.selectedMode,
      environment: save.selectedEnvironment,
      shipId: save.selectedShip,
      upgrades: save.upgrades,
      missionStageIndex: save.missionStageIndex,
      bestScore: save.stats.bestScore,
      walletCrystals: save.crystalsWallet,
      settings: save.settings,
    });
    audioRef.current?.setVolumes(save.settings.musicVolume, save.settings.sfxVolume);
  }, [save]);

  // Enter/Space shortcut to start or restart when no modal is open
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
      if (modalOpenRef.current) {
        if (e.code === 'Escape') {
          setActiveModal(null);
        }
        return;
      }

      if (e.code === 'Enter' || e.code === 'Space') {
        if (hud.state === 'MENU' || hud.state === 'GAME_OVER' || hud.state === 'VICTORY') {
          e.preventDefault();
          engineRef.current?.startNewGame();
        }
      }
    };

    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [hud.state]);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = syncAchievements(updater(prev));
      persistSaveData(next);
      return next;
    });
  }, []);

  const soundOn = save.settings.musicVolume > 0 || save.settings.sfxVolume > 0;

  const handleQuickSoundToggle = () => {
    audioRef.current?.unlock();
    const nextOn = !soundOn;
    updateSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        musicVolume: nextOn ? 0.45 : 0,
        sfxVolume: nextOn ? 0.75 : 0,
      },
    }));
    if (nextOn) {
      audioRef.current?.setVolumes(0.45, 0.75);
      audioRef.current?.playUiClick();
      if (hud.state === 'PLAYING') {
        audioRef.current?.startMusic();
        audioRef.current?.setMusicDucked(false);
      }
    }
  };

  const handlePlay = () => {
    setActiveModal(null);
    engineRef.current?.startNewGame();
  };

  const handlePause = () => {
    audioRef.current?.playUiClick();
    engineRef.current?.pauseGame();
  };

  const handleResume = () => {
    audioRef.current?.playUiClick();
    engineRef.current?.resumeGame();
  };

  const handleMainMenu = () => {
    audioRef.current?.playUiClick();
    engineRef.current?.returnToMenu();
  };

  const handleSelectMode = (mode: GameModeId) => {
    updateSave((prev) => ({ ...prev, selectedMode: mode }));
  };

  const handleSelectEnvironment = (env: EnvironmentId) => {
    updateSave((prev) => ({ ...prev, selectedEnvironment: env }));
  };

  const handleSelectShip = (shipId: ShipId) => {
    updateSave((prev) =>
      prev.unlockedShips.includes(shipId) ? { ...prev, selectedShip: shipId } : prev
    );
  };

  const handleUnlockShip = (shipId: ShipId) => {
    const def = SHIP_MAP[shipId];
    updateSave((prev) => {
      if (prev.unlockedShips.includes(shipId) || prev.crystalsWallet < def.cost) return prev;
      return {
        ...prev,
        crystalsWallet: prev.crystalsWallet - def.cost,
        unlockedShips: [...prev.unlockedShips, shipId],
        selectedShip: shipId,
      };
    });
  };

  const handlePurchaseUpgrade = (upgradeId: UpgradeId) => {
    const def = UPGRADE_MAP[upgradeId];
    updateSave((prev) => {
      const curLv = prev.upgrades[upgradeId] ?? 0;
      if (curLv >= def.maxLevel) return prev;
      const cost = def.baseCost + curLv * def.costStep;
      if (prev.crystalsWallet < cost) return prev;
      return {
        ...prev,
        crystalsWallet: prev.crystalsWallet - cost,
        upgrades: {
          ...prev.upgrades,
          [upgradeId]: curLv + 1,
        },
      };
    });
  };

  const handleClaimChallenge = (challengeId: string) => {
    const ch = CHALLENGES.find((c) => c.id === challengeId);
    if (!ch) return;
    updateSave((prev) => {
      const progress = prev.challengeProgress[challengeId] ?? 0;
      if (progress < ch.target || prev.claimedChallenges.includes(challengeId)) return prev;
      return {
        ...prev,
        crystalsWallet: prev.crystalsWallet + ch.rewardCrystals,
        claimedChallenges: [...prev.claimedChallenges, challengeId],
        stats: {
          ...prev.stats,
          totalCrystalsEarned: prev.stats.totalCrystalsEarned + ch.rewardCrystals,
        },
      };
    });
  };

  const handleClaimAchievement = (achievementId: string) => {
    const ach = ACHIEVEMENTS.find((a) => a.id === achievementId);
    if (!ach) return;
    updateSave((prev) => {
      const val = getAchievementMetricValue(prev, ach.metric);
      if (val < ach.target || prev.claimedAchievements.includes(achievementId)) return prev;
      return {
        ...prev,
        crystalsWallet: prev.crystalsWallet + ach.rewardCrystals,
        claimedAchievements: [...prev.claimedAchievements, achievementId],
        stats: {
          ...prev.stats,
          totalCrystalsEarned: prev.stats.totalCrystalsEarned + ach.rewardCrystals,
        },
      };
    });
  };

  const handleUpdateSettings = (next: Partial<GameSettings>) => {
    updateSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...next,
      },
    }));
  };

  const handleResetSave = () => {
    const fresh = resetAllSaveData();
    setSave(fresh);
  };

  const claimableChallengesCount = useMemo(
    () =>
      CHALLENGES.filter(
        (c) => (save.challengeProgress[c.id] ?? 0) >= c.target && !save.claimedChallenges.includes(c.id)
      ).length,
    [save.challengeProgress, save.claimedChallenges]
  );

  const claimableAchievementsCount = useMemo(
    () =>
      ACHIEVEMENTS.filter(
        (a) =>
          getAchievementMetricValue(save, a.metric) >= a.target &&
          !save.claimedAchievements.includes(a.id)
      ).length,
    [save]
  );

  const activeModeDef = MODE_MAP[save.selectedMode];
  const activeShipDef = SHIP_MAP[save.selectedShip];
  const activeEnvDef =
    save.selectedMode === 'mission'
      ? ENVIRONMENT_MAP[MISSION_STAGES[save.missionStageIndex % MISSION_STAGES.length].environment]
      : ENVIRONMENT_MAP[save.selectedEnvironment];

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-black select-none">
      {/* Isolated Full-Viewport Canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none"
        aria-label="NEBULASHOCK space arcade playfield"
      />

      {/* IN-GAME HUD */}
      {(hud.state === 'PLAYING' || hud.state === 'PAUSED') && (
        <>
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-3 px-3 pt-3 sm:px-6 sm:pt-4">
            {/* Left Primary Telemetry */}
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl bg-black/80 border border-white/15 px-3.5 py-2 sm:px-4 sm:py-2.5">
                <div className="flex flex-col">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">Score</span>
                  <span className="font-mono-num text-base sm:text-xl font-bold leading-tight text-white">
                    {hud.score.toLocaleString()}
                  </span>
                </div>

                <div className="h-6 w-px bg-white/12" aria-hidden="true" />

                <div className="flex items-center gap-1.5">
                  <CrystalGlyph className="w-4 h-4 shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">Crystals</span>
                    <span className="font-mono-num text-sm sm:text-base font-semibold leading-tight text-cyan-300">
                      {hud.runCrystals}
                    </span>
                  </div>
                </div>

                <div className="h-6 w-px bg-white/12" aria-hidden="true" />

                {/* Energy Shield Pips */}
                <div className="flex flex-col">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">Shield</span>
                  <div className="flex items-center gap-1 mt-1">
                    {Array.from({ length: hud.powerUps.maxShieldCharges }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-3.5 h-2 rounded-xs transition-colors ${
                          idx < hud.powerUps.shieldCharges ? 'bg-cyan-400' : 'bg-zinc-800'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Mode Timer / Mission Objective */}
                {hud.timeRemaining !== null && (
                  <>
                    <div className="h-6 w-px bg-white/12" aria-hidden="true" />
                    <div className="flex flex-col">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">Time</span>
                      <span className="font-mono-num text-base sm:text-lg font-bold leading-tight text-white">
                        {formatClock(hud.timeRemaining)}
                      </span>
                    </div>
                  </>
                )}

                {hud.missionStage && (
                  <>
                    <div className="h-6 w-px bg-white/12" aria-hidden="true" />
                    <div className="flex flex-col">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                        {hud.missionStage.title}
                      </span>
                      <span className="font-mono-num text-sm font-bold leading-tight text-cyan-300">
                        {Math.min(hud.missionProgress, hud.missionStage.target)} / {hud.missionStage.target}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Center Boss Health Bar */}
            {hud.boss && (
              <div className="hidden md:flex flex-col items-center w-full max-w-xs mx-auto rounded-xl bg-black/85 border border-purple-400/35 px-4 py-2">
                <div className="w-full flex items-center justify-between text-[11px] font-semibold tracking-wider text-zinc-200">
                  <span>{hud.boss.name}</span>
                  <span className="font-mono-num text-purple-300">
                    {hud.boss.hp} / {hud.boss.maxHp}
                  </span>
                </div>
                <div className="mt-1.5 w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all duration-100"
                    style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Right Controls */}
            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleQuickSoundToggle}
                aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
                className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-black/85 border border-white/15 text-zinc-200 hover:text-cyan-300 hover:border-cyan-400/50 transition-colors cursor-pointer"
              >
                {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-zinc-500" />}
              </button>

              <button
                type="button"
                onClick={hud.state === 'PAUSED' ? handleResume : handlePause}
                aria-label={hud.state === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="flex items-center justify-center gap-2 min-w-[44px] min-h-[44px] px-3.5 rounded-xl bg-black/85 border border-white/15 text-white hover:text-cyan-300 hover:border-cyan-400/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {hud.state === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider">
                  {hud.state === 'PAUSED' ? 'Resume' : 'Pause'}
                </span>
              </button>
            </div>
          </header>

          {/* Mobile Boss Health Bar */}
          {hud.boss && (
            <div className="pointer-events-none md:hidden fixed inset-x-4 top-[74px] z-20 flex flex-col rounded-xl bg-black/85 border border-purple-400/35 px-3.5 py-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-200">
                <span>{hud.boss.name}</span>
                <span className="font-mono-num text-purple-300">
                  {Math.ceil((hud.boss.hp / hud.boss.maxHp) * 100)}%
                </span>
              </div>
              <div className="mt-1 w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-purple-500"
                  style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Bottom Perimeter: Active Power-Up Timers + Tactical Cooldown Triggers */}
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 px-3 pb-3 sm:px-6 sm:pb-4">
            {/* Active Power-Up Durations */}
            <div className="flex flex-wrap items-center gap-2">
              {hud.powerUps.boost > 0 && (
                <div className="px-3 py-1.5 rounded-lg bg-black/80 border border-blue-400/45 text-xs font-mono-num text-blue-300">
                  BOOST {hud.powerUps.boost.toFixed(1)}s
                </div>
              )}
              {hud.powerUps.laser > 0 && (
                <div className="px-3 py-1.5 rounded-lg bg-black/80 border border-purple-400/45 text-xs font-mono-num text-purple-300">
                  LASER {hud.powerUps.laser.toFixed(1)}s
                </div>
              )}
              {hud.powerUps.magnet > 0 && (
                <div className="px-3 py-1.5 rounded-lg bg-black/80 border border-cyan-400/45 text-xs font-mono-num text-cyan-300">
                  MAGNET {hud.powerUps.magnet.toFixed(1)}s
                </div>
              )}
              {hud.powerUps.invincibility > 0 && (
                <div className="px-3 py-1.5 rounded-lg bg-black/80 border border-white/50 text-xs font-mono-num text-white">
                  PHASE {hud.powerUps.invincibility.toFixed(1)}s
                </div>
              )}
            </div>

            {/* Tactical Ability Buttons (Tap or Space / E) */}
            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={hud.cooldowns.laserPulseReadyIn > 0}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.triggerLaserBlastAbility();
                }}
                aria-label="Activate Laser Blast"
                className={`flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  hud.cooldowns.laserPulseReadyIn <= 0
                    ? 'bg-black/85 border-purple-400/60 text-white hover:border-purple-300'
                    : 'bg-black/75 border-white/10 text-zinc-500 cursor-not-allowed'
                }`}
              >
                <Crosshair className="w-4 h-4 text-purple-400" />
                <span className="font-mono-num">
                  {hud.cooldowns.laserPulseReadyIn <= 0
                    ? 'Laser [Space]'
                    : `${hud.cooldowns.laserPulseReadyIn.toFixed(1)}s`}
                </span>
              </button>

              <button
                type="button"
                disabled={hud.cooldowns.phaseShiftReadyIn > 0}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.triggerPhaseAbility();
                }}
                aria-label="Activate Phase Shift"
                className={`flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  hud.cooldowns.phaseShiftReadyIn <= 0
                    ? 'bg-black/85 border-cyan-400/60 text-white hover:border-cyan-300'
                    : 'bg-black/75 border-white/10 text-zinc-500 cursor-not-allowed'
                }`}
              >
                <Zap className="w-4 h-4 text-cyan-400" />
                <span className="font-mono-num">
                  {hud.cooldowns.phaseShiftReadyIn <= 0
                    ? 'Phase [E]'
                    : `${hud.cooldowns.phaseShiftReadyIn.toFixed(1)}s`}
                </span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* SCREEN 1: MAIN MENU */}
      {hud.state === 'MENU' && (
        <section
          aria-label="Main Menu"
          className="fixed inset-0 z-30 flex flex-col items-center justify-between px-4 py-5 sm:px-6 sm:py-8 pointer-events-none"
        >
          {/* Top Minimalist Bar */}
          <div className="w-full max-w-5xl flex items-center justify-between gap-3 pointer-events-auto">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-zinc-400">
              <span className="inline-flex items-center gap-1.5 text-white font-mono-num font-semibold">
                <CrystalGlyph className="w-4 h-4" />
                {save.crystalsWallet.toLocaleString()}
              </span>
              <span className="text-zinc-700">·</span>
              <span>
                Best{' '}
                <span className="font-mono-num text-zinc-200 font-semibold">
                  {save.stats.bestScore.toLocaleString()}
                </span>
              </span>
              <span className="hidden sm:inline text-zinc-700">·</span>
              <span className="hidden sm:inline text-zinc-300">
                {activeShipDef.code} {activeShipDef.name}
              </span>
            </div>

            <button
              type="button"
              onClick={handleQuickSoundToggle}
              aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
              className="flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-black/80 border border-white/15 text-xs font-semibold text-zinc-200 hover:border-cyan-400/50 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-cyan-400" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
              <span className="hidden sm:inline">{soundOn ? 'Audio On' : 'Audio Off'}</span>
            </button>
          </div>

          {/* Center Title + Primary Play + Clean Navigation Grid */}
          <div className="flex flex-col items-center w-full max-w-2xl -mt-6 sm:-mt-8 pointer-events-auto">
            <NebulaShockTitleLockup />

            <p className="mt-3 text-xs sm:text-sm text-zinc-400 font-medium text-center">
              {activeModeDef.name} <span className="mx-1.5 text-zinc-600">·</span> {activeEnvDef.name}
            </p>

            {/* Primary CTA Row: PLAY + GAME MODES */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 w-full">
              <button
                type="button"
                onClick={handlePlay}
                className="inline-flex items-center justify-center gap-2.5 min-h-[50px] min-w-[185px] px-8 rounded-xl bg-white text-black font-display text-base font-extrabold tracking-widest hover:bg-cyan-300 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shadow-[0_0_24px_rgba(34,211,238,0.22)]"
              >
                <Play className="w-4 h-4 fill-black" />
                <span>PLAY</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioRef.current?.playUiClick();
                  setActiveModal('modes');
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[50px] px-5 rounded-xl bg-black/85 border border-white/20 text-white font-display text-xs sm:text-sm font-bold tracking-wider uppercase hover:border-cyan-400/70 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-4 h-4 text-cyan-400" />
                <span>GAME MODES</span>
              </button>
            </div>

            {/* Clean 6-item Menu Navigation Dock */}
            <nav
              aria-label="Main menu sections"
              className="mt-5 grid grid-cols-3 sm:grid-cols-6 gap-2 w-full"
            >
              {[
                { id: 'hangar' as const, label: 'Hangar', icon: Rocket, badge: 0 },
                { id: 'upgrades' as const, label: 'Upgrades', icon: Wrench, badge: 0 },
                { id: 'missions' as const, label: 'Missions', icon: Target, badge: claimableChallengesCount },
                { id: 'achievements' as const, label: 'Awards', icon: Award, badge: claimableAchievementsCount },
                { id: 'leaderboard' as const, label: 'Ranks', icon: Trophy, badge: 0 },
                { id: 'settings' as const, label: 'Settings', icon: Settings, badge: 0 },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      audioRef.current?.playUiClick();
                      setActiveModal(item.id);
                    }}
                    className="relative flex flex-col items-center justify-center gap-1.5 min-h-[60px] px-2 py-2.5 rounded-xl bg-black/75 border border-white/12 text-zinc-300 hover:text-white hover:border-cyan-400/50 transition-colors cursor-pointer"
                  >
                    <Icon className="w-4 h-4 text-zinc-200" />
                    <span className="text-[11px] font-semibold tracking-wider uppercase whitespace-nowrap">
                      {item.label}
                    </span>
                    {item.badge > 0 && (
                      <span className="absolute top-1.5 right-1.5 font-mono-num text-[10px] font-bold text-cyan-300">
                        +{item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Control Hint */}
          <div className="w-full flex justify-center pointer-events-none">
            <p className="text-center text-[11px] sm:text-xs text-zinc-500 tracking-wide">
              WASD / Arrows or Touch Drag to steer <span className="mx-1.5 text-zinc-700">·</span> Space Laser · E Phase{' '}
              <span className="mx-1.5 text-zinc-700">·</span> Esc / P Pause
            </p>
          </div>
        </section>
      )}

      {/* MENU SUB-MODALS */}
      <MenuModals
        activeModal={hud.state === 'MENU' ? activeModal : null}
        save={save}
        onClose={() => setActiveModal(null)}
        onPlayClick={handlePlay}
        onSelectMode={handleSelectMode}
        onSelectEnvironment={handleSelectEnvironment}
        onSelectShip={handleSelectShip}
        onUnlockShip={handleUnlockShip}
        onPurchaseUpgrade={handlePurchaseUpgrade}
        onClaimChallenge={handleClaimChallenge}
        onClaimAchievement={handleClaimAchievement}
        onUpdateSettings={handleUpdateSettings}
        onResetSave={handleResetSave}
        onUiSound={() => audioRef.current?.playUiClick()}
      />

      {/* PAUSE MODAL */}
      {hud.state === 'PAUSED' && (
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-heading"
          className="fixed inset-0 z-40 flex items-center justify-center px-5 bg-black/80"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#06070A] border border-white/15 p-6 sm:p-7 shadow-2xl">
            <div className="text-center">
              <h2 id="pause-heading" className="font-display text-2xl font-bold text-white tracking-wide">
                Paused
              </h2>
              <p className="mt-1.5 text-xs text-zinc-400 font-mono-num">
                Score {hud.score.toLocaleString()} · Crystals {hud.runCrystals}
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={handleResume}
                className="flex items-center justify-center gap-2.5 min-h-[48px] w-full px-5 rounded-xl bg-white text-black font-display text-sm font-extrabold uppercase tracking-wider hover:bg-cyan-300 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-black" />
                <span>Resume</span>
              </button>

              <button
                type="button"
                onClick={handlePlay}
                className="flex items-center justify-center gap-2.5 min-h-[46px] w-full px-5 rounded-xl bg-zinc-900 border border-white/15 text-white text-sm font-semibold hover:border-cyan-400/50 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart</span>
              </button>

              <button
                type="button"
                onClick={handleMainMenu}
                className="flex items-center justify-center gap-2.5 min-h-[46px] w-full px-5 rounded-xl bg-transparent border border-white/10 text-zinc-400 text-sm font-medium hover:text-white hover:border-white/25 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Main Menu</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* GAME OVER / VICTORY MODAL */}
      {(hud.state === 'GAME_OVER' || hud.state === 'VICTORY') && (
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-heading"
          className="fixed inset-0 z-40 flex items-center justify-center px-5 bg-black/82"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#06070A] border border-white/15 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="end-heading" className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">
                  {hud.victory ? 'Mission Complete' : 'Game Over'}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-zinc-400">
                  {hud.isNewBest ? (
                    <span className="text-cyan-300 font-semibold">New Best Score Achieved</span>
                  ) : (
                    <span>{hud.endReason || 'Sortie ended'}</span>
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={handleQuickSoundToggle}
                aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
                className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-zinc-900 border border-white/15 text-zinc-200 hover:border-cyan-400/50 transition-colors cursor-pointer shrink-0"
              >
                {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-zinc-500" />}
              </button>
            </div>

            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-white/10 py-5">
              <div>
                <div className="text-[11px] text-zinc-400">Final Score</div>
                <div className="mt-1 font-mono-num text-lg sm:text-xl font-bold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-zinc-400">Best Score</div>
                <div className="mt-1 font-mono-num text-lg sm:text-xl font-bold text-cyan-300">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-zinc-400">Crystals</div>
                <div className="mt-1 flex items-center gap-1.5 font-mono-num text-lg sm:text-xl font-bold text-white">
                  <CrystalGlyph className="w-4 h-4 shrink-0" />
                  <span>{hud.runCrystals + hud.rewardEarned}</span>
                </div>
              </div>

              <div>
                <div className="text-[11px] text-zinc-400">Survival</div>
                <div className="mt-1 font-mono-num text-lg sm:text-xl font-bold text-zinc-200">
                  {formatClock(hud.survivalTime)}
                </div>
              </div>
            </div>

            {hud.rewardEarned > 0 && (
              <p className="mt-3 text-xs text-cyan-300 font-mono-num">
                Includes +{hud.rewardEarned} bonus crystals from objective completion.
              </p>
            )}

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handlePlay}
                className="flex-1 flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-white text-black font-display text-sm font-extrabold uppercase tracking-wider hover:bg-cyan-300 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{hud.victory && hud.mode === 'mission' ? 'Next Stage' : 'Play Again'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleMainMenu();
                  setActiveModal('hangar');
                }}
                className="flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-xl bg-zinc-900 border border-white/15 text-zinc-200 text-xs font-bold uppercase tracking-wider hover:border-cyan-400/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Shield className="w-4 h-4 text-cyan-400" />
                <span>Hangar</span>
              </button>

              <button
                type="button"
                onClick={handleMainMenu}
                className="flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-xl bg-transparent border border-white/12 text-zinc-300 text-xs font-bold uppercase tracking-wider hover:text-white hover:border-white/30 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Home className="w-4 h-4" />
                <span>Menu</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
