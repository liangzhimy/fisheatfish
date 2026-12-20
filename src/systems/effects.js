/**
 * 视觉特效状态管理：粒子、飘字、冲击波、电弧、飞向主角的基因球、全局提示横幅
 */
import { ARCHETYPES } from '../config/evolutions.js';
import { SFX } from '../audio/sound.js';
import { triggerHaptic } from '../core/save.js';

const MAX_PARTICLES = 140;

export function showBanner(state, title, subtitle = '', color = '#38bdf8', duration = 2.6) {
  state.banner = {
    title,
    subtitle,
    color,
    life: duration,
    maxLife: duration,
  };
}

export function addFloatText(state, x, y, text, color = '#fde047', size = 20) {
  state.floatTexts.push({
    x,
    y,
    text,
    color,
    size,
    life: 0.95,
    maxLife: 0.95,
  });
}

export function spawnBurst(state, x, y, color, count = 10, speed = 150, radius = 4.5) {
  for (let i = 0; i < count; i++) {
    if (state.particles.length >= MAX_PARTICLES) break;
    const ang = Math.random() * Math.PI * 2;
    const spd = (0.35 + Math.random() * 0.8) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      r: radius * (0.55 + Math.random() * 0.8),
      color,
      life: 0.32 + Math.random() * 0.34,
      maxLife: 0.66,
      kind: 'spark',
    });
  }
}

export function spawnShockwave(state, x, y, maxR, color = '#38f8ff', lineWidth = 4) {
  state.shockwaves.push({
    x,
    y,
    r: 10,
    maxR,
    color,
    lineWidth,
    life: 0.36,
    maxLife: 0.36,
  });
}

export function spawnLightningArc(state, x1, y1, x2, y2, color = '#38f8ff') {
  state.lightningArcs.push({
    x1,
    y1,
    x2,
    y2,
    color,
    life: 0.22,
    maxLife: 0.22,
    seed: Math.random() * 1000,
  });
}

export function spawnGeneOrb(state, x, y, geneId, amount = 1) {
  const arch = ARCHETYPES[geneId];
  if (!arch) return;
  const ang = Math.random() * Math.PI * 2;
  state.geneOrbs.push({
    x,
    y,
    vx: Math.cos(ang) * 120,
    vy: Math.sin(ang) * 120 - 30,
    geneId,
    amount,
    color: arch.color,
    icon: arch.icon,
    age: 0,
  });
}

export function triggerFlash(state, color = '#ffffff', alpha = 0.28) {
  state.flashColor = color;
  state.flashAlpha = Math.max(state.flashAlpha, alpha);
}

export function updateEffects(state, dt) {
  const p = state.player;

  if (state.flashAlpha > 0) {
    state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.6);
  }

  if (state.banner) {
    state.banner.life -= dt;
    if (state.banner.life <= 0) state.banner = null;
  }

  // 粒子更新
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.94;
    pt.vy = pt.kind === 'bubble' ? pt.vy - 18 * dt : pt.vy * 0.94;
  }

  // 飘字更新
  for (let i = state.floatTexts.length - 1; i >= 0; i--) {
    const ft = state.floatTexts[i];
    ft.life -= dt;
    if (ft.life <= 0) {
      state.floatTexts.splice(i, 1);
      continue;
    }
    ft.y -= 52 * dt;
  }

  // 冲击波更新
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.life -= dt;
    if (sw.life <= 0) {
      state.shockwaves.splice(i, 1);
      continue;
    }
    const progress = 1 - sw.life / sw.maxLife;
    sw.r = 12 + (sw.maxR - 12) * (1 - Math.pow(1 - progress, 2.5));
  }

  // 电弧更新
  for (let i = state.lightningArcs.length - 1; i >= 0; i--) {
    state.lightningArcs[i].life -= dt;
    if (state.lightningArcs[i].life <= 0) state.lightningArcs.splice(i, 1);
  }

  // 墨云更新
  for (let i = state.inkClouds.length - 1; i >= 0; i--) {
    state.inkClouds[i].life -= dt;
    if (state.inkClouds[i].life <= 0) state.inkClouds.splice(i, 1);
  }

  // 基因球磁吸飞入主角
  for (let i = state.geneOrbs.length - 1; i >= 0; i--) {
    const orb = state.geneOrbs[i];
    orb.age += dt;
    const dx = p.x - orb.x;
    const dy = p.y - orb.y;
    const dist = Math.hypot(dx, dy) || 1;
    const homing = orb.age > 0.18 ? 620 + orb.age * 460 : 120;
    orb.vx += (dx / dist) * homing * dt * 2.4;
    orb.vy += (dy / dist) * homing * dt * 2.4;
    orb.vx *= 0.92;
    orb.vy *= 0.92;
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;

    if (dist < 42 || orb.age > 2.4) {
      p.genes[orb.geneId] = (p.genes[orb.geneId] || 0) + orb.amount;
      p.evoGlow = Math.max(p.evoGlow, 0.75);
      const arch = ARCHETYPES[orb.geneId];
      addFloatText(state, p.x, p.y - 42, `${arch.icon} +${orb.amount} ${arch.geneName}`, arch.color, 21);
      spawnBurst(state, p.x, p.y, arch.color, 10, 140, 4);
      SFX.playGeneAbsorb();
      triggerHaptic(12);
      state.geneOrbs.splice(i, 1);
    }
  }
}
