/**
 * 主世界渲染管线：分层合成手绘海域背景、技能场、能量球、生物、Boss、主角与水花特效
 */
import { getCameraScale } from '../core/camera.js';
import { IMG, WORLD_BOXES, drawSprite } from './sprites.js';
import {
  drawScreenBackdrop,
  drawWorldEnvironment,
  drawAbyssLightingOverlay,
} from './backdrop.js';
import { drawPlayerTentacles, drawPlayerFish } from './playerRenderer.js';
import { drawCreature } from './creatureRenderer.js';
import { drawBossEntity, drawAbyssalHunter } from './bossRenderer.js';

const PICKUP_STYLE = {
  magnet: { color: '#38f8ff', icon: '🧲' },
  surge: { color: '#4ade80', icon: '⚡' },
  frenzy: { color: '#fde047', icon: '🔥' },
};

export function renderGameWorld(ctx, state, viewW, viewH, timeSec, pointer) {
  const pal = drawScreenBackdrop(ctx, state, viewW, viewH, timeSec);
  const scale = getCameraScale(state.cam.w, viewW, viewH);
  const visH = viewH / scale;
  const minVisY = state.cam.y - visH * 0.68;
  const maxVisY = state.cam.y + visH * 0.68;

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

  // 1. 纵向海沟手绘环境、珊瑚、珍珠蚌、沉船宝箱、基因胶囊、热泉
  drawWorldEnvironment(ctx, state, minVisY, maxVisY, timeSec);

  // 2. 技能场：漩涡（融合手绘 swirl 贴图）、毒雾、墨云
  const swirlRef = { sheet: 'world', box: WORLD_BOXES.swirl };
  for (const wp of state.whirlpools) {
    const alpha = Math.min(1, wp.life / 0.8);
    ctx.save();
    ctx.translate(wp.x, wp.y);
    ctx.rotate(wp.spin);
    ctx.globalAlpha = alpha * 0.78;
    if (wp.venom) ctx.filter = 'hue-rotate(110deg) saturate(1.6)';
    drawSprite(ctx, swirlRef, 0, 0, wp.r * 1.9, wp.r * 1.9);
    ctx.filter = 'none';
    ctx.restore();
  }

  for (const cloud of state.poisonClouds) {
    const alpha = Math.min(1, cloud.life / cloud.maxLife);
    const rg = ctx.createRadialGradient(cloud.x, cloud.y, cloud.r * 0.1, cloud.x, cloud.y, cloud.r);
    rg.addColorStop(0, `rgba(74, 222, 128, ${0.44 * alpha})`);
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
    rg.addColorStop(0, `rgba(12, 8, 30, ${0.8 * alpha})`);
    rg.addColorStop(1, 'rgba(12, 8, 30, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(ink.x, ink.y, ink.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. 漂浮海洋能量球（磁吸 / 疾流 / 瞬发暴食）
  for (const pk of state.pickups) {
    const st = PICKUP_STYLE[pk.kind] || PICKUP_STYLE.magnet;
    const bob = Math.sin(timeSec * 3.5 + pk.anim) * 7;
    ctx.save();
    ctx.translate(pk.x, pk.y + bob);
    const rg = ctx.createRadialGradient(0, 0, 8, 0, 0, 44);
    rg.addColorStop(0, `${st.color}aa`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(7, 16, 36, 0.85)';
    ctx.strokeStyle = st.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.icon, 0, 1);
    ctx.restore();
  }

  // 4. 34 种手绘海洋生物
  for (const f of state.fishes) {
    if (f.y < minVisY - 140 || f.y > maxVisY + 140) continue;
    drawCreature(ctx, f, state.player, timeSec);
  }

  // 5. 手绘 Boss 与追杀巨影
  if (state.activeBoss) drawBossEntity(ctx, state.activeBoss, timeSec);
  if (state.abyssalHunter) drawAbyssalHunter(ctx, state.abyssalHunter, timeSec);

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

  // 6. 主角触手 & 主角手绘精灵
  drawPlayerTentacles(ctx, state.player, timeSec);
  drawPlayerFish(ctx, state.player, timeSec);

  // 7. 手绘水花与进化漩涡贴图（world_sheet.webp）
  for (const sp of state.splashes) {
    const t = 1 - sp.life / sp.maxLife;
    const box = sp.kind === 'swirl' ? WORLD_BOXES.swirl : WORLD_BOXES.splash;
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - t) * 0.9);
    const sz = sp.size * (0.7 + t * 0.65);
    drawSprite(ctx, { sheet: 'world', box }, sp.x, sp.y, sz);
    ctx.restore();
  }

  // 8. 飞行尖刺
  for (const spk of state.spikes) {
    ctx.save();
    ctx.translate(spk.x, spk.y);
    ctx.rotate(spk.angle);
    ctx.fillStyle = spk.toxic ? '#a3e635' : '#facc15';
    ctx.strokeStyle = '#091326';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-10, -5.5);
    ctx.lineTo(-10, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 9. 基因吸收球
  for (const orb of state.geneOrbs) {
    ctx.save();
    ctx.fillStyle = orb.color;
    ctx.shadowColor = orb.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(orb.x - 2, orb.y - 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. 连锁闪电弧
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

  // 11. 冲击波、粒子与飘字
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

  const bubbleRef = { sheet: 'world', box: WORLD_BOXES.bubble1 };
  for (const pt of state.particles) {
    const alpha = pt.life / pt.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (pt.kind === 'bubble' && IMG.world?.complete) {
      drawSprite(ctx, bubbleRef, pt.x, pt.y, pt.r * 2.8, pt.r * 2.8);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.textAlign = 'center';
  for (const ft of state.floatTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${ft.size}px system-ui, sans-serif`;
    ctx.strokeStyle = 'rgba(4, 8, 20, 0.92)';
    ctx.lineWidth = 4;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();

  ctx.restore();

  // 12. 深海渐变微光遮罩
  drawAbyssLightingOverlay(ctx, state, viewW, viewH, scale, pal.darkness);

  // 13. 闪屏与单指引导圈
  if (state.flashAlpha > 0.01) {
    ctx.save();
    ctx.fillStyle = state.flashColor;
    ctx.globalAlpha = state.flashAlpha;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }

  if (pointer && pointer.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pointer.curX, pointer.curY, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
