/**
 * 主世界渲染管线：分层合成深海背景、技能场、生物、Boss、主角、特效与深渊光照
 */
import { getCameraScale } from '../core/camera.js';
import {
  drawScreenBackdrop,
  drawWorldEnvironment,
  drawAbyssLightingOverlay,
} from './backdrop.js';
import { drawPlayerTentacles, drawPlayerFish } from './playerRenderer.js';
import { drawCreature } from './creatureRenderer.js';
import { drawBossEntity, drawAbyssalHunter } from './bossRenderer.js';

export function renderGameWorld(ctx, state, viewW, viewH, timeSec, pointer) {
  const pal = drawScreenBackdrop(ctx, state, viewW, viewH, timeSec);
  const scale = getCameraScale(state.cam.w, viewW, viewH);
  const visH = viewH / scale;
  const minVisY = state.cam.y - visH * 0.65;
  const maxVisY = state.cam.y + visH * 0.65;

  // 震屏偏移
  let shakeX = 0;
  let shakeY = 0;
  if (state.cam.shake > 0.2) {
    const mag = state.cam.shake;
    shakeX = state.cam.shakeAxis === 'y' ? 0 : (Math.random() - 0.5) * mag * 2;
    shakeY = (Math.random() - 0.5) * mag * 2;
  }

  ctx.save();
  ctx.translate(viewW * 0.5 + shakeX, viewH * 0.5 + shakeY);
  ctx.scale(scale, scale);
  ctx.translate(-state.cam.x, -state.cam.y);

  // 1. 纵向海沟环境与荧光装饰
  drawWorldEnvironment(ctx, state, minVisY, maxVisY, timeSec);

  // 2. 技能场：漩涡、毒雾、墨云
  for (const wp of state.whirlpools) {
    const alpha = Math.min(1, wp.life / 0.8);
    ctx.save();
    ctx.translate(wp.x, wp.y);
    ctx.rotate(wp.spin);
    ctx.globalAlpha = alpha * 0.72;
    ctx.strokeStyle = wp.venom ? '#4ade80' : '#60a5fa';
    ctx.lineWidth = 4;
    for (let ring = 1; ring <= 3; ring++) {
      ctx.beginPath();
      ctx.arc(0, 0, (wp.r * ring) / 3.2, ring * 0.8, ring * 0.8 + Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const cloud of state.poisonClouds) {
    const alpha = Math.min(1, cloud.life / cloud.maxLife);
    const rg = ctx.createRadialGradient(cloud.x, cloud.y, cloud.r * 0.1, cloud.x, cloud.y, cloud.r);
    rg.addColorStop(0, `rgba(74, 222, 128, ${0.42 * alpha})`);
    rg.addColorStop(0.65, `rgba(168, 85, 247, ${0.24 * alpha})`);
    rg.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, cloud.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const ink of state.inkClouds) {
    const alpha = Math.min(1, ink.life / ink.maxLife);
    const rg = ctx.createRadialGradient(ink.x, ink.y, ink.r * 0.15, ink.x, ink.y, ink.r);
    rg.addColorStop(0, `rgba(15, 10, 35, ${0.78 * alpha})`);
    rg.addColorStop(1, 'rgba(15, 10, 35, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(ink.x, ink.y, ink.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. 普通鱼与基因生物
  for (const f of state.fishes) {
    if (f.y < minVisY - 120 || f.y > maxVisY + 120) continue;
    drawCreature(ctx, f, state.player, timeSec);
  }

  // 4. Boss 与深渊追杀巨影
  if (state.activeBoss) {
    drawBossEntity(ctx, state.activeBoss, timeSec);
  }
  if (state.abyssalHunter) {
    drawAbyssalHunter(ctx, state.abyssalHunter, timeSec);
  }

  // Boss 弹幕
  for (const pr of state.bossProjectiles) {
    ctx.save();
    ctx.fillStyle = pr.color;
    ctx.shadowColor = pr.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. 主角触手 & 主角变异鱼本体
  drawPlayerTentacles(ctx, state.player, timeSec);
  drawPlayerFish(ctx, state.player, timeSec);

  // 6. 飞行尖刺
  for (const spk of state.spikes) {
    ctx.save();
    ctx.translate(spk.x, spk.y);
    ctx.rotate(spk.angle);
    ctx.fillStyle = spk.toxic ? '#a3e635' : '#facc15';
    ctx.strokeStyle = '#090d1f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-10, -5);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 7. 基因吸收球
  for (const orb of state.geneOrbs) {
    ctx.save();
    ctx.fillStyle = orb.color;
    ctx.shadowColor = orb.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(orb.x - 2, orb.y - 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 8. 连锁闪电弧
  for (const arc of state.lightningArcs) {
    const alpha = arc.life / arc.maxLife;
    ctx.save();
    ctx.strokeStyle = arc.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = arc.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(arc.x1, arc.y1);
    const steps = 4;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const mx = arc.x1 + (arc.x2 - arc.x1) * t + Math.sin(arc.seed + s * 17) * 18;
      const my = arc.y1 + (arc.y2 - arc.y1) * t + Math.cos(arc.seed + s * 13) * 18;
      ctx.lineTo(mx, my);
    }
    ctx.lineTo(arc.x2, arc.y2);
    ctx.stroke();
    ctx.restore();
  }

  // 9. 冲击波与粒子
  for (const sw of state.shockwaves) {
    const alpha = sw.life / sw.maxLife;
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = sw.lineWidth;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const pt of state.particles) {
    const alpha = pt.life / pt.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. 伤害/经验/基因飘字
  ctx.save();
  ctx.textAlign = 'center';
  for (const ft of state.floatTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${ft.size}px system-ui, sans-serif`;
    ctx.strokeStyle = 'rgba(4, 8, 20, 0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();

  ctx.restore();

  // 11. 深渊黑暗生物荧光光照遮罩（屏幕空间）
  drawAbyssLightingOverlay(ctx, state, viewW, viewH, scale, pal.darkness);

  // 12. 闪屏反馈（升级/受击/Boss 破甲）
  if (state.flashAlpha > 0.01) {
    ctx.save();
    ctx.fillStyle = state.flashColor;
    ctx.globalAlpha = state.flashAlpha;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }

  // 13. 触屏引导圈（单指跟随微弱准星 / 摇杆底座）
  if (pointer && pointer.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pointer.curX, pointer.curY, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
