/**
 * 主角游动、冲刺、平滑成长、海域切换与边界物理系统
 */
import { BALANCE } from '../config/balance.js';
import { getBiomeAtY, getDepthMeters } from '../config/biomes.js';
import {
  clamp,
  lerp,
  angleDiff,
  lenToPx,
  getAbilityLevel,
  getDominantArchetype,
} from '../core/state.js';
import { ARCHETYPES } from '../config/evolutions.js';
import { getPlayableBoundsAtY } from './world.js';
import { showBanner, spawnBurst, spawnShockwave } from './effects.js';
import { SFX } from '../audio/sound.js';
import { triggerHaptic } from '../core/save.js';

export function triggerPlayerDash(state) {
  const p = state.player;
  if (p.dashCd > 0 || p.dashTimer > 0) return false;

  const bloodDashLv = getAbilityLevel(p, 'blood_dash');
  const currentEventBonus = state.activeEvent?.id === 'current_surge' ? 0.68 : 1.0;
  const cdMult = Math.max(0.45, 1 - bloodDashLv * 0.14) * currentEventBonus;

  p.dashTimer = BALANCE.DASH_DURATION + bloodDashLv * 0.03;
  p.dashMaxCd = BALANCE.DASH_COOLDOWN * cdMult;
  p.dashCd = p.dashMaxCd;
  p.biteSquash = 0.6;

  // 触手流：幻墨脱身（冲刺同步喷墨隐身）
  const inkLv = getAbilityLevel(p, 'ink_veil');
  if (inkLv > 0) {
    state.inkClouds.push({
      x: p.x,
      y: p.y,
      r: lenToPx(p.len) * 0.7 + 100 + inkLv * 24,
      life: 2.0 + inkLv * 0.4,
      maxLife: 2.0 + inkLv * 0.4,
    });
    p.inkStealthTimer = Math.max(p.inkStealthTimer, 0.8 + inkLv * 0.3);
  }

  // 雷电流：雷霆尾流（冲刺爆发小电环）
  const voltLv = getAbilityLevel(p, 'volt_surge');
  if (voltLv > 0) {
    spawnShockwave(state, p.x, p.y, lenToPx(p.len) * 0.8 + 100 + voltLv * 22, '#38f8ff', 4);
    SFX.playLightning();
  }

  const dom = getDominantArchetype(p);
  const burstColor = dom ? ARCHETYPES[dom].color : '#38bdf8';
  spawnBurst(state, p.x, p.y, burstColor, 12, 180, 5);
  SFX.playDash();
  triggerHaptic(15);
  return true;
}

export function updatePlayerMovement(state, dt, moveVec) {
  const p = state.player;
  p.prevX = p.x;
  p.prevY = p.y;

  // 计时器递减
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
  if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
  if (p.inkStealthTimer > 0) p.inkStealthTimer = Math.max(0, p.inkStealthTimer - dt);
  if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
  if (p.evoGlow > 0) p.evoGlow = Math.max(0, p.evoGlow - dt * 1.1);
  if (p.mouthOpen > 0) p.mouthOpen = Math.max(0, p.mouthOpen - dt * 4.2);
  if (p.biteSquash > 0) p.biteSquash = Math.max(0, p.biteSquash - dt * 4.5);
  if (p.frenzyCooldown > 0) p.frenzyCooldown = Math.max(0, p.frenzyCooldown - dt);

  // 暴食结束时进入短暂冷却并重置连击，形成「蓄势 -> 爆发 -> 舒缓」的韵律感
  if (p.frenzyTimer > 0) {
    p.frenzyTimer = Math.max(0, p.frenzyTimer - dt);
    if (p.frenzyTimer <= 0) {
      p.frenzyCooldown = BALANCE.FRENZY_COOLDOWN;
      p.frenzyBonusUsed = 0;
      state.combo = 0;
      state.comboTimer = 0;
    }
  }

  // 连击窗口衰减
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
    }
  }

  // 平滑成长插值
  p.len = lerp(p.len, p.targetLen, Math.min(1, dt * 4.5));

  // 转向控制
  const { ix, iy, throttle } = moveVec;
  if (throttle > 0.05) {
    const targetAngle = Math.atan2(iy, ix);
    const diff = angleDiff(p.angle, targetAngle);
    const turnRate = BALANCE.BASE_TURN_RAD * (p.dashTimer > 0 ? 0.72 : 1.0);
    p.angle += clamp(diff, -turnRate * dt, turnRate * dt);
  }

  // 速度倍率叠加
  const voltLv = getAbilityLevel(p, 'volt_surge');
  let speedMult = 1.0 + voltLv * 0.07;
  if (p.slowTimer > 0) speedMult *= 0.65;
  if (p.frenzyTimer > 0) speedMult *= BALANCE.FRENZY_SPEED_MULT;
  if (p.surgeTimer > 0) speedMult *= 1.26;
  if (p.inkStealthTimer > 0) speedMult *= 1.18;
  if (state.activeEvent?.id === 'current_surge') speedMult *= 1.26;

  let activeThrottle = throttle;
  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    speedMult *= BALANCE.DASH_SPEED_MULT;
    activeThrottle = 1.0;
  }

  const baseSpd = BALANCE.BASE_SPEED + (p.len - 1.0) * BALANCE.SPEED_PER_LEN;
  const desiredSpd = baseSpd * activeThrottle * speedMult;

  if (activeThrottle > 0.05) {
    const accel = Math.min(1, dt * 11.5);
    p.vx = lerp(p.vx, Math.cos(p.angle) * desiredSpd, accel);
    p.vy = lerp(p.vy, Math.sin(p.angle) * desiredSpd, accel);
  } else {
    const decel = Math.exp(-dt * 9.5);
    p.vx *= decel;
    p.vy *= decel;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // 纵向与海沟岩壁柔顺边界碰撞
  const radius = lenToPx(p.len) * 0.34;
  if (p.y < BALANCE.SURFACE_Y + radius) {
    p.y = BALANCE.SURFACE_Y + radius;
    if (p.vy < 0) p.vy = 0;
  }
  if (p.y > BALANCE.WORLD_H - 95 - radius) {
    p.y = BALANCE.WORLD_H - 95 - radius;
    if (p.vy > 0) p.vy = 0;
  }

  const bounds = getPlayableBoundsAtY(state.world, p.y);
  if (p.x < bounds.minX + radius) {
    p.x = bounds.minX + radius;
    if (p.vx < 0) p.vx = 0;
  }
  if (p.x > bounds.maxX - radius) {
    p.x = bounds.maxX - radius;
    if (p.vx > 0) p.vx = 0;
  }

  // 游泳动画相位与气泡尾迹
  const spd = Math.hypot(p.vx, p.vy);
  p.swimPhase += dt * (6.2 + spd * 0.026);
  if (spd > 75 && Math.random() < (p.dashTimer > 0 || p.frenzyTimer > 0 ? 0.65 : 0.22)) {
    const dom = getDominantArchetype(p);
    const tailOffset = lenToPx(p.len) * 0.52;
    const trailColor =
      p.frenzyTimer > 0
        ? '#fde047'
        : dom
          ? ARCHETYPES[dom].color
          : '#7dd3fc';
    state.particles.push({
      x: p.x - Math.cos(p.angle) * tailOffset + (Math.random() - 0.5) * 12,
      y: p.y - Math.sin(p.angle) * tailOffset + (Math.random() - 0.5) * 12,
      vx: -p.vx * 0.12 + (Math.random() - 0.5) * 18,
      vy: -22 - Math.random() * 24,
      r: p.dashTimer > 0 ? 5.5 + Math.random() * 3.5 : 3 + Math.random() * 2.5,
      color: trailColor,
      life: 0.42 + Math.random() * 0.28,
      maxLife: 0.7,
      kind: 'bubble',
    });
  }

  // 深度记录与海域切换提示
  const depth = getDepthMeters(p.y);
  if (depth > state.maxDepth) state.maxDepth = depth;

  const biome = getBiomeAtY(p.y);
  if (biome.id !== state.lastBiomeId) {
    state.lastBiomeId = biome.id;
    showBanner(state, `进入 · ${biome.name}`, biome.subtitle, biome.accentColor, 2.8);
    SFX.playClick();
  }
}
