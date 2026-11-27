import {
  ActivePowerUpTimers,
  Asteroid,
  BossEntity,
  Crystal,
  DebrisShard,
  EnemyBullet,
  EnemyShip,
  EnvironmentDefinition,
  FloatingText,
  MeteorTelegraph,
  NebulaCloud,
  Particle,
  PlayerBullet,
  PowerUpPickup,
  ShipId,
  ShipState,
  Shockwave,
  Star,
} from './types';
import { POWERUP_INFO, SHIP_MAP } from './catalog';

export function renderEnvironmentBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  env: EnvironmentDefinition,
  stars: Star[],
  nebulas: NebulaCloud[],
  warpStreak: number,
  graphicsQuality: 'low' | 'medium' | 'high'
): void {
  // 75%+ pure/deep space black gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, env.bgTop);
  bgGrad.addColorStop(0.65, env.bgTop);
  bgGrad.addColorStop(1, env.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  // Subtle nebula blooms (skipped on low quality for max framerate)
  if (graphicsQuality !== 'low') {
    for (const neb of nebulas) {
      const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.radius);
      g.addColorStop(0, neb.colorInner);
      g.addColorStop(0.55, neb.colorMid);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(neb.x, neb.y, neb.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Monochrome silver/white starfield with subtle accent tints
  for (const star of stars) {
    if (graphicsQuality === 'low' && star.layer === 0) continue;
    const twinkle = 0.7 + 0.3 * Math.sin(star.twinklePhase);
    ctx.globalAlpha = star.alpha * twinkle;
    ctx.fillStyle = star.hue;

    if (star.layer === 2 && warpStreak > 0.6) {
      ctx.beginPath();
      ctx.roundRect(
        star.x - star.size * 0.4,
        star.y - warpStreak,
        star.size * 0.8,
        star.size + warpStreak * 1.5,
        1
      );
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function renderTelegraphs(
  ctx: CanvasRenderingContext2D,
  height: number,
  telegraphs: MeteorTelegraph[],
  totalTime: number
): void {
  for (const t of telegraphs) {
    const progress = t.timer / t.duration;
    const blink = 0.45 + 0.55 * Math.abs(Math.sin(totalTime * 14));
    const alpha = (0.35 + progress * 0.55) * blink;

    ctx.save();
    const laneGrad = ctx.createLinearGradient(t.x, 0, t.x + t.vx * 1.4, height * 0.52);
    laneGrad.addColorStop(0, `rgba(168, 85, 247, ${alpha * 0.45})`);
    laneGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.strokeStyle = laneGrad;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 9]);
    ctx.beginPath();
    ctx.moveTo(t.x, 28);
    ctx.lineTo(t.x + t.vx * 1.4, height * 0.52);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.translate(t.x, 64);
    ctx.fillStyle = `rgba(192, 132, 252, ${alpha})`;
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.lineTo(-9, -6);
    ctx.lineTo(0, -1);
    ctx.lineTo(9, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function renderCrystal(ctx: CanvasRenderingContext2D, c: Crystal): void {
  const pulse = 1 + 0.13 * Math.sin(c.pulsePhase);
  const primary = c.isRare ? '#A855F7' : '#22D3EE';
  const core = c.isRare ? '#F3E8FF' : '#ECFEFF';
  const aura = c.isRare ? 'rgba(168, 85, 247, 0.28)' : 'rgba(34, 211, 238, 0.25)';

  ctx.save();
  ctx.translate(c.x, c.y);

  const glowR = c.radius * 2.2 * pulse;
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
  grad.addColorStop(0, aura);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(c.rotation);
  const r = c.radius * pulse;

  ctx.beginPath();
  ctx.moveTo(0, -r * 1.28);
  ctx.lineTo(r * 0.78, 0);
  ctx.lineTo(0, r * 1.28);
  ctx.lineTo(-r * 0.78, 0);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-r, -r, r, r);
  bodyGrad.addColorStop(0, '#FFFFFF');
  bodyGrad.addColorStop(0.45, primary);
  bodyGrad.addColorStop(1, c.isRare ? '#581C87' : '#0369A1');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.lineWidth = 1.3;
  ctx.strokeStyle = core;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.82);
  ctx.lineTo(r * 0.34, 0);
  ctx.lineTo(0, r * 0.82);
  ctx.lineTo(-r * 0.34, 0);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fill();

  ctx.restore();
}

export function renderPowerUpPickup(ctx: CanvasRenderingContext2D, p: PowerUpPickup): void {
  const info = POWERUP_INFO[p.type];
  const pulse = 1 + 0.1 * Math.sin(p.pulsePhase);
  const r = p.radius * pulse;

  ctx.save();
  ctx.translate(p.x, p.y);

  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.1);
  glow.addColorStop(0, `${info.color}44`);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Hexagonal black-silver capsule with neon rim
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const vx = Math.cos(a) * r;
    const vy = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fillStyle = '#090B10';
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = info.color;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(info.shortLabel, 0, 0.5);

  ctx.restore();
}

export function renderAsteroid(ctx: CanvasRenderingContext2D, a: Asteroid): void {
  ctx.save();
  ctx.translate(a.x, a.y);

  if (a.isMeteor) {
    const mGlow = ctx.createRadialGradient(0, 0, a.radius * 0.3, 0, 0, a.radius * 1.8);
    mGlow.addColorStop(0, 'rgba(168, 85, 247, 0.3)');
    mGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mGlow;
    ctx.beginPath();
    ctx.arc(0, 0, a.radius * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(a.rotation);

  ctx.beginPath();
  for (let i = 0; i < a.vertices.length; i++) {
    const v = a.vertices[i];
    const vx = Math.cos(v.angle) * a.radius * v.radiusScale;
    const vy = Math.sin(v.angle) * a.radius * v.radiusScale;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();

  const rockGrad = ctx.createLinearGradient(-a.radius, -a.radius, a.radius, a.radius);
  if (a.hitFlash > 0) {
    rockGrad.addColorStop(0, '#FFFFFF');
    rockGrad.addColorStop(1, '#94A3B8');
  } else if (a.style === 'ice') {
    rockGrad.addColorStop(0, '#CBD5E1');
    rockGrad.addColorStop(0.5, '#334155');
    rockGrad.addColorStop(1, '#0B131E');
  } else if (a.style === 'nebula' || a.style === 'core') {
    rockGrad.addColorStop(0, '#52525B');
    rockGrad.addColorStop(0.55, '#18181B');
    rockGrad.addColorStop(1, '#050508');
  } else {
    rockGrad.addColorStop(0, '#71717A');
    rockGrad.addColorStop(0.5, '#27272A');
    rockGrad.addColorStop(1, '#09090B');
  }
  ctx.fillStyle = rockGrad;
  ctx.fill();

  ctx.lineWidth = a.isMeteor ? 1.8 : 1.2;
  ctx.strokeStyle = a.isMeteor
    ? 'rgba(192, 132, 252, 0.85)'
    : a.style === 'ice'
    ? 'rgba(165, 243, 252, 0.65)'
    : 'rgba(212, 212, 216, 0.42)';
  ctx.stroke();

  // Subtle mineral crack
  ctx.beginPath();
  ctx.moveTo(-a.radius * 0.35, -a.radius * 0.22);
  ctx.lineTo(0, a.radius * 0.08);
  ctx.lineTo(a.radius * 0.38, -a.radius * 0.05);
  ctx.strokeStyle = a.veinColor;
  ctx.globalAlpha = a.isMeteor ? 0.85 : 0.45;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.globalAlpha = 1;

  for (const c of a.craters) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.stroke();
  }

  ctx.restore();
}

export function renderEnemyShip(ctx: CanvasRenderingContext2D, e: EnemyShip, totalTime: number): void {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Subtle top targeting aura for rail interceptors charging fire
  if (e.kind === 'interceptor' && e.fireTimer < 0.65) {
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(0, e.radius);
    ctx.lineTo(0, 320);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.beginPath();
  if (e.kind === 'scout') {
    ctx.moveTo(0, e.radius);
    ctx.lineTo(e.radius * 0.95, -e.radius * 0.65);
    ctx.lineTo(0, -e.radius * 0.28);
    ctx.lineTo(-e.radius * 0.95, -e.radius * 0.65);
  } else {
    ctx.moveTo(0, e.radius * 1.15);
    ctx.lineTo(e.radius * 0.55, 0);
    ctx.lineTo(e.radius, -e.radius * 0.8);
    ctx.lineTo(e.radius * 0.35, -e.radius * 0.45);
    ctx.lineTo(-e.radius * 0.35, -e.radius * 0.45);
    ctx.lineTo(-e.radius, -e.radius * 0.8);
    ctx.lineTo(-e.radius * 0.55, 0);
  }
  ctx.closePath();

  ctx.fillStyle = e.hitFlash > 0 ? '#FFFFFF' : '#18181B';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = e.kind === 'interceptor' ? '#A855F7' : '#D4D4D8';
  ctx.stroke();

  // Enemy reactor eye
  const eyePulse = 0.65 + 0.35 * Math.sin(totalTime * 9 + e.phase);
  ctx.fillStyle = e.kind === 'interceptor' ? `rgba(192, 132, 252, ${eyePulse})` : `rgba(56, 189, 248, ${eyePulse})`;
  ctx.beginPath();
  ctx.arc(0, 2, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderBoss(ctx: CanvasRenderingContext2D, b: BossEntity, totalTime: number): void {
  ctx.save();
  ctx.translate(b.x, b.y);

  const coreColor = b.phase >= 2 ? '#A855F7' : '#22D3EE';
  const r = b.radius;

  // Boss reactor halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.7);
  halo.addColorStop(0, b.phase >= 2 ? 'rgba(168, 85, 247, 0.26)' : 'rgba(34, 211, 238, 0.22)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Armored dreadnought silhouette (black + brushed silver)
  ctx.beginPath();
  ctx.moveTo(0, r * 0.92);
  ctx.lineTo(r * 0.38, r * 0.42);
  ctx.lineTo(r * 1.15, r * 0.12);
  ctx.lineTo(r * 0.95, -r * 0.52);
  ctx.lineTo(r * 0.45, -r * 0.35);
  ctx.lineTo(r * 0.25, -r * 0.78);
  ctx.lineTo(-r * 0.25, -r * 0.78);
  ctx.lineTo(-r * 0.45, -r * 0.35);
  ctx.lineTo(-r * 0.95, -r * 0.52);
  ctx.lineTo(-r * 1.15, r * 0.12);
  ctx.lineTo(-r * 0.38, r * 0.42);
  ctx.closePath();

  const hullGrad = ctx.createLinearGradient(-r, -r, r, r);
  if (b.hitFlash > 0) {
    hullGrad.addColorStop(0, '#FFFFFF');
    hullGrad.addColorStop(1, '#E4E4E7');
  } else {
    hullGrad.addColorStop(0, '#3F3F46');
    hullGrad.addColorStop(0.5, '#18181B');
    hullGrad.addColorStop(1, '#050507');
  }
  ctx.fillStyle = hullGrad;
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E4E4E7';
  ctx.stroke();

  // Inner armor lines
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, -r * 0.15);
  ctx.lineTo(0, r * 0.45);
  ctx.lineTo(r * 0.72, -r * 0.15);
  ctx.stroke();

  // Pulsing central core
  const pulse = 1 + 0.15 * Math.sin(totalTime * 7);
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.arc(0, 4, 11 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 4, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderPlayerShip(
  ctx: CanvasRenderingContext2D,
  ship: ShipState,
  shipId: ShipId,
  powerUps: ActivePowerUpTimers,
  totalTime: number
): void {
  const def = SHIP_MAP[shipId];
  ctx.save();
  ctx.translate(ship.x, ship.y);

  // Brief blink on grace invulnerability after shield absorb
  if (ship.damageGraceTimer > 0 && Math.floor(totalTime * 18) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  // Crystal Magnet aura ring
  if (powerUps.magnet > 0) {
    const mRadius = 38 + Math.sin(totalTime * 6) * 4;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, mRadius, totalTime * 2, totalTime * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Phase Invincibility luminous ring
  if (powerUps.invincibility > 0) {
    const pGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, 38);
    pGrad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    pGrad.addColorStop(0.7, 'rgba(168, 85, 247, 0.25)');
    pGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  // Energy Shield hexagonal barrier
  if (powerUps.shieldCharges > 0) {
    const sr = 31 + Math.sin(totalTime * 4) * 1.4;
    ctx.save();
    ctx.rotate(totalTime * 0.65);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sx = Math.cos(a) * sr;
      const sy = Math.sin(a) * sr;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = 'rgba(34, 211, 238, 0.07)';
    ctx.fill();
    ctx.restore();
  }

  // Banking perspective
  const bankScaleX = 1 - Math.abs(ship.roll) * 0.26;
  ctx.rotate(ship.roll * 0.3);
  ctx.scale(bankScaleX, 1);

  if (ship.collectFlash > 0.01) {
    ctx.beginPath();
    ctx.arc(0, 0, 28 + (1 - ship.collectFlash) * 16, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(34, 211, 238, ${ship.collectFlash * 0.7})`;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Thruster flames (elongate during Speed Boost)
  const boostScale = powerUps.boost > 0 ? 1.75 : 1.0;
  const flameLen =
    (13 + Math.sin(ship.thrustPulse) * 4 + Math.min(8, Math.hypot(ship.vx, ship.vy) * 0.012)) * boostScale;
  const flameColor = powerUps.boost > 0 ? '#3B82F6' : def.accentColor;

  const thrusterX = shipId === 'aegis' ? [-11, 11] : shipId === 'phantom' ? [-6, 6] : [-8, 8];
  for (const tx of thrusterX) {
    const fGrad = ctx.createLinearGradient(tx, 16, tx, 16 + flameLen);
    fGrad.addColorStop(0, '#FFFFFF');
    fGrad.addColorStop(0.35, flameColor);
    fGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(tx - 3.8, 16);
    ctx.lineTo(tx + 3.8, 16);
    ctx.lineTo(tx, 16 + flameLen);
    ctx.closePath();
    ctx.fill();
  }

  // Ship-specific minimalist monochrome + accent hull silhouette
  drawShipHullPath(ctx, shipId);

  const hullGrad = ctx.createLinearGradient(-22, -26, 22, 20);
  if (powerUps.invincibility > 0) {
    hullGrad.addColorStop(0, '#FFFFFF');
    hullGrad.addColorStop(0.5, '#E9D5FF');
    hullGrad.addColorStop(1, '#A855F7');
  } else if (shipId === 'phantom') {
    hullGrad.addColorStop(0, '#71717A');
    hullGrad.addColorStop(0.45, '#18181B');
    hullGrad.addColorStop(1, '#09090B');
  } else {
    hullGrad.addColorStop(0, '#FFFFFF');
    hullGrad.addColorStop(0.48, '#A1A1AA');
    hullGrad.addColorStop(1, '#27272A');
  }
  ctx.fillStyle = hullGrad;
  ctx.fill();

  ctx.lineWidth = 1.3;
  ctx.strokeStyle = powerUps.invincibility > 0 ? '#FFFFFF' : 'rgba(244, 244, 245, 0.85)';
  ctx.stroke();

  // Inner dark spine
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(6, -1);
  ctx.lineTo(7, 15);
  ctx.lineTo(-7, 15);
  ctx.lineTo(-6, -1);
  ctx.closePath();
  ctx.fillStyle = '#09090B';
  ctx.fill();

  // Accent wing trim (5% neon budget)
  ctx.strokeStyle = powerUps.laser > 0 ? '#A855F7' : def.accentColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-9, -3);
  ctx.lineTo(-20, 10);
  ctx.moveTo(9, -3);
  ctx.lineTo(20, 10);
  ctx.stroke();

  // Cockpit visor
  const canopyGrad = ctx.createLinearGradient(0, -14, 0, 5);
  canopyGrad.addColorStop(0, '#FFFFFF');
  canopyGrad.addColorStop(0.55, def.accentColor);
  canopyGrad.addColorStop(1, '#09090B');
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(4.8, -5, 3.5, 5);
  ctx.lineTo(-3.5, 5);
  ctx.quadraticCurveTo(-4.8, -5, 0, -14);
  ctx.closePath();
  ctx.fillStyle = canopyGrad;
  ctx.fill();

  ctx.restore();
}

function drawShipHullPath(ctx: CanvasRenderingContext2D, shipId: ShipId): void {
  ctx.beginPath();
  switch (shipId) {
    case 'phantom':
      // Sleek forward-swept stealth dart
      ctx.moveTo(0, -29);
      ctx.lineTo(7, -8);
      ctx.lineTo(23, 14);
      ctx.lineTo(15, 18);
      ctx.lineTo(6, 12);
      ctx.lineTo(4, 18);
      ctx.lineTo(-4, 18);
      ctx.lineTo(-6, 12);
      ctx.lineTo(-15, 18);
      ctx.lineTo(-23, 14);
      ctx.lineTo(-7, -8);
      break;
    case 'aegis':
      // Twin-prow armored bastion
      ctx.moveTo(0, -24);
      ctx.lineTo(11, -14);
      ctx.lineTo(14, -4);
      ctx.lineTo(25, 8);
      ctx.lineTo(23, 18);
      ctx.lineTo(11, 18);
      ctx.lineTo(8, 15);
      ctx.lineTo(-8, 15);
      ctx.lineTo(-11, 18);
      ctx.lineTo(-23, 18);
      ctx.lineTo(-25, 8);
      ctx.lineTo(-14, -4);
      ctx.lineTo(-11, -14);
      break;
    case 'nova':
      // Tri-fin razor striker
      ctx.moveTo(0, -28);
      ctx.lineTo(8, -10);
      ctx.lineTo(25, 4);
      ctx.lineTo(20, 17);
      ctx.lineTo(9, 14);
      ctx.lineTo(6, 20);
      ctx.lineTo(-6, 20);
      ctx.lineTo(-9, 14);
      ctx.lineTo(-20, 17);
      ctx.lineTo(-25, 4);
      ctx.lineTo(-8, -10);
      break;
    case 'seraph':
      // Dual-wing apex prototype
      ctx.moveTo(0, -30);
      ctx.lineTo(9, -12);
      ctx.lineTo(26, -2);
      ctx.lineTo(19, 6);
      ctx.lineTo(26, 16);
      ctx.lineTo(10, 17);
      ctx.lineTo(7, 20);
      ctx.lineTo(-7, 20);
      ctx.lineTo(-10, 17);
      ctx.lineTo(-26, 16);
      ctx.lineTo(-19, 6);
      ctx.lineTo(-26, -2);
      ctx.lineTo(-9, -12);
      break;
    case 'vanguard':
    default:
      ctx.moveTo(0, -27);
      ctx.lineTo(10, -8);
      ctx.lineTo(25, 11);
      ctx.lineTo(22, 18);
      ctx.lineTo(11, 14);
      ctx.lineTo(7, 19);
      ctx.lineTo(-7, 19);
      ctx.lineTo(-11, 14);
      ctx.lineTo(-22, 18);
      ctx.lineTo(-25, 11);
      ctx.lineTo(-10, -8);
      break;
  }
  ctx.closePath();
}

export function renderPlayerBullets(ctx: CanvasRenderingContext2D, bullets: PlayerBullet[]): void {
  for (const b of bullets) {
    ctx.save();
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.02, b.y + b.length);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.01, b.y + b.length * 0.55);
    ctx.stroke();
    ctx.restore();
  }
}

export function renderEnemyBullets(ctx: CanvasRenderingContext2D, bullets: EnemyBullet[]): void {
  for (const b of bullets) {
    ctx.save();
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function renderParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function renderDebris(ctx: CanvasRenderingContext2D, shards: DebrisShard[]): void {
  for (const s of shards) {
    const alpha = Math.max(0, Math.min(1, s.life / s.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rotation);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.moveTo(0, -s.size);
    ctx.lineTo(s.size * 0.75, s.size * 0.65);
    ctx.lineTo(-s.size * 0.65, s.size * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function renderShockwaves(ctx: CanvasRenderingContext2D, shockwaves: Shockwave[]): void {
  for (const sw of shockwaves) {
    const alpha = Math.max(0, Math.min(1, sw.life / sw.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.lineWidth * alpha;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function renderFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  ctx.save();
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (const ft of texts) {
    const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}
