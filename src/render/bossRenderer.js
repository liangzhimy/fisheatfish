/**
 * 四大海域 Boss + 深渊追杀巨影 手绘精灵渲染器
 */
import { SPECIES } from '../config/species.js';
import { lenToPx } from '../core/state.js';
import { SPECIES_SPRITES, drawSprite } from './sprites.js';

export function drawBossEntity(ctx, boss, timeSec) {
  if (!boss) return;
  const sp = SPECIES[boss.id];
  const ref = SPECIES_SPRITES[boss.id] || SPECIES_SPRITES.boss_shark;
  const basePx = lenToPx(boss.len);
  const drawW = basePx * (ref.scaleMul || 1.48);
  const drawH = drawW * (ref.box[3] / ref.box[2]);

  ctx.save();
  ctx.translate(boss.x, boss.y);

  // 1. 突袭红光预警道
  if (boss.state === 'telegraph') {
    ctx.save();
    ctx.rotate(boss.chargeAngle);
    const pulse = 0.36 + 0.36 * Math.sin(timeSec * 28);
    ctx.strokeStyle = `rgba(255, 59, 92, ${pulse})`;
    ctx.lineWidth = drawH * 0.44;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(drawW * 0.25, 0);
    ctx.lineTo(drawW * 2.2, 0);
    ctx.stroke();

    ctx.strokeStyle = '#fff1f2';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 12]);
    ctx.beginPath();
    ctx.moveTo(drawW * 0.25, 0);
    ctx.lineTo(drawW * 2.2, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. 破绽期翠绿高亮弱点环
  if (boss.state === 'vulnerable') {
    const pulse = 0.88 + 0.14 * Math.sin(timeSec * 12);
    const r = Math.max(drawW, drawH) * 0.56 * pulse;
    ctx.strokeStyle = '#4ade80';
    ctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 3. 手绘 Boss 精灵本体
  ctx.save();
  ctx.rotate(boss.angle);
  if (Math.cos(boss.angle) < 0) ctx.scale(1, -1);
  const swim = Math.sin(boss.anim * 5.8) * 0.04;
  ctx.scale(1 + swim, 1 - swim * 0.6);

  if (boss.hitFlash > 0) ctx.filter = 'brightness(2.3) contrast(1.1)';
  else if (boss.state === 'vulnerable') ctx.filter = 'brightness(1.18) saturate(1.25)';

  drawSprite(ctx, ref, 0, 0, drawW, drawH);
  ctx.filter = 'none';
  ctx.restore();

  // 4. 头顶状态文字
  const labelY = -drawH * 0.54 - 12;
  ctx.textAlign = 'center';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(5, 8, 22, 0.92)';
  ctx.lineWidth = 4;
  const txt = boss.state === 'vulnerable' ? '⚡ 弱点暴露 · 冲刺撕咬!' : `👑 ${boss.name}`;
  ctx.strokeText(txt, 0, labelY);
  ctx.fillStyle = boss.state === 'vulnerable' ? '#4ade80' : sp?.glowColor || '#ff4d6d';
  ctx.fillText(txt, 0, labelY);

  ctx.restore();
}

export function drawAbyssalHunter(ctx, hunter, timeSec) {
  if (!hunter) return;
  const ref = SPECIES_SPRITES.abyssal_leviathan;
  const basePx = lenToPx(hunter.len);
  const drawW = basePx * (ref.scaleMul || 1.56);
  const drawH = drawW * (ref.box[3] / ref.box[2]);

  ctx.save();
  ctx.translate(hunter.x, hunter.y);

  const grad = ctx.createRadialGradient(0, 0, drawW * 0.1, 0, 0, drawW * 0.72);
  grad.addColorStop(0, 'rgba(255, 46, 84, 0.36)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, drawW * 0.72, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(hunter.angle);
  if (Math.cos(hunter.angle) < 0) ctx.scale(1, -1);
  const swim = Math.sin(timeSec * 6) * 0.05;
  ctx.scale(1 + swim, 1 - swim * 0.6);
  drawSprite(ctx, ref, 0, 0, drawW, drawH);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(5, 8, 22, 0.92)';
  ctx.lineWidth = 4;
  ctx.strokeText('👁️ 远古深渊巨影 · 快逃!', 0, -drawH * 0.54 - 10);
  ctx.fillStyle = '#ff4d6d';
  ctx.fillText('👁️ 远古深渊巨影 · 快逃!', 0, -drawH * 0.54 - 10);

  ctx.restore();
}
