/**
 * 5 种随机海洋事件系统（鱼群盛宴 / 基因潮汐 / 深渊巨兽追杀 / 深海暖流激涌 / 荧光孢子爆发）
 */
import { BALANCE } from '../config/balance.js';
import { OCEAN_EVENTS } from '../config/events.js';
import { clamp, distSq, lenToPx, lerp, getLevelExpStep } from '../core/state.js';
import { getPlayableBoundsAtY } from './world.js';
import { grantExp, hurtPlayer } from './combat.js';
import { showBanner, addFloatText, spawnBurst, spawnShockwave } from './effects.js';
import { SFX } from '../audio/sound.js';

export function triggerOceanEvent(state, forcedEventId = null) {
  const cfg = forcedEventId
    ? OCEAN_EVENTS.find((e) => e.id === forcedEventId)
    : OCEAN_EVENTS[Math.floor(state.rng() * OCEAN_EVENTS.length)];
  if (!cfg) return;

  state.activeEvent = {
    ...cfg,
    timeLeft: cfg.duration,
  };

  showBanner(state, `${cfg.icon} 海洋事件 · ${cfg.name}`, cfg.desc, cfg.bannerColor, 3.2);

  if (cfg.id === 'abyssal_chase') {
    const p = state.player;
    const pPx = lenToPx(p.len);
    const spawnDist = Math.max(460, pPx * 2.8);
    state.abyssalHunter = {
      x: p.x + (state.rng() < 0.5 ? -spawnDist : spawnDist),
      y: Math.max(BALANCE.SURFACE_Y + 180, p.y - spawnDist * 0.78),
      vx: 0,
      vy: 0,
      angle: Math.PI * 0.5,
      len: Math.max(5.8, p.len * 1.85),
      anim: 0,
    };
    SFX.playWarning();
  } else {
    SFX.playFrenzy();
  }
}

export function updateOceanEvents(state, dt) {
  const p = state.player;

  if (!state.activeEvent) {
    // Boss 战期间暂缓触发新事件，避免体验过载
    if (!state.activeBoss && state.elapsed > 45) {
      state.nextEventTimer -= dt;
      if (state.nextEventTimer <= 0) {
        triggerOceanEvent(state);
        state.nextEventTimer =
          BALANCE.EVENT_INTERVAL_MIN +
          state.rng() * (BALANCE.EVENT_INTERVAL_MAX - BALANCE.EVENT_INTERVAL_MIN);
      }
    }
    return;
  }

  state.activeEvent.timeLeft -= dt;

  // 深渊巨兽追杀事件实时更新（游速略高于主角基础游速，需善用走位/急转弯与冲刺惊险周旋！）
  if (state.activeEvent.id === 'abyssal_chase' && state.abyssalHunter) {
    const h = state.abyssalHunter;
    h.anim += dt;
    const dx = p.x - h.x;
    const dy = p.y - h.y;
    const dist = Math.hypot(dx, dy) || 1;
    h.angle = Math.atan2(dy, dx);
    const chaseSpd = (BALANCE.BASE_SPEED + (p.len - 1) * BALANCE.SPEED_PER_LEN) * 1.04;
    h.vx = lerp(h.vx, (dx / dist) * chaseSpd, Math.min(1, dt * 2.3));
    h.vy = lerp(h.vy, (dy / dist) * chaseSpd, Math.min(1, dt * 2.3));
    h.x += h.vx * dt;
    h.y = clamp(h.y + h.vy * dt, BALANCE.SURFACE_Y + 120, BALANCE.WORLD_H - 140);
    const bounds = getPlayableBoundsAtY(state.world, h.y);
    h.x = clamp(h.x, bounds.minX + 120, bounds.maxX - 120);

    const hunterR = lenToPx(h.len) * 0.30;
    const pR = lenToPx(p.len) * 0.3 * BALANCE.BODY_HURTBOX_SCALE;
    if (distSq(h.x, h.y, p.x, p.y) < (hunterR + pR) ** 2) {
      hurtPlayer(state, '深渊巨影', h.x, h.y);
    }
  }

  if (state.activeEvent.timeLeft <= 0) {
    if (state.activeEvent.id === 'abyssal_chase' && state.abyssalHunter) {
      const expVal = Math.round(getLevelExpStep(p.level) * 0.22);
      state.score += 600;
      state.crystalsEarned += 7;
      grantExp(state, expVal, { flat: true });
      addFloatText(state, p.x, p.y - 46, `巨兽逃生成功！+${expVal} EXP`, '#4ade80', 24);
      spawnShockwave(state, p.x, p.y, 240, '#4ade80', 5);
      spawnBurst(state, state.abyssalHunter.x, state.abyssalHunter.y, '#ff4d6d', 22, 220, 6);
      state.abyssalHunter = null;
      SFX.playEvolve(false);
    }
    state.activeEvent = null;
  }
}
