import { useState } from 'react';
import { Award, Check, Lock, Play, X } from 'lucide-react';
import {
  ACHIEVEMENTS,
  CHALLENGES,
  ENVIRONMENT_MAP,
  ENVIRONMENTS,
  GAME_MODES,
  MISSION_STAGES,
  SHIP_MAP,
  SHIPS,
  UPGRADES,
} from '../game/catalog';
import { getAchievementMetricValue } from '../game/storage';
import {
  ControlScheme,
  EnvironmentId,
  GameModeId,
  GameSettings,
  GraphicsQuality,
  SaveData,
  ShipId,
  UpgradeId,
} from '../game/types';

export type MenuModalId =
  | null
  | 'modes'
  | 'hangar'
  | 'upgrades'
  | 'missions'
  | 'achievements'
  | 'leaderboard'
  | 'settings';

export function CrystalGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2L19 12L12 22L5 12L12 2Z"
        fill="#22D3EE"
        fillOpacity="0.24"
        stroke="#22D3EE"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 6L15 12L12 18L9 12L12 6Z" fill="#ECFEFF" fillOpacity="0.85" />
    </svg>
  );
}

function ShipPreviewSvg({ shipId, accent }: { shipId: ShipId; accent: string }) {
  return (
    <svg viewBox="-34 -34 68 68" className="w-12 h-12 shrink-0" aria-hidden="true">
      {shipId === 'phantom' && (
        <path
          d="M0 -28 L7 -8 L23 14 L15 18 L6 12 L4 18 L-4 18 L-6 12 L-15 18 L-23 14 L-7 -8 Z"
          fill="#18181B"
          stroke="#F4F4F5"
          strokeWidth="1.8"
        />
      )}
      {shipId === 'aegis' && (
        <path
          d="M0 -24 L11 -14 L14 -4 L25 8 L23 18 L11 18 L8 15 L-8 15 L-11 18 L-23 18 L-25 8 L-14 -4 L-11 -14 Z"
          fill="#27272A"
          stroke="#F4F4F5"
          strokeWidth="1.8"
        />
      )}
      {shipId === 'nova' && (
        <path
          d="M0 -28 L8 -10 L25 4 L20 17 L9 14 L6 20 L-6 20 L-9 14 L-20 17 L-25 4 L-8 -10 Z"
          fill="#27272A"
          stroke="#F4F4F5"
          strokeWidth="1.8"
        />
      )}
      {shipId === 'seraph' && (
        <path
          d="M0 -29 L9 -12 L26 -2 L19 6 L26 16 L10 17 L7 20 L-7 20 L-10 17 L-26 16 L-19 6 L-26 -2 L-9 -12 Z"
          fill="#3F3F46"
          stroke="#FFFFFF"
          strokeWidth="1.8"
        />
      )}
      {shipId === 'vanguard' && (
        <path
          d="M0 -27 L10 -8 L25 11 L22 18 L11 14 L7 19 L-7 19 L-11 14 L-22 18 L-25 11 L-10 -8 Z"
          fill="#27272A"
          stroke="#F4F4F5"
          strokeWidth="1.8"
        />
      )}
      <path d="M0 -13 Q4.5 -4 3 5 L-3 5 Q-4.5 -4 0 -13 Z" fill={accent} />
    </svg>
  );
}

interface MenuModalProps {
  activeModal: MenuModalId;
  save: SaveData;
  onClose: () => void;
  onPlayClick: () => void;
  onSelectMode: (mode: GameModeId) => void;
  onSelectEnvironment: (env: EnvironmentId) => void;
  onSelectShip: (shipId: ShipId) => void;
  onUnlockShip: (shipId: ShipId) => void;
  onPurchaseUpgrade: (upgradeId: UpgradeId) => void;
  onClaimChallenge: (challengeId: string) => void;
  onClaimAchievement: (achievementId: string) => void;
  onUpdateSettings: (next: Partial<GameSettings>) => void;
  onResetSave: () => void;
  onUiSound: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.floor(sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

export function MenuModals({
  activeModal,
  save,
  onClose,
  onPlayClick,
  onSelectMode,
  onSelectEnvironment,
  onSelectShip,
  onUnlockShip,
  onPurchaseUpgrade,
  onClaimChallenge,
  onClaimAchievement,
  onUpdateSettings,
  onResetSave,
  onUiSound,
}: MenuModalProps) {
  const [leaderboardFilter, setLeaderboardFilter] = useState<'all' | GameModeId>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!activeModal) return null;

  const titles: Record<Exclude<MenuModalId, null>, string> = {
    modes: 'Game Modes & Sectors',
    hangar: 'Spaceship Hangar',
    upgrades: 'Ship Systems & Upgrades',
    missions: 'Missions & Challenges',
    achievements: 'Achievements',
    leaderboard: 'Leaderboard & Career',
    settings: 'System Settings',
  };

  const filteredLeaderboard =
    leaderboardFilter === 'all'
      ? save.leaderboard
      : save.leaderboard.filter((entry) => entry.mode === leaderboardFilter);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/85"
    >
      <div className="relative flex flex-col w-full max-w-4xl max-h-[90dvh] rounded-2xl bg-[#06070A] border border-white/15 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <h2
              id="modal-title"
              className="font-display text-lg sm:text-xl font-bold tracking-wide text-white truncate"
            >
              {titles[activeModal]}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 text-sm font-mono-num text-zinc-200">
              <CrystalGlyph className="w-4 h-4 shrink-0" />
              <span className="font-semibold text-white">{save.crystalsWallet.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                onUiSound();
                setConfirmReset(false);
                onClose();
              }}
              aria-label="Close panel"
              className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-zinc-900 border border-white/12 text-zinc-300 hover:text-white hover:border-cyan-400/50 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* 1. GAME MODES & ENVIRONMENTS */}
          {activeModal === 'modes' && (
            <>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400 mb-3">
                  Select Game Mode
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {GAME_MODES.map((mode) => {
                    const active = save.selectedMode === mode.id;
                    const missionStage = MISSION_STAGES[save.missionStageIndex % MISSION_STAGES.length];
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          onUiSound();
                          onSelectMode(mode.id);
                        }}
                        className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? 'bg-zinc-900 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.14)]'
                            : 'bg-zinc-950 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-bold text-white">{mode.name}</span>
                          {active && <Check className="w-4 h-4 text-cyan-400 shrink-0" />}
                        </div>
                        <p className="text-xs text-cyan-300/90 mt-0.5">{mode.tagline}</p>
                        <p className="text-xs text-zinc-400 mt-2 leading-relaxed">{mode.objectiveSummary}</p>
                        {mode.id === 'mission' && (
                          <p className="text-xs text-zinc-200 mt-2 font-mono-num">
                            Next Stage {missionStage.stage}: {missionStage.title}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
                    Space Environment
                  </h3>
                  {save.selectedMode === 'mission' && (
                    <span className="text-xs text-zinc-500">Auto-assigned per Mission Stage</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                  {ENVIRONMENTS.map((env) => {
                    const selected = save.selectedEnvironment === env.id;
                    return (
                      <button
                        key={env.id}
                        type="button"
                        onClick={() => {
                          onUiSound();
                          onSelectEnvironment(env.id);
                        }}
                        className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'bg-zinc-900 border-cyan-400'
                            : 'bg-zinc-950 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div
                          className="w-full h-2 rounded-sm mb-2.5"
                          style={{
                            background: `linear-gradient(90deg, ${env.bgTop}, ${env.starColors[2] ?? '#22D3EE'})`,
                          }}
                        />
                        <div className="font-display text-sm font-semibold text-white">{env.name}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">{env.subtitle}</div>
                        <div className="text-[11px] font-mono-num text-cyan-300 mt-2">
                          +{Math.round((env.crystalBonus - 1) * 100)}% Yield
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPlayClick();
                  }}
                  className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 rounded-xl bg-white text-black font-display text-sm font-bold tracking-wider hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-black" />
                  <span>LAUNCH MISSION</span>
                </button>
              </div>
            </>
          )}

          {/* 2. HANGAR */}
          {activeModal === 'hangar' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SHIPS.map((ship) => {
                const unlocked = save.unlockedShips.includes(ship.id);
                const equipped = save.selectedShip === ship.id;
                const canAfford = save.crystalsWallet >= ship.cost;

                return (
                  <div
                    key={ship.id}
                    className={`flex flex-col justify-between p-4 sm:p-5 rounded-xl border ${
                      equipped
                        ? 'bg-zinc-900 border-cyan-400'
                        : 'bg-zinc-950 border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5">
                          <div className="flex items-center justify-center w-14 h-14 rounded-xl bg-black border border-white/10 shrink-0">
                            <ShipPreviewSvg shipId={ship.id} accent={ship.accentColor} />
                          </div>
                          <div>
                            <div className="text-xs font-mono-num text-zinc-400">{ship.code}</div>
                            <h3 className="font-display text-lg font-bold text-white leading-tight">
                              {ship.name}
                            </h3>
                            <p className="text-xs text-cyan-300/90">{ship.role}</p>
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-zinc-400 leading-relaxed">{ship.description}</p>

                      {/* Stat bars */}
                      <div className="mt-4 space-y-2 text-xs">
                        {[
                          { label: 'Speed', val: ship.speedStat, color: 'bg-white' },
                          { label: 'Shield', val: ship.shieldStat, color: 'bg-cyan-400' },
                          { label: 'Handling', val: ship.handlingStat, color: 'bg-blue-400' },
                        ].map((st) => (
                          <div key={st.label} className="flex items-center gap-3">
                            <span className="w-16 text-zinc-400">{st.label}</span>
                            <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                              <div className={`h-full ${st.color}`} style={{ width: `${st.val * 10}%` }} />
                            </div>
                            <span className="w-6 text-right font-mono-num text-zinc-200">{st.val}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                      <span className="text-xs text-zinc-400 font-mono-num">
                        Shields {ship.baseShieldCharges} · Yield {Math.round(ship.scoreMultiplier * 100)}%
                      </span>

                      {equipped ? (
                        <span className="inline-flex items-center gap-1.5 min-h-[40px] px-4 text-xs font-bold text-cyan-300 uppercase tracking-wider">
                          <Check className="w-4 h-4" />
                          Equipped
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          onClick={() => {
                            onUiSound();
                            onSelectShip(ship.id);
                          }}
                          className="min-h-[42px] px-4 rounded-lg bg-white text-black text-xs font-bold uppercase tracking-wider hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Equip
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            onUiSound();
                            onUnlockShip(ship.id);
                          }}
                          className={`inline-flex items-center gap-2 min-h-[42px] px-4 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                            canAfford
                              ? 'bg-cyan-400 text-black hover:bg-cyan-300 cursor-pointer'
                              : 'bg-zinc-900 border border-white/10 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Unlock · {ship.cost}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. UPGRADES */}
          {activeModal === 'upgrades' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {UPGRADES.map((upg) => {
                const level = save.upgrades[upg.id] ?? 0;
                const maxed = level >= upg.maxLevel;
                const cost = upg.baseCost + level * upg.costStep;
                const canAfford = save.crystalsWallet >= cost;

                return (
                  <div
                    key={upg.id}
                    className="flex flex-col justify-between p-5 rounded-xl bg-zinc-950 border border-white/10"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-white">{upg.name}</h3>
                        <span className="font-mono-num text-xs text-cyan-300 font-semibold">
                          Lv {level} / {upg.maxLevel}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-zinc-400 leading-relaxed">{upg.description}</p>

                      {/* Level pips */}
                      <div className="mt-4 flex gap-1.5">
                        {Array.from({ length: upg.maxLevel }).map((_, idx) => (
                          <div
                            key={idx}
                            className={`h-1.5 flex-1 rounded-sm ${
                              idx < level ? 'bg-cyan-400' : 'bg-zinc-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-end">
                      {maxed ? (
                        <span className="inline-flex items-center gap-1.5 min-h-[42px] text-xs font-bold text-zinc-400 uppercase tracking-wider">
                          <Check className="w-4 h-4 text-cyan-400" />
                          Maxed
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            onUiSound();
                            onPurchaseUpgrade(upg.id);
                          }}
                          className={`inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                            canAfford
                              ? 'bg-white text-black hover:bg-cyan-300 cursor-pointer'
                              : 'bg-zinc-900 border border-white/10 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <CrystalGlyph className="w-3.5 h-3.5" />
                          <span>Upgrade · {cost}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 4. MISSIONS & CHALLENGES */}
          {activeModal === 'missions' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400 mb-3">
                  Mission Mode Campaign
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {MISSION_STAGES.map((st, idx) => {
                    const currentIdx = save.missionStageIndex % MISSION_STAGES.length;
                    const isCurrent = idx === currentIdx;
                    const env = ENVIRONMENT_MAP[st.environment];
                    return (
                      <div
                        key={st.stage}
                        className={`p-4 rounded-xl border ${
                          isCurrent
                            ? 'bg-zinc-900 border-cyan-400'
                            : 'bg-zinc-950 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono-num text-zinc-400">Stage 0{st.stage}</span>
                          <span className="text-cyan-300 font-mono-num">+{st.rewardCrystals} Crystals</span>
                        </div>
                        <div className="mt-1 font-display text-sm font-bold text-white">{st.title}</div>
                        <p className="mt-1 text-xs text-zinc-400">{st.description}</p>
                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-500">
                          <span>{env.name}</span>
                          {isCurrent && <span className="text-cyan-300 font-semibold">Active Stage</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400 mb-3">
                  Daily &amp; Weekly Challenges
                </h3>
                <div className="space-y-3">
                  {CHALLENGES.map((ch) => {
                    const progress = Math.min(ch.target, Math.floor(save.challengeProgress[ch.id] ?? 0));
                    const completed = progress >= ch.target;
                    const claimed = save.claimedChallenges.includes(ch.id);

                    return (
                      <div
                        key={ch.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-zinc-950 border border-white/10"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="uppercase tracking-wider font-semibold text-cyan-300">
                              {ch.cadence}
                            </span>
                            <span className="text-zinc-600">·</span>
                            <span className="font-display text-sm font-bold text-white">{ch.title}</span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-1">{ch.description}</p>
                          <div className="mt-2.5 flex items-center gap-3">
                            <div className="flex-1 max-w-xs h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-cyan-400"
                                style={{ width: `${Math.min(100, (progress / ch.target) * 100)}%` }}
                              />
                            </div>
                            <span className="font-mono-num text-xs text-zinc-300">
                              {progress.toLocaleString()} / {ch.target.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {claimed ? (
                            <span className="inline-flex items-center gap-1.5 min-h-[42px] px-4 text-xs font-semibold text-zinc-500">
                              <Check className="w-4 h-4 text-cyan-400" />
                              Claimed
                            </span>
                          ) : completed ? (
                            <button
                              type="button"
                              onClick={() => {
                                onUiSound();
                                onClaimChallenge(ch.id);
                              }}
                              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-cyan-400 text-black text-xs font-bold uppercase tracking-wider hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <CrystalGlyph className="w-3.5 h-3.5" />
                              <span>Claim +{ch.rewardCrystals}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 min-h-[42px] px-3 text-xs font-mono-num text-zinc-400">
                              +{ch.rewardCrystals} Crystals
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 5. ACHIEVEMENTS */}
          {activeModal === 'achievements' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {ACHIEVEMENTS.map((ach) => {
                const rawVal = getAchievementMetricValue(save, ach.metric);
                const progress = Math.min(ach.target, Math.floor(rawVal));
                const unlocked = save.unlockedAchievements.includes(ach.id) || progress >= ach.target;
                const claimed = save.claimedAchievements.includes(ach.id);

                return (
                  <div
                    key={ach.id}
                    className={`flex flex-col justify-between p-4 rounded-xl border ${
                      unlocked ? 'bg-zinc-900 border-white/25' : 'bg-zinc-950 border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Award
                            className={`w-5 h-5 shrink-0 ${unlocked ? 'text-cyan-400' : 'text-zinc-600'}`}
                          />
                          <h3 className="font-display text-sm font-bold text-white">{ach.title}</h3>
                        </div>
                        <span className="font-mono-num text-xs text-cyan-300">+{ach.rewardCrystals}</span>
                      </div>
                      <p className="mt-2 text-xs text-zinc-400">{ach.description}</p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="font-mono-num text-xs text-zinc-400">
                        {progress.toLocaleString()} / {ach.target.toLocaleString()}
                      </span>

                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs text-zinc-400 font-semibold">
                          <Check className="w-3.5 h-3.5 text-cyan-400" />
                          Claimed
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          onClick={() => {
                            onUiSound();
                            onClaimAchievement(ach.id);
                          }}
                          className="min-h-[38px] px-3.5 rounded-lg bg-white text-black text-xs font-bold uppercase tracking-wider hover:bg-cyan-300 transition-colors cursor-pointer"
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="text-xs text-zinc-600">Locked</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 6. LEADERBOARD & CAREER */}
          {activeModal === 'leaderboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Best Score', val: save.stats.bestScore.toLocaleString() },
                  { label: 'Total Crystals', val: save.stats.totalCrystalsEarned.toLocaleString() },
                  { label: 'Total Time', val: formatDuration(save.stats.totalSurvivalSeconds) },
                  { label: 'Missions Won', val: save.stats.missionsCompleted.toLocaleString() },
                  { label: 'Bosses Defeated', val: save.stats.bossesDefeated.toLocaleString() },
                ].map((stat) => (
                  <div key={stat.label} className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                    <div className="text-[11px] text-zinc-400">{stat.label}</div>
                    <div className="mt-1 font-mono-num text-lg font-bold text-white">{stat.val}</div>
                  </div>
                ))}
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
                    Local Top Runs
                  </h3>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'endless', label: 'Endless' },
                        { id: 'mission', label: 'Mission' },
                        { id: 'time_attack', label: 'Time Attack' },
                        { id: 'boss', label: 'Boss' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          onUiSound();
                          setLeaderboardFilter(tab.id);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          leaderboardFilter === tab.id
                            ? 'bg-white text-black'
                            : 'bg-zinc-900 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredLeaderboard.length === 0 ? (
                  <div className="p-8 text-center rounded-xl bg-zinc-950 border border-white/10 text-sm text-zinc-500">
                    No recorded flights yet for this filter. Launch a mission to set a record.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-white/10 bg-zinc-950">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 text-zinc-400">
                        <tr>
                          <th className="py-3 px-4 font-semibold">#</th>
                          <th className="py-3 px-4 font-semibold">Mode</th>
                          <th className="py-3 px-4 font-semibold">Ship</th>
                          <th className="py-3 px-4 font-semibold">Sector</th>
                          <th className="py-3 px-4 font-semibold text-right">Crystals</th>
                          <th className="py-3 px-4 font-semibold text-right">Time</th>
                          <th className="py-3 px-4 font-semibold text-right">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {filteredLeaderboard.map((entry, idx) => (
                          <tr key={entry.id} className="text-zinc-200">
                            <td className="py-3 px-4 font-mono-num text-zinc-400">{idx + 1}</td>
                            <td className="py-3 px-4 capitalize">{entry.mode.replace('_', ' ')}</td>
                            <td className="py-3 px-4">{SHIP_MAP[entry.shipId]?.name ?? entry.shipId}</td>
                            <td className="py-3 px-4 text-zinc-400">
                              {ENVIRONMENT_MAP[entry.environmentId]?.name ?? entry.environmentId}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num text-cyan-300">
                              {entry.crystals}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num text-zinc-400">
                              {formatDuration(entry.survivalTime)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num font-bold text-white">
                              {entry.score.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. SETTINGS */}
          {activeModal === 'settings' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-white">Music Volume</span>
                    <span className="font-mono-num text-xs text-cyan-300">
                      {Math.round(save.settings.musicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(save.settings.musicVolume * 100)}
                    onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) / 100 })}
                    aria-label="Music volume"
                    className="mt-3 w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div className="p-4 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-white">Sound Effects Volume</span>
                    <span className="font-mono-num text-xs text-cyan-300">
                      {Math.round(save.settings.sfxVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(save.settings.sfxVolume * 100)}
                    onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 })}
                    aria-label="Sound effects volume"
                    className="mt-3 w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="text-sm font-semibold text-white mb-3">Graphics Quality</div>
                  <div className="flex gap-2">
                    {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => {
                          onUiSound();
                          onUpdateSettings({ graphicsQuality: q });
                        }}
                        className={`flex-1 min-h-[42px] rounded-lg text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                          save.settings.graphicsQuality === q
                            ? 'bg-white text-black'
                            : 'bg-zinc-900 border border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="text-sm font-semibold text-white mb-3">Controls</div>
                  <div className="flex gap-2">
                    {(
                      [
                        { id: 'hybrid', label: 'Auto' },
                        { id: 'touch_drag', label: 'Touch' },
                        { id: 'keyboard', label: 'Keys' },
                      ] as { id: ControlScheme; label: string }[]
                    ).map((ctrl) => (
                      <button
                        key={ctrl.id}
                        type="button"
                        onClick={() => {
                          onUiSound();
                          onUpdateSettings({ controlScheme: ctrl.id });
                        }}
                        className={`flex-1 min-h-[42px] rounded-lg text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                          save.settings.controlScheme === ctrl.id
                            ? 'bg-white text-black'
                            : 'bg-zinc-900 border border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {ctrl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => {
                    onUiSound();
                    onUpdateSettings({ screenShake: !save.settings.screenShake });
                  }}
                  className="flex items-center justify-between p-4 rounded-xl bg-zinc-950 border border-white/10 hover:border-white/25 transition-colors cursor-pointer"
                >
                  <span className="text-sm font-semibold text-white">Screen Shake</span>
                  <span
                    className={`font-mono-num text-xs font-bold uppercase ${
                      save.settings.screenShake ? 'text-cyan-400' : 'text-zinc-500'
                    }`}
                  >
                    {save.settings.screenShake ? 'Enabled' : 'Disabled'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onUiSound();
                    onUpdateSettings({ particlesEnabled: !save.settings.particlesEnabled });
                  }}
                  className="flex items-center justify-between p-4 rounded-xl bg-zinc-950 border border-white/10 hover:border-white/25 transition-colors cursor-pointer"
                >
                  <span className="text-sm font-semibold text-white">Particle Effects</span>
                  <span
                    className={`font-mono-num text-xs font-bold uppercase ${
                      save.settings.particlesEnabled ? 'text-cyan-400' : 'text-zinc-500'
                    }`}
                  >
                    {save.settings.particlesEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </button>
              </div>

              {/* Safe local reset */}
              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">Reset Local Progress</div>
                  <p className="text-xs text-zinc-500">
                    Clears unlocked ships, upgrades, crystals, missions, and local leaderboard.
                  </p>
                </div>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => {
                      onUiSound();
                      setConfirmReset(true);
                    }}
                    className="min-h-[42px] px-4 rounded-lg bg-zinc-900 border border-white/15 text-xs font-semibold text-zinc-300 hover:border-red-400/60 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    Reset Data
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUiSound();
                        setConfirmReset(false);
                      }}
                      className="min-h-[42px] px-3.5 rounded-lg bg-zinc-900 border border-white/15 text-xs font-semibold text-zinc-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUiSound();
                        onResetSave();
                        setConfirmReset(false);
                      }}
                      className="min-h-[42px] px-4 rounded-lg bg-red-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
